// End-to-end test: starts the server against a real MySQL/MariaDB test database
// and a mock osu! API, then plays the client's requests:
// registration, login, score submission, leaderboard, replay download.
//
// Run:  npm test
// Settings (environment variables, defaults in brackets):
//   TEST_DB_HOST [127.0.0.1]  TEST_DB_PORT [3306]  TEST_DB_USER [root]
//   TEST_DB_PASSWORD []       TEST_DB_NAME [deniasu_test]
// The test database is dropped and recreated, so its name must contain "test".
// If the database server can't be reached, the test is skipped.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const mysql = require("mysql2/promise");
const Rijndael = require("rijndael-js");

const ROOT = path.join(__dirname, "..");

const DB = {
    host: process.env.TEST_DB_HOST || "127.0.0.1",
    port: parseInt(process.env.TEST_DB_PORT || "3306", 10),
    user: process.env.TEST_DB_USER || "root",
    password: process.env.TEST_DB_PASSWORD || "",
    database: process.env.TEST_DB_NAME || "deniasu_test",
};

if (!/test/i.test(DB.database)) {
    throw new Error(`TEST_DB_NAME must contain "test" (got "${DB.database}"): the test drops and recreates it.`);
}

const USER = { name: "Test Player", email: "player@example.test", password: "correct horse" };
const MD5 = (s) => crypto.createHash("md5").update(s, "utf8").digest("hex");
const PASSWORD_MD5 = MD5(USER.password);

const OSU_VERSION = "20260101"; // 24-char prefix + 8 = 32-byte key
const MAP_MD5 = "0123456789abcdef0123456789abcdef";
const BEATMAP = {
    beatmap_id: "75", beatmapset_id: "1", approved: "1", file_md5: MAP_MD5,
    artist: "Artist", title: "Title", version: "Normal", difficultyrating: "2.5",
    playcount: "10", passcount: "5", approved_date: "2007-10-06 17:46:31",
};

let dbAvailable = false;
let server, mockApi, port, replayDir;
let serverLog = "";

function freePort() {
    return new Promise((resolve, reject) => {
        const s = net.createServer();
        s.on("error", reject);
        s.listen(0, "127.0.0.1", () => {
            const { port } = s.address();
            s.close(() => resolve(port));
        });
    });
}

// Sends a request with a Host header that selects the subdomain router.
function request(subdomain, method, urlPath, { body, headers = {} } = {}) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            host: "127.0.0.1", port, method, path: urlPath,
            headers: { host: `${subdomain}.osu.test`, ...headers },
        }, (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () => {
                const buf = Buffer.concat(chunks);
                resolve({ status: res.statusCode, headers: res.headers, body: buf, text: buf.toString("utf8") });
            });
        });
        req.setTimeout(10000, () => req.destroy(new Error(`timeout: ${method} ${urlPath}`)));
        req.on("error", reject);
        if (body) req.write(body);
        req.end();
    });
}

// Encodes a FormData object as multipart bytes.
async function multipart(subdomain, urlPath, formData) {
    const encoded = new Response(formData);
    const body = Buffer.from(await encoded.arrayBuffer());
    return request(subdomain, "POST", urlPath, {
        body, headers: { "content-type": encoded.headers.get("content-type"), "content-length": body.length },
    });
}

function register({ username = USER.name, email = USER.email, password = USER.password, check = "0" } = {}) {
    const fd = new FormData();
    fd.append("user[username]", username);
    fd.append("user[user_email]", email);
    fd.append("user[password]", password);
    fd.append("check", check);
    return multipart("osu", "/users", fd);
}

function login(username, passwordMd5, body) {
    body ??= `${username}\n${passwordMd5}\nb${OSU_VERSION}|2|1|osuhash:adapters:machash:uid:diskid:|0\n`;
    return request("c", "POST", "/", { body: Buffer.from(body) });
}

// First Bancho packet of a response: [packetId, payload]
function firstPacket(buf) {
    const id = buf.readUInt16LE(0);
    const length = buf.readInt32LE(3);
    return [id, buf.subarray(7, 7 + length)];
}

