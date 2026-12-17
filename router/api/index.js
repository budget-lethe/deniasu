const playerAuthentication = require("./helpers/playerAuthentication")
const express = require("express");
const router = express.Router();

router.use(express.raw({
    type: () => true,
    limit: "10mb"
}));

router.post("/", (req, res) => {
    if(!req.headers["osu-token"]) {
        return playerAuthentication(req,res);
    }
    return res.status(200).end()
});

module.exports = router;


/*
        const friends = []
        const friendsBuf = new BinaryWriter(2 + friends.length * 4)
        friendsBuf.WriteShort(friends.length)
        for (const friend of friends) {
            friendsBuf.WriteInt32(friend)
        }

        const dataBuf = new binaryWriter(256);
*/