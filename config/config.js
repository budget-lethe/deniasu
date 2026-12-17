// All settings come from environment variables (see .env.example).
const path = require("path");

const list = (value) => (value || "").split(",").map(s => s.trim()).filter(Boolean);

module.exports = {
    port: parseInt(process.env.PORT || "8080", 10),

    default_permissions: 1 | 4, // normal + supporter

    // osu! API v1 key, used to look up beatmaps: https://osu.ppy.sh/home/account/edit#legacy-api
    api_key: process.env.OSU_API_KEY || "",
    api_url: (process.env.OSU_API_URL || "https://osu.ppy.sh/api").replace(/\/+$/, ""),

    // Optional MaxMind GeoLite2-City database, used for country flags and map location
    geoip_db: process.env.GEOIP_DB || "",

    // Where replays and avatars are stored
    replay_dir: path.resolve(process.env.REPLAY_DIR || path.join(__dirname, "..", "data", "replays")),
    avatar_dir: path.resolve(process.env.AVATAR_DIR || path.join(__dirname, "..", "data", "avatars")),

    // Seasonal background image URLs shown in the client's main menu (comma-separated)
    seasonal_backgrounds: list(process.env.SEASONAL_BACKGROUNDS),
};