function submitScore({ username = USER.name, passwordMd5 = PASSWORD_MD5, score = 123456, failTime = "0", timestamp = "261217120000", replay = Buffer.from("fake replay data") } = {}) {
    const fields = [
        MAP_MD5, username, "checksum",
        "100", "10", "2", // 300s, 100s, 50s
        "20", "5", "1",   // geki, katu, miss
        String(score), "250", "False", "A", "0", "True", "0", // score, combo, perfect, rank, mods, pass, mode
        timestamp, OSU_VERSION, "",
    ].join(":");

    const iv = crypto.randomBytes(32);
    const key = Buffer.from(`osu!-scoreburgr---------${OSU_VERSION}`);
    const encrypted = Buffer.from(new Rijndael(key, "cbc").encrypt(Buffer.from(fields, "latin1"), 256, iv));

    const fd = new FormData();
    fd.append("x", "0");
    fd.append("ft", failTime);
    fd.append("score", encrypted.toString("base64"));
    fd.append("bmk", MAP_MD5);
    fd.append("pass", passwordMd5);
    fd.append("osuver", OSU_VERSION);
    fd.append("iv", iv.toString("base64"));
    fd.append("score", new Blob([replay]), "score");
    return multipart("osu", "/web/osu-submit-modular-selector.php", fd);
}

async function createTestDatabase() {
    let conn;
    try {
        conn = await mysql.createConnection({
            host: DB.host, port: DB.port, user: DB.user, password: DB.password,
            multipleStatements: true, connectTimeout: 3000,
        });
    } catch (err) {
        return false;
    }

    // schema.sql is written for the mysql command line: rename the database and drop the DELIMITER lines
    const schema = fs.readFileSync(path.join(ROOT, "config", "schema.sql"), "utf8")
        .replaceAll("`deniasu`", `\`${DB.database}\``)
        .replace(/^DELIMITER .*$/gm, "")
        .replace(/END\$\$/g, "END;");

    await conn.query(`DROP DATABASE IF EXISTS \`${DB.database}\``);
    await conn.query(schema);
    await conn.end();
    return true;
}

before(async () => {
    dbAvailable = await createTestDatabase();
    if (!dbAvailable) return;

    // mock osu! API v1: knows a single ranked beatmap
    mockApi = http.createServer((req, res) => {
        const url = new URL(req.url, "http://mock");
        const found = url.pathname === "/api/get_beatmaps" && url.searchParams.get("h") === MAP_MD5;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(found ? [BEATMAP] : []));
    });
    await new Promise((r) => mockApi.listen(0, "127.0.0.1", r));

    port = await freePort();
    replayDir = fs.mkdtempSync(path.join(os.tmpdir(), "osu-replays-"));

    server = spawn(process.execPath, ["index.js"], {
        cwd: ROOT,
        env: {
            ...process.env,
            PORT: String(port),
            DB_HOST: DB.host, DB_PORT: String(DB.port), DB_USER: DB.user,
            DB_PASSWORD: DB.password, DB_NAME: DB.database,
            OSU_API_KEY: "test",
            OSU_API_URL: `http://127.0.0.1:${mockApi.address().port}/api`,
            GEOIP_DB: "",
            REPLAY_DIR: replayDir,
        },
        stdio: ["ignore", "pipe", "pipe"],
    });

    await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`server did not start:\n${serverLog}`)), 10000);
        const onData = (d) => {
            serverLog += d;
            if (serverLog.includes("listening")) { clearTimeout(timer); resolve(); }
        };
        server.stdout.on("data", onData);
        server.stderr.on("data", (d) => { serverLog += d; });
        server.on("exit", (code) => { clearTimeout(timer); reject(new Error(`server exited (${code}):\n${serverLog}`)); });
    });
    server.removeAllListeners("exit");
});

after(async () => {
    server?.kill();
    mockApi?.close();
    if (replayDir) fs.rmSync(replayDir, { recursive: true, force: true });
    if (dbAvailable) {
        const conn = await mysql.createConnection({ host: DB.host, port: DB.port, user: DB.user, password: DB.password });
        await conn.query(`DROP DATABASE IF EXISTS \`${DB.database}\``);
        await conn.end();
    }
});

