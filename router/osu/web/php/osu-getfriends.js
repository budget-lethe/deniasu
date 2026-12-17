// osu-getfriends.js
module.exports = {
    method: "get",
    path: "/osu-getfriends.php",
    handler(req, res) {
        res.status(200);
        res.end();
    }
};