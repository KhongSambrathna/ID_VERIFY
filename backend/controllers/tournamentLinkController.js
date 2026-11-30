const Tournament = require("../models/Tournament");
const TournamentLink = require("../models/TournamentLink");
const Athlete = require("../models/Athlete");
const { notifyTeamCoaches } = require("../utils/notify");
const {
  buildRegistration,
  ensureTournamentLineup,
  addAthleteToLineup,
  isTeamAllowed,
  canSee,
} = require("./tournamentController").helpers;

// តំណចុះឈ្មោះប្រកួត — shareable tournament sign-up links (see
// models/TournamentLink.js for the whole idea).
//   Staff side  (Admin / Head Coach):  /api/tournaments/:id/links…
//   Public side (no login):            /api/tournament-links/:token…

// ---------------------------------------------------------------- helpers

// "" / null → null, otherwise a valid Date or a 400.
function parseDate(value, label) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw { status: 400, message: `Invalid ${label}` };
  return d;
}

function checkWindow(opensAt, closesAt) {
  if (opensAt && closesAt && closesAt.getTime() <= opensAt.getTime()) {
    throw { status: 400, message: "The closing time must be after the opening time" };
  }
}

// Admin: any link. Head Coach: only their own team's links, on a tournament
// their team can see.
function canManageLink(req, tournament, link) {
  if (req.adminRole === "ADMIN") return true;
  if (req.adminRole !== "HEAD_COACH") return false;
  return canSee(req, tournament) && (!link || link.team === req.adminTeam);
}

function staffView(link) {
  return {
    _id: link._id,
    token: link.token,
    team: link.team,
    label: link.label || "",
    enabled: link.enabled,
    opensAt: link.opensAt,
    closesAt: link.closesAt,
    state: link.state(),
    useCount: link.useCount || 0,
    lastUsedAt: link.lastUsedAt,
    createdAt: link.createdAt,
  };
}

const sendError = (res, err) => {
  if (err && err.status) return res.status(err.status).json({ message: err.message, code: err.code });
  return res.status(500).json({ message: err?.message || "Server error" });
};

// ---------------------------------------------------------------- staff

// GET /api/tournaments/:id/links
exports.listLinks = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManageLink(req, tournament)) return res.status(403).json({ message: "Access denied" });

    const filter = { tournament: tournament._id };
    if (req.adminRole !== "ADMIN") filter.team = req.adminTeam;
    const links = await TournamentLink.find(filter).sort({ createdAt: -1 });
    res.json({ registrationClosed: !!tournament.registrationClosed, links: links.map(staffView), serverNow: new Date() });
  } catch (err) {
    sendError(res, err);
  }
};

// POST /api/tournaments/:id/links  body: { team, label?, enabled?, opensAt?, closesAt? }
exports.createLink = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    if (!canManageLink(req, tournament)) return res.status(403).json({ message: "Access denied" });

    // A Head Coach (or Admin in coach mode) always makes links for their own team.
    const team = req.adminRole === "ADMIN" ? String(req.body.team || "").trim() : req.adminTeam;
    if (!team) return res.status(400).json({ message: "Choose which team this link is for" });
    if (!isTeamAllowed(tournament, team)) {
      return res.status(400).json({ message: `${team} isn't one of the teams in this tournament` });
    }

    const opensAt = parseDate(req.body.opensAt, "opening time") ?? null;
    const closesAt = parseDate(req.body.closesAt, "closing time") ?? null;
    checkWindow(opensAt, closesAt);

    let link;
    for (let i = 0; i < 3 && !link; i++) {
      try {
        link = await TournamentLink.create({
          token: TournamentLink.generateToken(),
          tournament: tournament._id,
          team,
          label: String(req.body.label || "").slice(0, 80),
          enabled: req.body.enabled === undefined ? true : !!req.body.enabled,
          opensAt,
          closesAt,
          createdBy: req.adminId,
        });
      } catch (e) {
        if (e?.code !== 11000) throw e; // token collision — astronomically rare, just retry
      }
    }
    res.status(201).json(staffView(link));
  } catch (err) {
    sendError(res, err);
  }
};