test("osu! server end to end", async (t) => {
    if (!dbAvailable) {
        t.skip(`no database at ${DB.host}:${DB.port} (set TEST_DB_* to run)`);
        return;
    }

    let userId, scoreId;
    const replay = Buffer.from("fake replay data");

    await t.test("registration: form check only", async () => {
        const res = await register({ check: "1" });
        assert.equal(res.status, 200);
    });

    await t.test("registration: password too short", async () => {
        const res = await register({ username: "Other", email: "other@example.test", password: "short" });
        assert.equal(res.status, 422);
        assert.match(res.text, /at least 8 characters/);
    });

    await t.test("registration: success", async () => {
        const res = await register();
        assert.equal(res.status, 200, res.text);
    });

    await t.test("registration: username and email already taken", async () => {
        const res = await register();
        assert.equal(res.status, 422);
        const errors = JSON.parse(res.text).form_error.user;
        assert.equal(errors.username.length, 1);
        assert.equal(errors.user_email.length, 1);
    });

    await t.test("registration creates stats rows for the 4 modes", async () => {
        const conn = await mysql.createConnection(DB);
        const [rows] = await conn.query("SELECT COUNT(*) AS n FROM user_stats");
        await conn.end();
        assert.equal(rows[0].n, 4);
    });

    await t.test("login: success returns the user ID", async () => {
        const res = await login(USER.name, PASSWORD_MD5);
        assert.equal(res.status, 200);
        assert.notEqual(res.headers["cho-token"], "no");
        const [id, payload] = firstPacket(res.body);
        assert.equal(id, 5); // Bancho_LoginReply
        userId = payload.readInt32LE(0);
        assert.ok(userId > 0, `user id ${userId}`);
    });

    await t.test("login: username is case-insensitive", async () => {
        const res = await login(USER.name.toUpperCase(), PASSWORD_MD5);
        assert.equal(firstPacket(res.body)[1].readInt32LE(0), userId);
    });

    await t.test("login: wrong password", async () => {
        const res = await login(USER.name, MD5("wrong"));
        assert.equal(res.headers["cho-token"], "no");
        const [id, payload] = firstPacket(res.body);
        assert.equal(id, 5);
        assert.equal(payload.readInt32LE(0), -1); // AuthenticationFailed
    });

    await t.test("login: unknown user", async () => {
        const res = await login("nobody", PASSWORD_MD5);
        assert.equal(firstPacket(res.body)[1].readInt32LE(0), -1);
    });

    await t.test("login: malformed request", async () => {
        const res = await login(null, null, "garbage");
        assert.equal(res.headers["cho-token"], "no");
        assert.equal(firstPacket(res.body)[1].readInt32LE(0), -1);
    });

    await t.test("score submission: wrong password is rejected", async () => {
        const res = await submitScore({ passwordMd5: MD5("wrong") });
        assert.equal(res.text, "error: pass");
    });

    await t.test("score submission: unknown user is rejected", async () => {
        const res = await submitScore({ username: "nobody" });
        assert.equal(res.text, "error: nouser");
    });

    await t.test("score submission: failed play is not stored", async () => {
        const res = await submitScore({ failTime: "5000" });
        assert.equal(res.text, "error: no");
    });

    await t.test("score submission: success", async () => {
        const res = await submitScore({ replay });
        assert.equal(res.status, 200);
        const match = res.text.match(/onlineScoreId:(\d+)/);
        assert.ok(match, res.text);
        scoreId = Number(match[1]);
        assert.match(res.text, /beatmapId:75\|/);
        assert.match(res.text, /chartId:beatmap\|.*rankAfter:1\|/);
        assert.match(res.text, /chartId:overall\|.*rankedScoreAfter:123456\|totalScoreBefore:\|totalScoreAfter:123456\|/);
    });

    await t.test("score submission: duplicate is ignored", async () => {
        const res = await submitScore({ replay });
        assert.equal(res.text, "error: no");
    });

    await t.test("score submission: totals add up over two plays", async () => {
        const res = await submitScore({ score: 200000, timestamp: "261217130000" });
        assert.match(res.text, /rankedScoreAfter:200000\|totalScoreBefore:\|totalScoreAfter:323456\|/);
    });

    await t.test("leaderboard shows the best score", async () => {
        const res = await request("osu", "GET", `/web/osu-osz2-getscores.php?c=${MAP_MD5}&us=${encodeURIComponent(USER.name)}`);
        const lines = res.text.split("\n");
        assert.equal(lines[0], "2|false|75|1|1|0|", res.text); // ranked, 1 score on the board
        assert.equal(lines[2], "Artist - Title [Normal]");
        assert.equal(lines[3], "2.50");
        // personal best line, then the board
        assert.match(lines[4], new RegExp(`^\\d+\\|${USER.name}\\|200000\\|`));
        assert.match(lines[5], new RegExp(`^\\d+\\|${USER.name}\\|200000\\|`));
    });

    await t.test("replay download returns the uploaded file", async () => {
        const res = await request("osu", "GET", `/web/osu-getreplay.php?c=${scoreId}`);
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, replay);
    });

    await t.test("replay download rejects non-numeric IDs", async () => {
        const res = await request("osu", "GET", "/web/osu-getreplay.php?c=..%2F..%2Fpackage");
        assert.equal(res.status, 400);
    });
});
