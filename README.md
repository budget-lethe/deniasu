# Deniasu

An **osu! (stable) private server written from scratch in Node.js**.

The goal of the project was to understand how the osu! client talks to its server: the binary Bancho protocol used for login and presence, and the HTTP endpoints used for leaderboards and score submission. The protocol was worked out by capturing and analyzing the client's traffic.

> Educational project. Not affiliated with or endorsed by osu! or ppy Pty Ltd.

## Status

Early work in progress.

| Working | Not yet |
|---|---|
| Account registration (in-game sign-up form) | Sessions after login (presence, online users) |
| Login (Bancho protocol version 19) | Chat |
| Leaderboards (global top scores + your best score) | Multiplayer, spectating |
| Score submission (decryption, validation, storage) | pp calculation, user stats updates |
| Replay upload and download | Friends list |
| | Choosing the game mode at login (stats are shown for Taiko) |
| | Endpoints the client calls that still return 404: `bancho_connect.php`, `osu-getbeatmapinfo.php` (ranked status in song select), `osu-rate.php`, `osu-markasread.php`, `lastfm.php` |

Tested with the real osu! (stable) client on a local test domain: registration, login, leaderboards and score submission with replay upload all work.

## How it works

The client is pointed at the server's domain and uses several subdomains. One Express app routes each request by subdomain:

| Subdomain | Purpose | Code |
|---|---|---|
| `c.` | Bancho: binary login protocol | `router/api` |
| `osu.` | Web endpoints: registration, leaderboards, score submission, replays | `router/osu` |
| `a.` | Avatars | `router/a` |
| `b.` | Beatmap files (redirected to the official server) | `router/b` |
| `assets.` | Menu content (redirected to the official server) | `router/assets` |

Routes in `router/osu/web/php` are loaded automatically: each file exports `{ method, path, handler }`.

### Bancho protocol

Every Bancho packet has a 7-byte header followed by its payload:

| Bytes | Type | Meaning |
|---|---|---|
| 0–1 | uint16 LE | packet ID |
| 2 | uint8 | compression flag (0) |
| 3–6 | int32 LE | payload length |

Strings use the osu! format: `0x0B`, then the UTF-8 byte length as ULEB128, then the bytes (or a single `0x00` for an empty value).

`router/api/packetBuilder.js` builds packets from a list of typed fields, so the sizes never have to be computed by hand:

```js
buildPacket(packetIDs.ServerRequests.Bancho_UserPresence, [
    ["int32", userId],
    ["osustring", username],
    ["float", longitude],
    ["float", latitude],
]);
```

The login request body has three lines: username, MD5 of the password, and a `|`-separated line with the client version, UTC offset, hardware hashes and privacy settings (`router/api/helpers/parseLoginData.js`). On success the server replies with a batch of packets: login reply (user ID), protocol version, permissions, announcement, friends list, user presence, user stats and the default chat channels.

### Score submission

The client sends the score encrypted with **Rijndael-256 in CBC mode**. The key is derived from the client build (`osu!-scoreburgr---------<osuver>`) and the IV is sent with the request. After decryption the score is a `:`-separated list of hit counts, combo, mods, mode, timestamp, etc.

The server then:

1. rejects failed or quit plays,
2. checks the player's password,
3. computes accuracy for the play's mode (osu!, Taiko, Catch, mania),
4. looks up the beatmap's ranked status through the osu! API,
5. ignores duplicate submissions,
6. stores the score and the replay file,
7. answers with the ranking charts shown after the play (rank on the map, ranked and total score).

### Security

- Passwords are stored as **bcrypt** hashes of the MD5 hash the client sends; plain passwords are never stored.
- All SQL queries are parameterized.
- Replay downloads only accept numeric score IDs, so requests can't read files outside the replay folder.

## Setup

Requirements: **Node.js 20.6+** and **MySQL 8** (or MariaDB).

```bash
npm install
mysql -u root -p < config/schema.sql
cp .env.example .env      # then fill in the database user and your osu! API key
npm start
```

Configuration is read from `.env` (see `.env.example`):

| Variable | Meaning |
|---|---|
| `PORT` | HTTP port (default 8080) |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| `OSU_API_KEY` | osu! API v1 key, used to look up beatmaps ([get one here](https://osu.ppy.sh/home/account/edit#legacy-api)) |
| `GEOIP_DB` | Optional path to a [MaxMind GeoLite2-City](https://dev.maxmind.com/geoip/geolite2-free-geolocation-data) `.mmdb` file, for country flags and map location. Not included: download it with a free MaxMind account. |
| `REPLAY_DIR`, `AVATAR_DIR` | Where replays and avatars are stored (default `data/`) |
| `SEASONAL_BACKGROUNDS` | Optional main menu background image URLs, comma-separated |

To connect a client, point a domain and its subdomains (`c.`, `osu.`, `a.`, `b.`, `assets.`) at the server and start osu! with `-devserver <domain>`. The client uses HTTPS, so run the server behind a reverse proxy that handles TLS (for example nginx or Cloudflare). Behind Cloudflare, the real client IP is read from the `cf-connecting-ip` header.

## Tests

`test/e2e.test.js` starts the server against a real MySQL/MariaDB test database and a mock osu! API, then sends the same requests the client does: registration, login (correct and wrong password, malformed), score submission (wrong password, failed play, duplicate, success), leaderboard and replay download.

```bash
TEST_DB_USER=root TEST_DB_PASSWORD=... npm test
```

| Variable | Default |
|---|---|
| `TEST_DB_HOST` | `127.0.0.1` |
| `TEST_DB_PORT` | `3306` |
| `TEST_DB_USER` | `root` |
| `TEST_DB_PASSWORD` | (empty) |
| `TEST_DB_NAME` | `deniasu_test` |

The test database is dropped and recreated on each run, so its name must contain `test`. If no database server is reachable, the test is skipped.

## Project structure

```
index.js                  subdomain routing, server start
config/                   settings (.env), MySQL pool, GeoIP, database schema
lib/                      client IP, beatmap status mapping
test/                     end-to-end test (needs MySQL/MariaDB)
router/api/               Bancho: packet IDs, packet builder, binary reader/writer, login
router/osu/users.js       registration
router/osu/web/php/       leaderboards, score submission, replays, friends, seasonal backgrounds
router/a, router/b, router/assets
```

## License

[MIT](LICENSE)
