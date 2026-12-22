const Team = require("../models/Team");
const Payment = require("../models/Payment");
const pay = require("../utils/khqrPay");

const paymentView = (p) => ({
  status: p.status,
  kind: p.kind,
  amount: p.amount,
  currency: p.currency,
  qr: p.status === "PENDING" ? p.qr : "",
  md5: p.reference,
  expiresAt: p.expiresAt,
  label: p.label,
});

exports.getMySubscription = async (req, res) => {
  try {
    const team = await Team.findOne({ name: req.adminTeam });
    if (!team) return res.status(404).json({ message: "Your team was not found" });
    if (team.subscription?.status === "active" && team.subscription.expiresAt && new Date(team.subscription.expiresAt) <= new Date()) {
      team.subscription.status = "expired";
      await team.save();
    }
    const pending = await Payment.findOne({ team: team.name, kind: "TEAM_SUBSCRIPTION", method: "BAKONG", status: "PENDING" }).sort({ createdAt: -1 });
    res.json({ team: team.name, subscription: team.subscription, payment: pending ? paymentView(pending) : null });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createMySubscriptionPayment = async (req, res) => {
  try {
    const team = await Team.findOne({ name: req.adminTeam });
    if (!team) return res.status(404).json({ message: "Your team was not found" });
    const sub = team.subscription;
    if (!sub || !sub.features?.length) return res.status(400).json({ message: "Admin has not selected subscription features for your team" });
    if (!Number.isFinite(sub.amount) || sub.amount <= 0) return res.status(400).json({ message: "Admin has not set a subscription price for your team" });
    const settings = await pay.getSettings();
    if (!settings.bakongAccountId) return res.status(400).json({ message: "KHQR payments are not configured yet" });

    await Payment.updateMany(
      { team: team.name, kind: "TEAM_SUBSCRIPTION", method: "BAKONG", status: "PENDING" },
      { $set: { status: "CANCELLED" } }
    );
    const qr = pay.makeQr(settings, {
      amount: sub.currency === "KHR" ? Math.round(sub.amount) : Math.round(sub.amount * 100) / 100,
      currency: sub.currency,
      billNumber: `SUB-${String(team._id).slice(-8)}-${Date.now().toString().slice(-6)}`,
    });
    const payment = await Payment.create({
      kind: "TEAM_SUBSCRIPTION",
      team: team.name,
      amount: qr.amount,
      currency: qr.currency,
      method: "BAKONG",
      status: "PENDING",
      reference: qr.md5,
      qr: qr.qr,
      expiresAt: qr.expiresAt,
      label: `Team subscription · ${team.name}`,
      subscriptionDays: sub.durationDays,
      subscriptionFeatures: [...sub.features],
    });
    res.status(201).json(paymentView(payment));
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
};
