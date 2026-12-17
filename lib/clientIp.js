// The client's IP address. Behind Cloudflare the real address is in the
// cf-connecting-ip header; otherwise use the socket address.
// Note: only trust cf-connecting-ip if the server is reachable through Cloudflare only.
module.exports = (req) => req.headers["cf-connecting-ip"] || req.ip;
