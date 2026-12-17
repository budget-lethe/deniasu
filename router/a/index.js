// Avatars: serves <AVATAR_DIR>/<userid>.png, or <AVATAR_DIR>/default.png if there is none.
const express = require("express");
const router = express.Router();

const path = require("path");
const fs = require("fs");
const config = require("@config/config");

router.get("/:userid", (req, res) => {
    const userId = req.params.userid;
    const candidates = [];
    if (/^\d+$/.test(userId)) candidates.push(path.join(config.avatar_dir, `${userId}.png`));
    candidates.push(path.join(config.avatar_dir, "default.png"));

    const file = candidates.find(f => fs.existsSync(f));
    if (!file) return res.status(404).end();
    return res.sendFile(file);
})

module.exports = router;
