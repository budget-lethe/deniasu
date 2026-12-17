// require libraries
const express = require("express");
const router = express.Router();

const path = require("path");
const fs = require("fs");

// scan folders inside current directory
const entries = fs.readdirSync(__dirname);

for (entry of entries) {
    
    const fullEntryPath = path.join(__dirname, entry);
    const isDir = fs.statSync(fullEntryPath).isDirectory();

    if (!isDir) continue;

    const childRouter = require(`./${entry}`);
    if(entry == "root") { entry = "" }

    router.use(`/${entry}`, childRouter);
}

module.exports = router;