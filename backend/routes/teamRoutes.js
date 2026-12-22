const express = require("express");
const router = express.Router();
const { coachCan } = require("../middleware/coachPerms");
const { requireAuth, requireRole } = require("../middleware/auth");
const upload = require("../middleware/upload");
const {
  listTeams,
  createTeam,
  deleteTeam,
  previewDeleteTeam,
  getMyKhqr,
  uploadMyKhqr,
  removeMyKhqr,
  getTeamLogo,
  getMyLogo,
  uploadMyLogo,
  removeMyLogo,
  uploadTeamLogo,
  removeTeamLogo,
  updateCoachPerms,
  updateTeamSubscription,
} = require("../controllers/teamController");
const { getMySubscription, createMySubscriptionPayment } = require("../controllers/teamSubscriptionController");
const {
  listMyJerseyOrders,
  listTeamJerseyOrders,
  registerMyJerseyOrder,
  registerJerseyOrderOnBehalfMine,
  registerJerseyOrderOnBehalfAdmin,
  updateMyTeamJerseyOrder,
  updateTeamJerseyOrderAdmin,
  setMyTeamJerseyOrderPaid,
  setTeamJerseyOrderPaidAdmin,
  syncMyTeamJerseyOrder,
  syncTeamJerseyOrderAdmin,
  removeMyTeamJerseyOrder,
  removeTeamJerseyOrderAdmin,
  keepMyTeamJerseyOrder,
  keepTeamJerseyOrderAdmin,
  listCombinedJerseyOrders,
  markJerseyOrdersPrinted,
  unmarkJerseyOrdersPrinted,
  setTeamJerseyOrdersStatus,
  setAllJerseyOrdersStatus,
  deleteSelectedJerseyOrders,
} = require("../controllers/jerseyOrderController");

// The public team-logo lookup and the "my team" KHQR/logo routes are kept
// above the blanket Admin-only gate below so they aren't swallowed by it.
// The logo lookup is what every ID card (IDCard.jsx) calls to show a
// team's crest next to its QR code.
router.get("/logo/:name", getTeamLogo);

// A team's static ABA Merchant KHQR image ("scan to pay" — see the Team
// model comment for why this exists instead of full PayWay API access).
// Read access also includes PLAYER (own team) since that's who actually
// needs to see it to pay; only the Head Coach can upload/remove it.
router.get("/mine/khqr", requireAuth, requireRole("HEAD_COACH", "PLAYER"), getMyKhqr);
router.put("/mine/khqr", requireAuth, requireRole("HEAD_COACH"), upload.single("khqr"), uploadMyKhqr);
router.delete("/mine/khqr", requireAuth, requireRole("HEAD_COACH"), removeMyKhqr);

// This Head Coach's own team's crest — self-service upload/remove, same
// shape as the KHQR routes above.
router.get("/mine/logo", requireAuth, requireRole("HEAD_COACH"), getMyLogo);
router.put("/mine/logo", requireAuth, requireRole("HEAD_COACH"), upload.single("logo"), uploadMyLogo);
router.delete("/mine/logo", requireAuth, requireRole("HEAD_COACH"), removeMyLogo);

// Per-team subscription: the team's Head Coach can view/request payment;
// only Admin configures its price, duration and gated features.
router.get("/mine/subscription", requireAuth, requireRole("HEAD_COACH"), getMySubscription);
router.post("/mine/subscription/payment", requireAuth, requireRole("HEAD_COACH"), createMySubscriptionPayment);

// This team's jersey/kit print orders. Read access includes PLAYER (own
// team) same as the KHQR routes above; only an individual Player login
// (req.athleteId set — checked in the controller) can register/edit/
// cancel their OWN order — a legacy shared team-wide Player login can
// still see the list but not act on it. Head Coach acts on any order on
// their own team; the equivalent Admin routes (any team, by :id) are
// below the blanket Admin-only gate.
router.get("/mine/jersey-orders", requireAuth, requireRole("HEAD_COACH", "PLAYER"), coachCan("jersey"), listMyJerseyOrders);
router.post("/mine/jersey-orders", requireAuth, requireRole("PLAYER"), coachCan("jersey"), registerMyJerseyOrder);
router.post(
  "/mine/jersey-orders/register-admin",
  requireAuth,
  requireRole("HEAD_COACH"),
  coachCan("jersey"),
  registerJerseyOrderOnBehalfMine
);
router.patch(
  "/mine/jersey-orders/:orderId",
  requireAuth,
  requireRole("HEAD_COACH", "PLAYER"),
  coachCan("jersey"),
  updateMyTeamJerseyOrder
);
router.patch(
  "/mine/jersey-orders/:orderId/paid",
  requireAuth,
  requireRole("HEAD_COACH"),
  coachCan("jersey"),
  setMyTeamJerseyOrderPaid
);
router.patch(
  "/mine/jersey-orders/:orderId/sync",
  requireAuth,
  requireRole("HEAD_COACH"),
  coachCan("jersey"),
  syncMyTeamJerseyOrder
);
router.delete(
  "/mine/jersey-orders/:orderId",
  requireAuth,
  requireRole("HEAD_COACH", "PLAYER"),
  coachCan("jersey"),
  removeMyTeamJerseyOrder
);
router.patch(
  "/mine/jersey-orders/:orderId/keep",
  requireAuth,
  requireRole("HEAD_COACH"),
  coachCan("jersey"),
  keepMyTeamJerseyOrder
);

router.use(requireAuth, requireRole("ADMIN"));

router.get("/", listTeams);

// Combined multi-team jersey list + print-batch marking. Declared before the
// "/:id/..." routes so "jersey-orders" is never read as a team id.
router.get("/jersey-orders/combined", listCombinedJerseyOrders);
router.patch("/jersey-orders/mark-printed", markJerseyOrdersPrinted);
router.patch("/jersey-orders/unmark-printed", unmarkJerseyOrdersPrinted);
router.patch("/jersey-orders/status-all", setAllJerseyOrdersStatus);
router.post("/jersey-orders/delete-selected", deleteSelectedJerseyOrders);

router.post("/", createTeam);
router.get("/:id/delete-preview", previewDeleteTeam);
router.delete("/:id", deleteTeam);
router.put("/:id/logo", upload.single("logo"), uploadTeamLogo);
router.delete("/:id/logo", removeTeamLogo);
// What this team's Head Coach may do (switches on the Teams page).
router.put("/:id/coach-perms", updateCoachPerms);
router.put("/:id/subscription", updateTeamSubscription);

// Admin flavor of the jersey-order routes above — any team, by Team._id.
router.get("/:id/jersey-orders", listTeamJerseyOrders);
router.patch("/:id/jersey-orders-status", setTeamJerseyOrdersStatus);
router.post("/:id/jersey-orders/register-admin", registerJerseyOrderOnBehalfAdmin);
router.patch("/:id/jersey-orders/:orderId", updateTeamJerseyOrderAdmin);
router.patch("/:id/jersey-orders/:orderId/paid", setTeamJerseyOrderPaidAdmin);
router.patch("/:id/jersey-orders/:orderId/sync", syncTeamJerseyOrderAdmin);
router.delete("/:id/jersey-orders/:orderId", removeTeamJerseyOrderAdmin);
router.patch("/:id/jersey-orders/:orderId/keep", keepTeamJerseyOrderAdmin);

module.exports = router;
