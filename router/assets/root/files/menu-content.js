// menu-content.json
module.exports = {
    method: "get",
    path: "/menu-content.json",
    handler(req, res) {
        res.redirect("https://assets.ppy.sh/menu-content.json")
    }
};