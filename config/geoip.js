// Optional GeoIP lookups. Without a database file, every lookup returns null
// (country "XX", map location 0,0).
const maxmind = require("maxmind");
const config = require("./config");

let readerPromise = Promise.resolve(null);

if (config.geoip_db) {
    readerPromise = maxmind.open(config.geoip_db).catch((err) => {
        console.warn(`GeoIP database not loaded (${err.message}); continuing without it.`);
        return null;
    });
}

module.exports = async function lookup(ip) {
    const reader = await readerPromise;
    if (!reader || !ip) return null;
    try {
        return reader.get(ip);
    } catch {
        return null; // invalid IP string
    }
};
