// Per-team Coach permissions plus optional subscription expiry gates.
// Admins (also in coach mode) are never blocked.
const PERM_KEYS = ["athletes", "debts", "tournaments", "invites", "jersey"];
const DEFAULTS = { athletes: true, debts: true, tournaments: true, invites: false, jersey: true };

const cache = new Map(); // team → { at, perms }
async function permsOf(team) {
  if (!team) return { ...DEFAULTS };
  const hit = cache.get(team);
  if (hit && Date.now() - hit.at < 20 * 1000) return hit.perms;
  const Team = require("../models/Team");
  const t = await Team.findOne({ name: team }).select("coachPerms").lean();
  const perms = { ...DEFAULTS };
  for (const k of PERM_KEYS) if (typeof t?.coachPerms?.[k] === "boolean") perms[k] = t.coachPerms[k];
  if (cache.size > 500) cache.clear();
  cache.set(team, { at: Date.now(), perms });
  return perms;
}
const forgetTeam = (team) => (team ? cache.delete(team) : cache.clear());

async function subscriptionAllows(teamName, key) {
  const Team = require("../models/Team");
  const team = await Team.findOne({ name: teamName }).select("subscription").lean();
  const sub = team?.subscription;
  if (!(sub?.features || []).includes(key)) return true;
  return sub.status === "active" && Boolean(sub.expiresAt) && new Date(sub.expiresAt) > new Date();
}

const LABELS = {
  athletes: "បន្ថែម/កែ/ដកកីឡាករ (add/edit/remove players)",
  debts: "បំណុល និងការបង់ប្រាក់ (debts & payments)",
  tournaments: "ពាន (tournaments)",
  invites: "Link ចុះឈ្មោះ (registration links)",
  jersey: "កម្មង់អាវ (jersey orders)",
  attendance: "វត្តមាន (attendance)",
};

function coachCan(key) {
  return async (req, res, next) => {
    if (req.adminRole === "ADMIN" || req.isAdminCoachMode) return next();
    try {
      if (req.adminRole === "HEAD_COACH") {
        const perms = await permsOf(req.adminTeam);
        if (perms[key] === false) {
          return res.status(403).json({
            code: "NO_PERMISSION",
            perm: key,
            message: `Admin បានបិទសិទ្ធិនេះសម្រាប់ក្រុមរបស់អ្នក៖ ${LABELS[key]}`,
          });
        }
      }
      if (req.adminRole === "HEAD_COACH" || req.adminRole === "PLAYER") {
        if (!(await subscriptionAllows(req.adminTeam, key))) {
          return res.status(403).json({
            code: "SUBSCRIPTION_REQUIRED",
            perm: key,
            message: "ការជាវក្រុមបានផុតកំណត់ ឬមិនទាន់សកម្ម។ សូមបន្តការជាវដើម្បីប្រើមុខងារនេះ។",
          });
        }
      }
      return next();
    } catch (err) {
      return res.status(500).json({ message: err.message });
    }
  };
}

module.exports = { coachCan, permsOf, forgetTeam, subscriptionAllows, PERM_KEYS, DEFAULTS };
