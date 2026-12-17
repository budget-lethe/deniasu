const parseLoginData = require("./parseLoginData")
const {
    buildPayload,
    buildPacket
} = require("../packetBuilder");
const packetIDs = require("../packetIDs")
const db = require('@config/database');
const crypto = require("crypto")
const bcrypt = require("bcrypt");
const geoLookup = require('@config/geoip');

module.exports = async (req, res) => {
    const response = {
        "status": 200,
        "errors": []
    }
    const loginData = parseLoginData(req);

    const OsuMinimumVersion = 0
    const ProtocolVersion = 19

    // malformed login request
    if (typeof loginData === "string") {
        res.set({
            "cho-token": "no",
            "connection": "close"
        })
        return res.send(buildPacket(packetIDs.ServerRequests.Bancho_LoginReply, [
            ["int32", packetIDs.LoginErrors.AuthenticationFailed]
        ]))
    }

    if (loginData.securityHashes.length < 4) {
        res.set({
            "cho-token": "0",
            "connection": "close"
        })
        const errPayload = buildPayload([
            ["int32", packetIDs.LoginErrors.OldVersion]
        ])
        return res.send(buildPacket(packetIDs.ServerRequests.Bancho_LoginReply, errPayload))
    }

    // check username and password 
    try {
        const [rows] = await db.query(
            "SELECT id, username, password_hash, privileges FROM users WHERE username_safe = ? LIMIT 1",
            [loginData.username.toLowerCase()]
        );

        if (rows.length === 0 || !(await bcrypt.compare(loginData.passwordHash, rows[0].password_hash))) {
            res.set({
                "cho-token": "no",
                "connection": "close"
            });

            const errPayload = buildPayload([
                ["int32", packetIDs.LoginErrors.AuthenticationFailed]
            ]);

            return res.status(200).send(
                buildPacket(packetIDs.ServerRequests.Bancho_LoginReply, [
                    ["buffer", errPayload]
                ])
            );
        }

        const version = loginData.version.replace(/[^0-9.]/g, "");
        if (version < OsuMinimumVersion) {
            res.set({
                "cho-token": "no",
                "connection": "close"
            })
            const errBuf = buildPayload([
                ["int32", packetIDs.LoginErrors.OldVersion]
            ])
            return res.status(200).send(buildPacket(packetIDs.ServerRequests.Bancho_LoginReply, [
                ["buffer", errBuf]
            ]))
        }

        // ==========================================
        // FETCH USER REAL STATS FROM DATABASE
        // ==========================================
        const userId = rows[0].id;
        const currentMode = packetIDs.PlayModes.Taiko; // Or extract from loginData if sent

        // Change 'user_stats' to your exact table name if different
        const [statsRows] = await db.query(
            "SELECT pp, ranked_score, total_score, playcount, acc FROM user_stats WHERE user_id = ? AND mode = ? LIMIT 1",
            [userId, currentMode]
        );

        // Fallback defaults if no record exists for this specific mode yet
        const dbStats = statsRows[0] || {
            pp: 0,
            ranked_score: 0n,
            total_score: 0n,
            playcount: 0,
            acc: 0.0
        };

        const packetList = [];
        res.set({
            "cho-token": crypto.randomUUID(),
            "connection": "keep-alive"
        })
        packetList.push(buildPacket(packetIDs.ServerRequests.Bancho_LoginReply, [ // login
            ["int32", userId]
        ]))
        packetList.push(buildPacket(packetIDs.ServerRequests.Bancho_ProtocolNegotiation, [
            ["int32", ProtocolVersion]
        ]))
        packetList.push(buildPacket(packetIDs.ServerRequests.Bancho_LoginPermissions, [
            ["int32", rows[0].privileges]
        ]))
        packetList.push(buildPacket(packetIDs.ServerRequests.Bancho_Announce, [ // notification
            ["osustring", "Welcome to Deniasu, we hope you'll have fun."]
        ]))
        
        // TODO: Relationship friends table.
        const friends = [];
        packetList.push(buildPacket(packetIDs.ServerRequests.Bancho_FriendsList, [
            ["short", friends.length],
            ...friends.map(id => ["int32", id])
        ]))

        const geo = await geoLookup(loginData.ip);
        const mockData = {
            userId: userId,
            username: rows[0].username,
            isAdmin: false,
            permission: rows[0].privileges,
            mode: currentMode,
            testBuild: true,
            countryCode: 0, // TODO: map users.country to the osu! country id (0 = unknown)
            longitude: geo?.location?.longitude || 0,
            latitude: geo?.location?.latitude || 0,
            rank: 1, // You might need a leaderboards query later to calculate global rank
            timezone: loginData.timezone
        }
        mockData.status = {
            status: packetIDs.Status.Idle,
            statusText: "",
            beatmapChecksum: "",
            mods: packetIDs.Mods.None,
            playMode: currentMode,
            beatmapId: 0
        }

        // =========================
        // 1. USER PRESENCE PACKET
        // =========================
        packetList.push(
            buildPacket(packetIDs.ServerRequests.Bancho_UserPresence, [
                ["int32", mockData.userId],
                ["osustring", mockData.username],
                ["byte", mockData.timezone],
                ["ubyte", mockData.countryCode],
                ["byte", (mockData.permission & 0x1F) | ((mockData.mode & 0x07) << 5)], 
                ["float", mockData.longitude],
                ["float", mockData.latitude],
                ["int32", mockData.rank]
            ])
        );

        // =========================
        // 2. USER STATS UPDATE PACKET (Using DB Data)
        // =========================
        packetList.push(
            buildPacket(packetIDs.ServerRequests.Bancho_HandleOsuUpdate, [
                ["int32", mockData.userId],
                
                // STATUS DATA
                ["byte", mockData.status.status],
                ["osustring", mockData.status.statusText],
                ["osustring", mockData.status.beatmapChecksum],
                ["uint32", mockData.status.mods],
                ["byte", mockData.status.playMode],
                ["int32", mockData.status.beatmapId],

                // REAL STATS FROM DATABASE
                ["int64", BigInt(dbStats.ranked_score)], 
                ["float", parseFloat(dbStats.acc) / 100], // osu! expects accuracy as a fractional float (e.g., 0.9825 for 98.25%)
                ["int32", parseInt(dbStats.playcount)], 
                ["int64", BigInt(dbStats.total_score)], 
                ["int32", mockData.rank], 
                ["short", parseInt(dbStats.pp)] // osu! handles global rank positioning here too
            ])
        );

        const channels = ["#osu", "#announce", "#lobby"];
        for (const channelName of channels) {
            packetList.push(
                buildPacket(packetIDs.ServerRequests.Bancho_ChannelJoinSuccess, [
                    ["osustring", channelName]
                ])
            );
        }

        packetList.push(
            buildPacket(packetIDs.ServerRequests.Bancho_ChannelListingComplete)
        )

        return res.status(200).send(Buffer.concat(packetList))

    } catch (err) {
        console.error("Server Error: ", err);
        res.set({
            "cho-token": "0",
            "connection": "close"
        });
        const announceBuf = buildPayload([
            ["osustring", "The server services aren't available right now, sorry for the inconvenience."]
        ])
        return res.status(200).send(
            buildPacket(packetIDs.ServerRequests.Bancho_Announce, [
                ["buffer", announceBuf]
            ])
        )
    }
}