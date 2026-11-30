const mongoose = require("mongoose");
const crypto = require("crypto");

// តំណចុះឈ្មោះចូលរួមការប្រកួត — a shareable TOURNAMENT sign-up link.
//
// Admin / Head Coach generates one for a tournament (usually one per team),
// pastes it in that team's Telegram/Facebook group, and anyone in the group
// opens it WITHOUT logging in: they pick their own name from the team's
// player list, confirm it with their date of birth, and they're registered —
// the same rules as normal self-registration (age limit, over-age slots,
// outside-district slots, per-team cap, unpaid-fee block) all still apply.
//
// The link only works while it's OPEN:
//   enabled   — the on/off switch. Turning it off closes the link at once.
//   opensAt   — optional start time. Before it, the page says "opens at …".
//   closesAt  — optional end time. After it, the page says "closed".
// So "open for exactly 3 days" = enabled + opensAt now + closesAt in 3 days,
// and it shuts itself without anyone having to remember.
// The tournament's own "Close registration" switch (registrationClosed) is
// the master switch: while it's on, no link works either.
//
// This is a different thing from RegistrationInvite (/register/<token>),
// which creates a brand-NEW player profile for a team. This link only signs
// up people who are ALREADY on the team into a tournament.
const tournamentLinkSchema = new mongoose.Schema(
  {
    // The secret in the URL (/t/<token>) — unguessable, so the link itself
    // is the only way in.
    token: { type: String, required: true, unique: true, index: true },
    tournament: { type: mongoose.Schema.Types.ObjectId, ref: "Tournament", required: true, index: true },
    // Which team's players this link lists and registers. Always set — a
    // Head Coach's links are forced to their own team server-side.
    team: { type: String, required: true },
    // Optional label shown in the staff list, e.g. "Group U16".
    label: { type: String, default: "", trim: true },
    enabled: { type: Boolean, default: true },
    opensAt: { type: Date, default: null },
    closesAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true },
    // How many people registered through this link (for the staff list).
    useCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// "off" (switched off) · "scheduled" (not open yet) · "ended" (time is up)
// · "open" (working right now).
tournamentLinkSchema.methods.state = function (now = Date.now()) {
  if (!this.enabled) return "off";
  if (this.opensAt && this.opensAt.getTime() > now) return "scheduled";
  if (this.closesAt && this.closesAt.getTime() <= now) return "ended";
  return "open";
};

tournamentLinkSchema.statics.generateToken = function () {
  // 12 random bytes → 16 url-safe characters: short enough to look tidy in a
  // Telegram message, still impossible to guess.
  return crypto.randomBytes(12).toString("base64url");
};

module.exports = mongoose.model("TournamentLink", tournamentLinkSchema);
