// libraries
require('module-alias/register');
const express = require("express")
const config = require("@config/config");

const app = express();

// routers
const osuRouter = require("./router/osu");
const apiRouter = require("./router/api");
const avatarRouter = require("./router/a");
const assetsRouter = require("./router/assets");
const beatmapRouter = require("./router/b");

// subdomain detection middleware
app.use((req, res, next) => {
    const host = req.headers.host || "";

    // remove port if present (localhost:8080)
    const cleanHost = host.split(":")[0];

    req.subdomain = cleanHost.split(".")[0]; // osu, c, a, assets, etc.

    next();
});


// route traffic based on subdomain
app.use(async (req, res, next) => {

    switch (req.subdomain) {
        case "osu":
            return await osuRouter(req, res, next);

        case "c":
            return await apiRouter(req, res, next);

        case "a":
            return await avatarRouter(req, res, next);

        case "assets":
            return await assetsRouter(req, res, next);

        case "b":
            return await beatmapRouter(req,res,next);

        default:
            return res.status(404).send("Unknown subdomain");
    }
});

// start server
app.listen(config.port, () => {
    console.log(`osu! server listening on port ${config.port}`);
});