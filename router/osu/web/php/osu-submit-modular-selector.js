// osu-submit-modular-selector.php.js
// Score submission: the client sends the score encrypted (Rijndael-256, CBC) plus the replay file.

const fs = require("fs")
const path = require("path")
const bcrypt = require("bcrypt");

const Rijndael = require("rijndael-js");
const config = require("@config/config")
const axios = require("axios");
const db = require("@config/database")
const { BeatmapStatus, fromApiStatus } = require("@lib/beatmapStatus")

function decryptRijndael(key, ivB64, scoreB64) {
    const iv = Buffer.from(ivB64, "base64");
    const data = Buffer.from(scoreB64, "base64");

    const cipher = new Rijndael(Buffer.from(key, ""), "cbc");

    let decrypted = Buffer.from(
        cipher.decrypt(data, 256, iv)
    );

    // remove trailing zero padding
    while (
        decrypted.length &&
        decrypted[decrypted.length - 1] === 0
    ) {
        decrypted = decrypted.slice(0, -1);
    }

    return decrypted.toString("latin1");
}

// Returns accuracy as a fraction (0..1), or -1 for an unknown mode
function calculateAccuracy(scoreFields) {
    switch (scoreFields.mode) {
        case "0": { // osu!
            const objectCount = scoreFields.n_300 + scoreFields.n_100 + scoreFields.n_50 + scoreFields.n_miss
            return (300 * scoreFields.n_300 + 100 * scoreFields.n_100 + 50 * scoreFields.n_50) /
                (300 * objectCount)
        }
        case "1": { // taiko
            const perfect = scoreFields.n_300
            const great = scoreFields.n_100
            const miss = scoreFields.n_miss
            const objectCount = perfect + great + miss
            return (perfect + 0.5 * great) / objectCount
        }
        case "2": { // catch
            const caught = scoreFields.n_300 + scoreFields.n_100 + scoreFields.n_50
            const missed = scoreFields.n_miss + scoreFields.n_katu
            return caught / (caught + missed)
        }
        case "3": { // mania
            // TODO: add SV2 check ?
            const perfect = scoreFields.n_geki
            const great = scoreFields.n_300
            const good = scoreFields.n_katu
            const ok = scoreFields.n_100
            const meh = scoreFields.n_50

            const hitSV1 = 300 * (perfect + great) + 200 * good + 100 * ok + 50 * meh
            const objectCount = 300 * (perfect + great + good + ok + meh + scoreFields.n_miss)
            return hitSV1 / objectCount
        }
        default: return -1
    }
}

function buildDataFields(req) {
    return {
        exited_out: req.body["x"],
        fail_time: req.body["ft"],
        score: req.body["score"],      // encrypted score data
        fs: req.body["fs"],
        beatmap_hash: req.body["bmk"],
        storyboard_hash: req.body["sbk"],
        c1: req.body["c1"],
        st: req.body["st"],
        password_md5: req.body["pass"], // MD5 of the player's password
        osuver: req.body["osuver"],
        client_hash: req.body["s"],
        i: req.body["i"],
        iv_b64: req.body["iv"],
        token: req.body["token"]
    }
}

function parseScoreData(scoreData) {
    return {
        fileChecksum: scoreData[0],
        username: scoreData[1],
        scoreChecksum: scoreData[2],
        n_300: parseInt(scoreData[3]),
        n_100: parseInt(scoreData[4]),
        n_50: parseInt(scoreData[5]),
        n_geki: parseInt(scoreData[6]),
        n_katu: parseInt(scoreData[7]),
        n_miss: parseInt(scoreData[8]),
        score: scoreData[9],
        max_combo: scoreData[10],
        perfect: scoreData[11],
        rank: scoreData[12],
        mods: scoreData[13],
        pass: scoreData[14],
        mode: scoreData[15],
        timestamp: scoreData[16], // yyMMddHHmmss
        version: scoreData[17],
        anticheat_flags: scoreData[18],
    }
}

// The client expects one of these short error strings when a submission is rejected.
const reject = (res, reason) => res.status(200).send(`error: ${reason}`);

// TODO: Check if map ranked state was saved in DB, if not, request to osu.ppy.sh & cache it in DB.

