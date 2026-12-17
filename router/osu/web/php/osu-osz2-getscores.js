const axios = require("axios");
const config = require("@config/config");
const db = require("@config/database");
const { fromApiStatus } = require("@lib/beatmapStatus");

module.exports = {
    method: "get",
    path: "/osu-osz2-getscores.php",

    async handler(req, res) {
        if (!req.query.c) { return res.status(200).send("ok1"); } // TODO , TEST EDGE CASES BY POSTMAN-ING INVALID RESULTS TO EXISTING SERVERS.
        
        try {
            const { data } = await axios.get(`${config.api_url}/get_beatmaps`, {
                params: {
                    k: config.api_key,
                    h: req.query.c
                }
            })

            const status = fromApiStatus(data[0].approved)

            if(!req.query.us) { return res.status(200).send("ok"); } // TODO: Handle those better.

            let response = `${status}|false|${data[0].beatmap_id}|${data[0].beatmapset_id}|`;


            const [rows] = await db.query(
                `
                SELECT id
                FROM users
                WHERE username_safe = ?
                `,
                [req.query.us.trim().toLowerCase()]
            )

            if(rows.length == 0) {
                return res.status(200).send("ok"); // TODO: Handle those better.
            }

            const [userScore] = await db.query(
                `
                SELECT a.* FROM scores a
                JOIN (
                    SELECT 
                        user_id,
                        map_md5,
                        MAX(score) as max_score
                    FROM scores
                    	WHERE
                    		user_id = ?
                    		AND map_md5 = ?
                    GROUP BY user_id, map_md5
                ) s
                ON a.user_id = s.user_id
                AND a.map_md5 = s.map_md5
                AND a.score = s.max_score
                JOIN (
                    SELECT
                        user_id,
                        map_md5,
                        score,
                        MIN(submit_time) as min_submit_time
                    FROM scores
                    	WHERE
                    		user_id = ?
                    		AND map_md5 = ?
                    GROUP BY user_id, map_md5, score
                ) t
                ON a.user_id = t.user_id AND a.map_md5 = t.map_md5 AND a.submit_time = t.min_submit_time AND a.score = t.score
                `,
                [
                    rows[0].id,
                    req.query.c,
                    rows[0].id,
                    req.query.c
                ]
            );
            let scoreStr = "\n"
            if (userScore.length !== 0) {
                const scoreData = userScore[0];

                const user_id = scoreData.user_id;

                const [usernameRows] = await db.query(
                    `
                    SELECT username
                    FROM users
                    WHERE id = ?
                    `,
                    [user_id]
                );

                const username = usernameRows[0].username;

                const year = 2000 + Number(scoreData.submit_time.slice(0,2))
                const month = Number(scoreData.submit_time.slice(2,4) - 1) // JS months are 0-based
                const day = Number(scoreData.submit_time.slice(4,6))
                const hour = Number(scoreData.submit_time.slice(6,8))
                const minute = Number(scoreData.submit_time.slice(8,10))
                const second = Number(scoreData.submit_time.slice(10,12))

                const submit_time = Math.floor(Date.UTC(year, month, day, hour, minute, second) / 1000);

                scoreStr =
                    `${scoreData.id}|${username}|${scoreData.score}|${scoreData.max_combo}|${scoreData.n_50}|${scoreData.n_100}|${scoreData.n_300}|${scoreData.n_miss}|${scoreData.n_katu}|${scoreData.n_geki}|${scoreData.perfect}|${scoreData.mods}|${user_id}|1|${submit_time}|${scoreData.has_replay}\n`;
            }

            const [scores] = await db.execute(
            `
            SELECT s.*
            FROM scores s
            JOIN (
                SELECT user_id, MAX(score) AS best_score
                FROM scores
                WHERE map_md5 = ?
                AND status = ?
                GROUP BY user_id
            ) best
            ON s.user_id = best.user_id
            AND s.score = best.best_score
            WHERE s.map_md5 = ?
            AND s.status = ? 
            ORDER BY s.score DESC
            `,
            [
                req.query.c,
                status,
                req.query.c,
                status
            ]
            );

            response += `${scores.length}|0|\n`
            response += `0\n`
            response += `${data[0].artist} - ${data[0].title} [${data[0].version}]\n`
            response += `${Number(data[0].difficultyrating).toFixed(2)}\n`

            for(let i = 0; i < scores.length; i++) {
                const scoreData = scores[i]
                const user_id = scoreData.user_id
                const [rows] = await db.query(
                    `SELECT username FROM users WHERE id = ?`,
                    [user_id]
                );

                const username = rows[0].username;

                const year = 2000 + Number(scoreData.submit_time.slice(0,2))
                const month = Number(scoreData.submit_time.slice(2,4) - 1) // JS months are 0-based
                const day = Number(scoreData.submit_time.slice(4,6))
                const hour = Number(scoreData.submit_time.slice(6,8))
                const minute = Number(scoreData.submit_time.slice(8,10))
                const second = Number(scoreData.submit_time.slice(10,12))

                const submit_time = Math.floor(Date.UTC(year, month, day, hour, minute, second) / 1000);

                scoreStr += `${scoreData.id}|${username}|${scoreData.score}|${scoreData.max_combo}|${scoreData.n_50}|${scoreData.n_100}|${scoreData.n_300}|${scoreData.n_miss}|${scoreData.n_katu}|${scoreData.n_geki}|${scoreData.perfect}|${scoreData.mods}|${user_id}|1|${submit_time}|${scoreData.has_replay}`
                if(i < (scores.length - 1) ) scoreStr+="\n";
            }

            return res.status(200).send(response + scoreStr);

        }
        catch(err) {
            console.log(err)
            return res.status(200).send("ok2");
        }
    }
};