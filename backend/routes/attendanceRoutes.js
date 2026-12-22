const express = require("express");
const router = express.Router();
const { requireAuth, requireRole } = require("../middleware/auth");
const { coachCan } = require("../middleware/coachPerms");
const {
  listAttendance,
  attendanceSummary,
  getAttendance,
  createAttendance,
  updateAttendance,
  deleteAttendance,
} = require("../controllers/attendanceController");

// Attendance recording is a staff squad-management tool and may be selected
// by Admin as a subscription-gated feature for each team.
router.use(requireAuth);

// Bare "/summary" above "/:id", same reasoning as tournamentRoutes/athleteRoutes.
router.get("/summary", requireRole("ADMIN", "HEAD_COACH"), coachCan("attendance"), attendanceSummary);
router.get("/", requireRole("ADMIN", "HEAD_COACH"), coachCan("attendance"), listAttendance);
router.post("/", requireRole("ADMIN", "HEAD_COACH"), coachCan("attendance"), createAttendance);
router.get("/:id", requireRole("ADMIN", "HEAD_COACH"), coachCan("attendance"), getAttendance);
router.put("/:id", requireRole("ADMIN", "HEAD_COACH"), coachCan("attendance"), updateAttendance);
router.delete("/:id", requireRole("ADMIN", "HEAD_COACH"), coachCan("attendance"), deleteAttendance);

module.exports = router;
