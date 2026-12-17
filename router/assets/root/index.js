const express = require("express");
const router = express.Router();

const filesRouter = require("./files");

router.use("/", filesRouter);

router.use((req, res) => {
    res.status(404).json({
        detail: "Not Found"
    });
});

module.exports = router;