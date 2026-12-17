const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const upload = require("multer")()

const entries = fs.readdirSync(__dirname);

for (const entry of entries) {
    if (entry === "index.js") continue;

    const fullEntryPath = path.join(__dirname, entry);
    if (!fs.statSync(fullEntryPath).isFile()) continue;

    const route = require(fullEntryPath);

    router[route.method.toLowerCase()](
        route.path,
        upload.any(),
        route.handler
    );
}

router.use((req, res) => {
    res.status(404).json({
        detail: "Not Found"
    });
});

module.exports = router;