// osu-getreplay.js
const fs = require("fs")
const path = require("path")
const config = require("@config/config")

module.exports = {
    method: "get",
    path: "/osu-getreplay.php",
    handler(req, res) {
        const scoreId = req.query.c;

        // score IDs are numeric; anything else could point outside the replay folder
        if (!scoreId || !/^\d+$/.test(scoreId)) {
            return res.status(400).send("Invalid score id");
        }

        const replayPath = path.join(config.replay_dir, `replay_${scoreId}.osr`);

        if (!fs.existsSync(replayPath)) {
            return res.status(404).send("Replay not found");
        }

        return res.send(fs.readFileSync(replayPath));
    }
};