module.exports = {
    method: "post",
    path: "/osu-submit-modular-selector.php",
    async handler(req, res) {
        const dataFields = buildDataFields(req);

        if (!dataFields.score || !dataFields.iv_b64 || !dataFields.osuver) {
            return reject(res, "no");
        }

        // Failed or quit plays are not stored.
        if (dataFields.exited_out != "0" || dataFields.fail_time != "0") {
            return reject(res, "no");
        }

        const aeskey = `osu!-scoreburgr---------${dataFields.osuver}`
        const scoreData = decryptRijndael(
            aeskey,
            dataFields.iv_b64,
            dataFields.score
        ).split(":");

        const scoreFields = parseScoreData(scoreData);
        if (!scoreFields.username) {
            return reject(res, "no");
        }

        const accuracy = calculateAccuracy(scoreFields)
        if (Number.isNaN(accuracy) || accuracy === -1) {
            return reject(res, "no");
        }

        // Find the user and check the password sent with the score
        const username_safe = scoreFields.username.trim().toLowerCase();
        const [users] = await db.execute(
            "SELECT id, password_hash FROM users WHERE username_safe = ? LIMIT 1",
            [username_safe]
        );

        if (!users.length) {
            return reject(res, "nouser");
        }
        if (!dataFields.password_md5 || !(await bcrypt.compare(dataFields.password_md5, users[0].password_hash))) {
            return reject(res, "pass");
        }

        const userId = users[0].id;

        let beatmap;
        try {
            const { data } = await axios.get(
                `${config.api_url}/get_beatmaps`,
                {
                    params: {
                        k: config.api_key,
                        h: dataFields.beatmap_hash,
                    },
                }
            );
            beatmap = data[0];
        } catch (err) {
            console.error("Failed to fetch beatmap:", err.message);
        }

        if (!beatmap) {
            return reject(res, "no"); // unknown beatmap
        }

        const status = fromApiStatus(beatmap.approved);

        const [existingScores] = await db.execute(
            `SELECT id
            FROM scores
            WHERE user_id = ?
            AND map_md5 = ?
            AND submit_time = ?
            LIMIT 1`,
            [
                userId,
                dataFields.beatmap_hash,
                scoreFields.timestamp
            ]
        );

        if (existingScores.length > 0) {
            console.log("Duplicate score submission ignored.");
            return res.status(200).send("error: no");
        }

        // The replay is sent as a file in the "score" form field
        const replayFile = (req.files || []).find(f => f.fieldname === "score") || (req.files || [])[0];

        const [result] = await db.execute(
            `INSERT INTO scores
            (
                user_id,
                map_md5,
                score,
                max_combo,
                mods,
                n_300,
                n_100,
                n_50,
                n_katu,
                n_geki,
                n_miss,
                perfect,
                acc,
                mode,
                status,
                submit_time,
                has_replay
            )
            VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                beatmap.file_md5,
                parseInt(scoreFields.score),
                parseInt(scoreFields.max_combo),
                parseInt(scoreFields.mods),
                scoreFields.n_300,
                scoreFields.n_100,
                scoreFields.n_50,
                scoreFields.n_katu,
                scoreFields.n_geki,
                scoreFields.n_miss,
                scoreFields.perfect === "True" || scoreFields.perfect === "1" ? 1 : 0,
                accuracy,
                parseInt(scoreFields.mode),
                status,
                scoreFields.timestamp,
                replayFile ? 1 : 0
            ]);

        const scoreId = result.insertId;

        if (replayFile) {
            fs.mkdirSync(config.replay_dir, { recursive: true });
            fs.writeFileSync(path.join(config.replay_dir, `replay_${scoreId}.osr`), replayFile.buffer);
        }

        // ===== Ranking charts shown after the play =====
        // Rank on this map = players with a better best score + 1
        const [[{ better }]] = await db.execute(
            `SELECT COUNT(DISTINCT user_id) AS better
            FROM scores
            WHERE map_md5 = ? AND status = ? AND score > ? AND user_id <> ?`,
            [beatmap.file_md5, status, parseInt(scoreFields.score), userId]
        );

        const [[{ total }]] = await db.execute(
            "SELECT COALESCE(SUM(score), 0) AS total FROM scores WHERE user_id = ? AND mode = ?",
            [userId, parseInt(scoreFields.mode)]
        );

        // Ranked score = sum of the best score on each ranked/approved map
        const [[{ ranked }]] = await db.execute(
            `SELECT COALESCE(SUM(best), 0) AS ranked FROM (
                SELECT MAX(score) AS best
                FROM scores
                WHERE user_id = ? AND mode = ? AND status IN (?, ?)
                GROUP BY map_md5
            ) t`,
            [userId, parseInt(scoreFields.mode), BeatmapStatus.Ranked, BeatmapStatus.Approved]
        );

        const accuracyPercent = (accuracy * 100).toFixed(2);

        const response = [
            `beatmapId:${beatmap.beatmap_id}|beatmapSetId:${beatmap.beatmapset_id}|beatmapPlaycount:${beatmap.playcount}|beatmapPasscount:${beatmap.passcount}|approvedDate:${beatmap.approved_date || ""}|`,
            `|chartId:beatmap|chartUrl:|chartName:Beatmap Ranking|rankBefore:|rankAfter:${better + 1}|rankedScoreBefore:|rankedScoreAfter:${scoreFields.score}|totalScoreBefore:|totalScoreAfter:${scoreFields.score}|maxComboBefore:|maxComboAfter:${scoreFields.max_combo}|accuracyBefore:|accuracyAfter:${accuracyPercent}|ppBefore:|ppAfter:0|onlineScoreId:${scoreId}|`,
            `|chartId:overall|chartUrl:|chartName:Overall Ranking|rankBefore:|rankAfter:|rankedScoreBefore:|rankedScoreAfter:${ranked}|totalScoreBefore:|totalScoreAfter:${total}|maxComboBefore:|maxComboAfter:${scoreFields.max_combo}|accuracyBefore:|accuracyAfter:${accuracyPercent}|ppBefore:|ppAfter:0|achievements-new:`
        ].join("\n");

        console.log(`Score ${scoreId} submitted by ${scoreFields.username} (${accuracyPercent}%)`);
        return res.status(200).send(response);
    }
};
