const clientIp = require("@lib/clientIp");

// Parses the login request body. Returns an object, or an error message string.
module.exports = (req) => {

    let body = req.body
    body = body.toString("utf8");
    if (!body) return "There is no request body";

    const lines = body.split("\n")
                    .map(line => line.trim())
                    .filter(line => line.length > 0);
    if (lines.length !== 3) { return "There arent 3 lines worth of data" }

    const [username, passwordHash, extra] = lines;

    const extraSplit = extra.split("|");
    if (extraSplit.length < 5) return "Not enough data fields"; // if not enough fields, return null
    
    const utcOffset = parseInt(extraSplit[1])
    if (isNaN(utcOffset)) return "Timezone is NaN?"; // if timezone isnt a number, return null
    const dayHours = 24

    const securityHashes = extraSplit[3].split(":")
    const finalSecurityHashes = [
        securityHashes[0],         // osuMd5
        securityHashes[1] || "",   // adapters string
        securityHashes[2],         // macMd5
        securityHashes[3] || null, // uniqueId
        securityHashes[4] || null  // diskId
    ];

    return {
        username: username,                     // username ww
        passwordHash: passwordHash,             // MD5 hashed password
        version: extraSplit[0],                 // osu! build version
        timezone: utcOffset + dayHours,         // client expects (UTC offset + 24) to reduce the 24 later, frankly I dont really get why he does it this way? but ok 
        allowCity: extraSplit[2] === "1",       // is 1 or 0 <true or false>
        securityHashes: finalSecurityHashes,  // basic data
        blockNonFriendPM: extraSplit[4] === "1", // is 1 or 0 <true or false>
        ip: clientIp(req),
    };
}