// PATCH /api/tournaments/:id/links/:linkId  body: any of { enabled, opensAt, closesAt, label }
exports.updateLink = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    const link = await TournamentLink.findOne({ _id: req.params.linkId, tournament: tournament._id });
    if (!link) return res.status(404).json({ message: "Link not found" });
    if (!canManageLink(req, tournament, link)) return res.status(403).json({ message: "Access denied" });

    if (req.body.enabled !== undefined) link.enabled = !!req.body.enabled;
    if (req.body.label !== undefined) link.label = String(req.body.label || "").slice(0, 80);
    const opensAt = parseDate(req.body.opensAt, "opening time");
    const closesAt = parseDate(req.body.closesAt, "closing time");
    if (opensAt !== undefined) link.opensAt = opensAt;
    if (closesAt !== undefined) link.closesAt = closesAt;
    checkWindow(link.opensAt, link.closesAt);

    await link.save();
    res.json(staffView(link));
  } catch (err) {
    sendError(res, err);
  }
};

// DELETE /api/tournaments/:id/links/:linkId — the link stops working for
// good; people already registered through it stay registered.
exports.deleteLink = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    const link = await TournamentLink.findOne({ _id: req.params.linkId, tournament: tournament._id });
    if (!link) return res.status(404).json({ message: "Link not found" });
    if (!canManageLink(req, tournament, link)) return res.status(403).json({ message: "Access denied" });

    await link.deleteOne();
    res.json({ message: "Link deleted" });
  } catch (err) {
    sendError(res, err);
  }
};

// ---------------------------------------------------------------- public

// Wrong-birthday guard: 5 wrong tries for one person on one link locks that
// person for 15 minutes, so nobody can guess someone else's birthday.
const MAX_TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;
const tries = new Map(); // `${token}:${athleteId}` → { count, until }

function lockedUntil(key) {
  const e = tries.get(key);
  if (!e) return 0;
  if (e.until && e.until > Date.now()) return e.until;
  if (e.until) tries.delete(key);
  return 0;
}
function failTry(key) {
  const e = tries.get(key) || { count: 0, until: 0 };
  e.count += 1;
  if (e.count >= MAX_TRIES) {
    e.until = Date.now() + LOCK_MS;
    e.count = 0;
  }
  tries.set(key, e);
  // Keep the map small.
  if (tries.size > 5000) {
    const now = Date.now();
    for (const [k, v] of tries) if (!v.until || v.until < now) tries.delete(k);
  }
}

// The athlete's birthday as YYYY-MM-DD, both as stored (UTC) and in
// Cambodia time — a date saved as local midnight sits on the previous day in
// UTC, so either form counts as a match.
function birthdayStrings(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return [];
  const utc = d.toISOString().slice(0, 10);
  const kh = new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  return [...new Set([utc, kh])];
}

// Loads a link + its tournament and works out whether people can register
// right now. `open` is false when the link is off/not yet open/ended, or the
// whole tournament's registration is closed.
async function loadPublic(token) {
  const link = await TournamentLink.findOne({ token: String(token || "") });
  if (!link) throw { status: 404, code: "LINK_NOT_FOUND", message: "This link doesn't exist or was deleted" };
  const tournament = await Tournament.findById(link.tournament);
  if (!tournament) throw { status: 404, code: "LINK_NOT_FOUND", message: "This tournament no longer exists" };
  let state = link.state();
  if (state === "open" && tournament.registrationClosed) state = "closed";
  return { link, tournament, state, open: state === "open" };
}

// Players on the link's team (approved members only) for the "find your
// name" list. No birthdays or private data — the same things the public
// search page already shows.
async function teamPlayers(link, tournament) {
  const athletes = await Athlete.find({
    assignments: { $elemMatch: { team: link.team, approvalStatus: { $ne: "pending" } } },
  })
    .select("fullName khmerName photoUrl assignments")
    .sort({ fullName: 1 })
    .lean();
  const registered = new Set(tournament.registrations.map((r) => String(r.athlete)));
  return athletes.map((a) => {
    const asg = (a.assignments || []).find((x) => x.team === link.team && x.approvalStatus !== "pending") || {};
    return {
      _id: a._id,
      fullName: a.fullName,
      khmerName: a.khmerName || "",
      photoUrl: a.photoUrl || null,
      jerseyNumber: asg.jerseyNumber ?? null,
      role: asg.role || "PLAYER",
      registered: registered.has(String(a._id)),
    };
  });
}

