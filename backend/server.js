require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const multer = require("multer");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const athleteRoutes = require("./routes/athleteRoutes");
const coachRoutes = require("./routes/coachRoutes");
const teamRoutes = require("./routes/teamRoutes");
const sponsorRoutes = require("./routes/sponsorRoutes");
const shareRoutes = require("./routes/shareRoutes");
const tournamentRoutes = require("./routes/tournamentRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const bakongRoutes = require("./routes/bakongRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const trainingFeeRoutes = require("./routes/trainingFeeRoutes");
const schoolImportRoutes = require("./routes/schoolImportRoutes");
const registrationRoutes = require("./routes/registrationRoutes");
const tournamentLinkRoutes = require("./routes/tournamentLinkRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const tournamentPlanRoutes = require("./routes/tournamentPlanRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const chatRoutes = require("./routes/chatRoutes");
const telegramRoutes = require("./routes/telegramRoutes");
const geoRoutes = require("./routes/geoRoutes");
const linkRoutes = require("./routes/linkRoutes");
// The shop (products, stock, invoices, packages, purchase plans, money, KHQR
// settings, shop bot + Mini App) is its own app now: shop-project.

const app = express();

// Render (and most hosts) put the app behind a proxy — without this,
// req.ip is always the proxy's own address, not the real visitor's, which
// would make the QR-verify scan log useless.
app.set("trust proxy", true);

connectDB();

// exposedHeaders lets the browser read the renewed login token the auth
// middleware sends back (sliding session — see middleware/auth.js).
app.use(cors({ exposedHeaders: ["X-Refresh-Token", "X-Account-Changed"] }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// serve uploaded photos / documents / qr codes statically
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/athletes", athleteRoutes);
app.use("/api/coach", coachRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/sponsors", sponsorRoutes);
app.use("/api/tournaments", tournamentRoutes);
// Public tournament sign-up links (no login) — /t/<token> on the website.
app.use("/api/tournament-links", tournamentLinkRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/bakong", bakongRoutes);
app.use("/api/attendance", attendanceRoutes);
// ថ្លៃហ្វឹកហាត់ — training fees (pay by day/week/month, charged per session attended).
app.use("/api/training-fees", trainingFeeRoutes);
// 🏫 Admin: import students from the school-management app (its database, read only).
app.use("/api/school-import", schoolImportRoutes);
// Player self-registration via a Head Coach's shared link — public token
// routes (a brand-new player with no account submits their own details) plus
// coach/admin routes to create & manage those links.
app.use("/api/registration", registrationRoutes);
// Visitor analytics — public page-view tracking + the admin report.
app.use("/api/analytics", analyticsRoutes);
// Shop invoices (Admin) — stock lines cut stock automatically.
// Shop packages/bundles (e.g. tournament package: trophy + medals + fees).
// Purchase planning — costs, delivery dates and expected profit before buying.
// Trophy / tournament planning calendar.
app.use("/api/tournament-plans", tournamentPlanRoutes);
// In-website notifications (🔔 in the top bar).
app.use("/api/notifications", notificationRoutes);
// 💬 Chat between accounts.
app.use("/api/chat", chatRoutes);
// Personal finance (Admin): daily income/expenses, debts, monthly plan.
// Telegram shop bot (webhook) + private alerts for the Admin.
app.use("/api/telegram", telegramRoutes);
app.use("/api/geo", geoRoutes);
// read-only team/player API for your other apps (Tournament, Shop)
app.use("/api/link/v1", linkRoutes);
// Social-media share/preview pages — paste these into Facebook/Telegram
// instead of the plain frontend links to get a real preview image
// (see shareController.js for why the SPA can't provide this on its own).
app.use("/share", shareRoutes);

app.get("/", (req, res) => {
  res.send("Athlete Verification API is running");
});

// Centralized error handler — must be registered last, after every route.
// Without this, an error thrown in a route or middleware (e.g. multer's
// fileFilter rejecting a bad file type, or a file over the 10MB limit)
// fell through to Express's default handler: an HTML error page the
// frontend can't parse as JSON (so the user only ever saw a generic
// "Failed to save athlete"), plus a scary stack trace dumped to this
// console. Now the real reason reaches the browser as clean JSON.
app.use((err, req, res, next) => {
  if (!err) return next();
  if (err instanceof multer.MulterError) {
    // e.g. "File too large" when a photo/document is over the 10MB cap
    return res.status(400).json({ message: err.message });
  }
  console.error(err.stack || err.message);
  res.status(err.status || 500).json({ message: err.message || "Something went wrong" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

// KHQR: ask Bakong about unpaid student-fee / entry-fee QR codes every 20 s
// (does nothing when there are none). Shop orders + money alerts run in the shop app.
if (process.env.NODE_ENV !== "test") {
  const { runFeeChecks } = require("./utils/feePayments");
  setInterval(() => runFeeChecks().catch(() => {}), 20 * 1000);

  // 🔄 Students imported from the school-management app follow its changes
  // (name, date/place of birth, address, photo) — checked every hour.
  if (process.env.SCHOOL_MONGO_URI) {
    const { syncAll } = require("./controllers/schoolImportController");
    const runSchoolSync = () =>
      syncAll()
        .then((r) => r.updated && console.log(`[school sync] updated ${r.updated} of ${r.checked} athletes`))
        .catch((err) => console.warn(`[school sync] ${err.message}`));
    setTimeout(runSchoolSync, 60 * 1000);
    setInterval(runSchoolSync, 60 * 60 * 1000);
  }
}
