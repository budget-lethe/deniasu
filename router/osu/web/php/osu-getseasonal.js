// osu-getseasonal.js
// Main menu background images (SEASONAL_BACKGROUNDS); an empty list keeps the default ones.
const config = require("@config/config")

module.exports = {
    method: "get",
    path: "/osu-getseasonal.php",
    handler(req, res) {
        res.json(config.seasonal_backgrounds);
    }
};
