const express = require("express");
const router = express.Router();

// Match ALL HTTP methods (GET, POST, etc.) and ALL paths (/)
router.all("*anything", (req, res) => {
    // Reconstruct the full destination URL with the path and query parameters
    const targetUrl = `https://b.ppy.sh${req.originalUrl}`;
    
    // 307 Temporary Redirect preserves HTTP Method (GET/POST) and body data
    return res.redirect(302, targetUrl);
});

module.exports = router;