// GET /api/tournament-links/:token
exports.getPublicLink = async (req, res) => {
  try {
    const { link, tournament, state, open } = await loadPublic(req.params.token);
    res.json({
      state,
      team: link.team,
      opensAt: link.opensAt,
      closesAt: link.closesAt,
      serverNow: new Date(),
      tournament: {
        name: tournament.name,
        description: tournament.description || "",
        matchDates: tournament.matchDates || [],
        entryFee: tournament.entryFee || 0,
        entryFeeCurrency: Tournament.feeCurrency(tournament),
        rulesText: tournament.rulesText || "",
        ageLimitYear: tournament.ageLimitYear ?? null,
      },
      // The name list is only handed out while the link is actually open.
      players: open ? await teamPlayers(link, tournament) : [],
    });
  } catch (err) {
    sendError(res, err);
  }
};

// POST /api/tournament-links/:token/register  body: { athleteId, dateOfBirth: "YYYY-MM-DD" }
exports.registerViaLink = async (req, res) => {
  try {
    const { link, tournament, state, open } = await loadPublic(req.params.token);
    if (!open) {
      return res.status(403).json({ code: "LINK_CLOSED", state, message: "Registration through this link is closed right now" });
    }
    if (!isTeamAllowed(tournament, link.team)) {
      return res.status(403).json({ code: "LINK_CLOSED", message: `${link.team} is no longer part of this tournament` });
    }

    const athleteId = String(req.body.athleteId || "");
    if (!/^[a-f0-9]{24}$/i.test(athleteId)) return res.status(400).json({ message: "Pick your name first" });

    const key = `${link.token}:${athleteId}`;
    const until = lockedUntil(key);
    if (until) {
      return res.status(429).json({
        code: "TOO_MANY_TRIES",
        retryInMinutes: Math.ceil((until - Date.now()) / 60000),
        message: "Too many wrong birthdays — try again later",
      });
    }

    const athlete = await Athlete.findById(athleteId).select("dateOfBirth fullName assignments");
    const onTeam = athlete?.assignments?.some((a) => a.team === link.team && a.approvalStatus !== "pending");
    if (!athlete || !onTeam) return res.status(404).json({ message: `This person isn't on ${link.team}` });

    // Confirm it's really them: the birthday must match the one on file.
    // (Someone with no birthday on file skips this step.)
    if (athlete.dateOfBirth) {
      const given = String(req.body.dateOfBirth || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(given) || !birthdayStrings(athlete.dateOfBirth).includes(given)) {
        failTry(key);
        return res.status(400).json({ code: "WRONG_DOB", message: "The date of birth doesn't match our records" });
      }
    }
    tries.delete(key);

    if (tournament.registrations.some((r) => String(r.athlete) === athleteId)) {
      return res.status(409).json({ code: "ALREADY", message: "Already registered for this tournament" });
    }

    // Same rules as a player registering from their own login (age, over-age
    // slots, outside-district, team cap, unpaid fees).
    const row = await buildRegistration(tournament, athleteId, link.team);
    row.viaLink = link._id;
    tournament.registrations.push(row);
    const lineup = await ensureTournamentLineup(tournament, row.team);
    await tournament.save();
    await addAthleteToLineup(lineup, row.athlete);

    await TournamentLink.updateOne({ _id: link._id }, { $inc: { useCount: 1 }, $set: { lastUsedAt: new Date() } });
    notifyTeamCoaches(row.team, `🔗 ${row.fullName} registered for "${tournament.name}" (${row.team}) through the sign-up link.`);

    res.status(201).json({
      fullName: row.fullName,
      khmerName: row.khmerName || "",
      photoUrl: row.photoUrl,
      team: row.team,
      isOverage: row.isOverage,
      isOutside: row.isOutside,
      tournamentName: tournament.name,
    });
  } catch (err) {
    sendError(res, err);
  }
};
