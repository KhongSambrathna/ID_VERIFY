const mongoose = require("mongoose");
const { JERSEY_SIZES } = require("../utils/jerseySizes");

// One "jersey order" = one player's request to have a shirt printed with a
// given name/number for this team — self-registered from an individual
// Player login, or entered by an Admin/Head Coach on their behalf (no
// phone / couldn't self-serve), same idea as Tournament registrations.
// `fullName`/`photoUrl` are snapshots (same reasoning as
// Tournament.registrationSchema's) so this keeps making sense even if the
// athlete's profile is edited later.
const jerseyOrderSchema = new mongoose.Schema(
  {
    athlete: { type: mongoose.Schema.Types.ObjectId, ref: "Athlete", required: true },
    fullName: { type: String, required: true },
    photoUrl: { type: String, default: null },
    // What actually gets printed on the shirt — doesn't have to match
    // fullName (a nickname/short name is common).
    jerseyName: { type: String, required: true, trim: true },
    jerseyNumber: { type: Number, required: true, min: 0, max: 99 },
    // Kids/Adult size — see utils/jerseySizes.js for the fixed option list.
    jerseySize: { type: String, required: true, enum: JERSEY_SIZES },
    // A "Fan"/supporter jersey — not the athlete's own official kit, just
    // an extra shirt they (or staff on their behalf) ordered for
    // themselves as a fan/for a supporter, distinct from their one
    // official player jersey. Fan orders are exempt from the two rules
    // that apply to an athlete's own (non-Fan) order: jerseyNumber only
    // has to be unique among the team's other non-Fan orders (see
    // jerseyOrderController's isNumberTaken), and an athlete may have any
    // number of Fan orders even though they can still only have one
    // non-Fan order of their own.
    isFan: { type: Boolean, default: false },
    // Whether this order's jerseyNumber has been manually pushed onto the
    // athlete's own profile/squad-list record (see jerseyOrderController's
    // syncOrder/syncAthleteJerseyNumber) — a staff-clicked "Synchronize"
    // button, not automatic, since being paid isn't the same as the shirt
    // actually being printed. Resets to false whenever jerseyNumber
    // changes after a sync, as a reminder it may need re-syncing.
    // Deleting/removing this order never un-syncs it — the athlete's
    // profile simply keeps whatever number was last pushed to it.
    syncedToProfile: { type: Boolean, default: false },
    // Free-text note from whoever placed the order — e.g. a special request
    // or a detail that doesn't fit any other field. Optional, never gates
    // anything.
    note: { type: String, default: "", trim: true },
    // null = the player ordered it themselves; set = which Admin/Head Coach
    // account registered it on their behalf.
    registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    // Cash amount collected so far — a simple note in the list, same as
    // Tournament registrations' entry-fee tracking. There's no single fixed
    // jersey price configured anywhere in this app (unlike a tournament's
    // entryFee), so `feePaid` is a plain yes/no an Admin/Head Coach sets
    // themselves once it's been fully settled, rather than a computed
    // amount-vs-price comparison.
    feePaidAmount: { type: Number, default: 0, min: 0 },
    feePaid: { type: Boolean, default: false },
    feePaidAt: { type: Date, default: null },
    feePaidBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    // A Player can freely change their own jersey name/number/size/note,
    // but can't remove the order outright — this just flags it as "awaiting Admin/
    // Head Coach confirmation," same pattern as Athlete.assignments'
    // pendingRemoval and Tournament.registrationSchema's pendingRemoval.
    // The order stays fully in place until staff either confirms the
    // removal or declines it (keeping the order as-is). An Admin/Head
    // Coach removing an order by hand never goes through this flag.
    pendingRemoval: { type: Boolean, default: false },
    // "Sent to the printer" marker. Shirts are usually printed in rounds
    // (paid players first, the rest later), and often several teams'
    // orders go to the printer together - so this is a batch NUMBER shared
    // across teams (1, 2, 3...), not a plain yes/no. null = not sent yet.
    // Set/cleared from the Admin combined view (jerseyOrderController's
    // markPrinted/unmarkPrinted).
    printBatch: { type: Number, default: null, min: 1 },
    sentToPrintAt: { type: Date, default: null },
    sentToPrintBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    // Flipped on when jersey name/number/size is edited AFTER the order was
    // already sent to print - a reminder that the printed shirt no longer
    // matches and may need re-printing. Cleared when it's marked again.
    changedAfterPrint: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const teamSchema = new mongoose.Schema(
  {
    // canonical team name — chosen from a dropdown everywhere in the app so
    // athlete records and Head Coach accounts always match exactly, instead
    // of relying on someone typing the same name the same way every time.
    name: { type: String, required: true, unique: true, trim: true },

    // A static KHQR image (screenshot/export from the team's own ABA
    // Merchant mobile app) that this team's players scan to pay their fees
    // — for a team whose only ABA product is the Merchant app (no PayWay
    // API access), this is the whole payment flow: no amount is embedded in
    // a static QR, so whoever pays has to type the amount themselves, and
    // an Admin/Head Coach then manually records it as received (see
    // paymentController.recordCashPayment, method "ABA_QR"). Uploaded/
    // removed by that team's own Head Coach only (see
    // teamController.uploadMyKhqr/removeMyKhqr) — this is deliberately
    // per-team, not club-wide, since each team is its own paying tenant
    // with (potentially) its own separate ABA Merchant account.
    abaKhqrImageUrl: { type: String, default: null },
    abaKhqrImagePublicId: { type: String, default: null },

    // The team's own crest/badge — purely cosmetic, shown next to the QR
    // code on that team's players' ID cards (see IDCard.jsx). No sensitive
    // data involved (unlike the KHQR payment image above), so it's served
    // from a public, unauthenticated route (teamController.getTeamLogo).
    // Uploaded/removed either by that team's own Head Coach (uploadMyLogo/
    // removeMyLogo) or by an Admin for any team (uploadTeamLogo/
    // removeTeamLogo) — whichever is more convenient for a given club.
    logoUrl: { type: String, default: null },
    logoPublicId: { type: String, default: null },

    // This team's jersey/kit print orders — see jerseyOrderSchema above.
    // One combined list (not split per season/event) since a shirt order is
    // an ongoing thing, not scoped to any one tournament.
    jerseyOrders: { type: [jerseyOrderSchema], default: [] },
    // Admin can close jersey ordering for this team (e.g. once the list has
    // gone to the printer). While closed, Players and the Head Coach can't
    // add, edit or cancel orders — only an Admin can. Payment marking and
    // "Synchronize" still work. jerseyOrdersClosedNote is an optional
    // message shown to the team ("Closed — next round opens in January").
    jerseyOrdersOpen: { type: Boolean, default: true },
    // What this team's Head Coach is allowed to do — the Admin turns each
    // on/off on the Teams page (⚙️ System → Teams). See middleware/coachPerms.js.
    coachPerms: {
      athletes: { type: Boolean, default: true }, // add / edit / ask to remove players
      debts: { type: Boolean, default: true }, // student debts + recording payments
      tournaments: { type: Boolean, default: true }, // tournaments: create, register, fees, close
      invites: { type: Boolean, default: false }, // registration links for players
      jersey: { type: Boolean, default: true }, // team jersey orders
    },
    // Each team's paid plan is independent. Selected feature keys are
    // available while active and become gated after the paid-through date;
    // roster and public ID lookups are never part of this list.
    subscription: {
      amount: { type: Number, default: 0, min: 0 },
      currency: { type: String, enum: ["USD", "KHR"], default: "USD" },
      durationDays: { type: Number, default: 365, min: 1 },
      features: { type: [String], default: [] },
      status: { type: String, enum: ["inactive", "pending", "active", "expired"], default: "inactive" },
      startsAt: { type: Date, default: null },
      expiresAt: { type: Date, default: null },
    },
    jerseyOrdersClosedNote: { type: String, trim: true, default: "" },
    // Linked team in the Tournament app (tournament.brathna.com) — set when
    // Tournament sends its teams here (linkController.pushTeams).
    // ភ្ជាប់ជាមួយក្រុមក្នុងកម្មវិធី Tournament
    tournamentClubId: { type: String, default: null },
    nameKm: { type: String, trim: true, default: "" },
    // ថ្លៃហ្វឹកហាត់ — training fees, all in riel. Students pay ahead (by the
    // day, week or month) into a balance; every training session they
    // actually attend (present / late) costs pricePerSession. Absent or
    // excused = nothing is taken. So ៛10,000 a month with 4 sessions: come 3
    // times → ៛2,500 is left → next month they only pay ៛7,500.
    // See controllers/trainingFeeController.js.
    trainingFee: {
      enabled: { type: Boolean, default: false },
      pricePerSession: { type: Number, default: 2500, min: 0 },
      monthlyFee: { type: Number, default: 10000, min: 0 },
      sessionsPerWeek: { type: Number, default: 1, min: 1 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Team", teamSchema);
