// Ranked status values the osu! client expects.
const BeatmapStatus = Object.freeze({
    Unsubmitted: -1,
    Unranked: 0,
    Outdated: 1,
    Ranked: 2,
    Approved: 3,
    Qualified: 4,
    Loved: 5
});

// Converts the osu! API v1 "approved" value to the client's status:
// -2 graveyard, -1 WIP, 0 pending, 1 ranked, 2 approved, 3 qualified, 4 loved
function fromApiStatus(approved) {
    switch (parseInt(approved, 10)) {
        case -2: // graveyard
        case -1: // WIP
        case 0:  // pending
            return BeatmapStatus.Unranked;
        case 1: return BeatmapStatus.Ranked;
        case 2: return BeatmapStatus.Approved;
        case 3: return BeatmapStatus.Qualified;
        case 4: return BeatmapStatus.Loved;
        default: return BeatmapStatus.Unsubmitted;
    }
}

module.exports = { BeatmapStatus, fromApiStatus };
