const express = require("express");
const router = express.Router();

const phpRouter = require("./php");

router.use("/", phpRouter);

router.use((req, res) => {
    res.status(404).json({
        detail: "Not Found"
    });
});

module.exports = router;