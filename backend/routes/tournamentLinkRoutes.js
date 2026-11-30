const express = require("express");
const router = express.Router();
const { getPublicLink, registerViaLink } = require("../controllers/tournamentLinkController");

// PUBLIC — no login. The token in the URL is the only key; the link only
// works while it's open (on, inside its time window, and the tournament's
// registration isn't closed). See models/TournamentLink.js.
router.get("/:token", getPublicLink);
router.post("/:token/register", registerViaLink);

module.exports = router;
