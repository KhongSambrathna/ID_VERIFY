const express = require("express");
const router = express.Router();
const { coachCan } = require("../middleware/coachPerms");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  createTournament,
  listTournaments,
  getTournament,
  updateTournament,
  deleteTournament,
  registerSelf,
  registerOnBehalf,
  unregister,
  keepRegistration,
  setRegistrationPaid,
  settleTournamentNow,
  setRegistrationClosed,
  exportRegistrationsCsv,
  setRegistrationCategories,
} = require("../controllers/tournamentController");
const { listLinks, createLink, updateLink, deleteLink } = require("../controllers/tournamentLinkController");

router.use(requireAuth);

// Bare paths above /:id, same reasoning as athleteRoutes.js.
// REFEREE only gets this list (name/dates/rules/spots, no per-player
// registration or fee detail) — see listTournaments' role-scoping comment.
router.get("/", requireRole("ADMIN", "HEAD_COACH", "PLAYER", "REFEREE"), coachCan("tournaments"), listTournaments);
router.post("/", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), createTournament);
router.get("/:id", requireRole("ADMIN", "HEAD_COACH", "PLAYER"), coachCan("tournaments"), getTournament);
router.put("/:id", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), updateTournament);
router.delete("/:id", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), deleteTournament);
router.get("/:id/export.csv", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), exportRegistrationsCsv);

// Self-registration — individual Player login only (the controller checks
// req.athleteId is actually set; a legacy shared team login gets a clear
// error instead of a 403 with no explanation).
router.post("/:id/register", requireRole("PLAYER"), coachCan("tournaments"), registerSelf);
router.delete("/:id/registrations/:registrationId", requireRole("ADMIN", "HEAD_COACH", "PLAYER"), coachCan("tournaments"), unregister);
// Decline a player's own pending withdrawal request — keeps them registered.
router.patch("/:id/registrations/:registrationId/keep", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), keepRegistration);

// Admin/Head Coach registering someone who has no login of their own.
router.post("/:id/register-admin", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), registerOnBehalf);

// Note "paid their entry fee on match day" / force-settle unpaid → debt.
router.patch("/:id/registrations/:registrationId/paid", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), setRegistrationPaid);
// Tag a player with the tournament's custom categories (per-team limits).
router.patch("/:id/registrations/:registrationId/categories", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), setRegistrationCategories);
router.post("/:id/settle-debts", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), settleTournamentNow);

// Open/close self-service registration for this tournament.
router.patch("/:id/registration-status", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), setRegistrationClosed);

// Shareable sign-up links (paste in a team's group — people register with no
// login while the link is open). The public side is routes/tournamentLinkRoutes.js.
router.get("/:id/links", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), listLinks);
router.post("/:id/links", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), createLink);
router.patch("/:id/links/:linkId", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), updateLink);
router.delete("/:id/links/:linkId", requireRole("ADMIN", "HEAD_COACH"), coachCan("tournaments"), deleteLink);

module.exports = router;
