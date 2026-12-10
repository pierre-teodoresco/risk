// Blind test: everyone hears the same 30-second preview and types the artist and the title.
// Pure transitions: the server injects clock and randomness. Previews are fetched at play time
// (Deezer preview links expire), so the state only holds Deezer track ids.
import type { Action } from "../../platform/contract";
import { fail } from "../../platform/errors";
import { shuffle } from "../../platform/cards";
import library from "./library.json";
import { judgeSong, display, mask, type Verdict } from "./match";

import { MIN_PLAYERS, MAX_PLAYERS, ROUND_COUNTS, DURATIONS, COUNTDOWN_MS, REVEAL_MS, MIX, MAX_POINTS, MIN_POINTS, FIRST_BONUS, OFFLINE_MS, HINT_STEPS } from "./rules";
export * from "./rules";
const GUESS_GAP_MS = 250;
const MAX_GUESS = 120;

export type Track = { id: number; artist: string; title: string; cover: string };
/**
 * `artistLabel` renames the first answer (a film, a cartoon). A `single` playlist asks one answer only
 * (the show of a theme song): finding it counts for both parts.
 */
export type Playlist = { id: string; name: { fr: string; en: string }; artistLabel?: { fr: string; en: string }; single?: boolean; tracks: Track[] };
type Extra = { label?: { fr: string; en: string }; single?: boolean };
export const PLAYLISTS = (library as { playlists: Playlist[] }).playlists;
export const playlistInfo = () => [
  { id: MIX, name: { fr: "Le grand mix", en: "The big mix" }, count: new Set(PLAYLISTS.flatMap((p) => p.tracks.map((t) => t.id))).size },
  ...PLAYLISTS.map((p) => ({ id: p.id, name: p.name, count: p.tracks.length })),
];

/** `hints`: letters of the answers show little by little. Rooms saved without the key play without. */
export type Options = { playlist: string; rounds: number; duration: number; hints?: boolean };
export type Part = "artist" | "title";
/** What a player found this round: milliseconds after the start, and the points earned. */
export type Found = { artist: number | null; title: number | null; points: number; first: Part[] };
export type Player = {
  id: string; name: string; emblem: number; tokenHash: string; joined: number; lastSeen: number;
  score: number; found: Found;
  /** The last try: what it found, or how near it was; `near` names a part still to find that the guess came close to. */
  lastGuess: { text: string; verdict: Part[] | "already" | "close" | "partial" | "miss"; near: Part | null; at: number } | null;
  /** Totals for the end screen. */
  stats: { parts: number; time: number; firsts: number };
  resigned: boolean; left: boolean;
};
export type RoundResult = { round: number; track: Track; label?: { fr: string; en: string }; single?: boolean; players: { id: string; artist: number | null; title: number | null; points: number; first: Part[] }[] };
export type Game = {
  game: "blindtest"; code: string; channel: string; revision: number; created: number; updated: number;
  host: string; players: Player[]; phase: "lobby" | "playing" | "finished"; step: "listening" | "reveal";
  options: Options;
  /** Songs of this game, in play order. Only the current one leaves the server, and only its id until the reveal. */
  queue: (Track & Extra)[];
  /** When the game was started: keeps audio tokens of a rematch distinct. */
  started: number;
  round: number; startAt: number | null; deadline: number | null;
  paused: boolean; pauseReason: "host" | "offline" | null; pausedRemaining: number | null; pausedStart: number | null;
  history: RoundResult[];
  events: { id: string; key: string; args: string[]; at: number }[];
  requests?: Record<string, string[]>;
};

const uid = () => crypto.randomUUID();
const validName = (v: unknown) => typeof v === "string" && v.trim().length >= 2 && v.trim().length <= 20 ? v.trim() : fail("invalidName");
const integer = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max ? v : fail("invalidAmount");
const player = (g: Game, id: string) => g.players.find((p) => p.id === id) ?? fail("notMember");
const playing = (g: Game) => g.players.filter((p) => !p.left && !p.resigned);
const emptyFound = (): Found => ({ artist: null, title: null, points: 0, first: [] });
function log(g: Game, key: string, ...args: string[]) { g.events = [...g.events, { id: uid(), key, args, at: g.updated }].slice(-60); }

function newPlayer(input: Record<string, unknown>, hash: string, now: number): Player {
  return { id: uid(), name: validName(input.name), emblem: integer(input.emblem ?? 0, 0, 7), tokenHash: hash, joined: now, lastSeen: now,
    score: 0, found: emptyFound(), lastGuess: null, stats: { parts: 0, time: 0, firsts: 0 }, resigned: false, left: false };
}
export function createGame(code: string, input: Record<string, unknown>, hash: string, now: number): Game {
  const p = newPlayer(input, hash, now);
  return { game: "blindtest", code, channel: uid(), revision: 0, created: now, updated: now, host: p.id, players: [p],
    phase: "lobby", step: "listening", options: { playlist: MIX, rounds: 15, duration: 30, hints: false }, queue: [], started: 0,
    round: 0, startAt: null, deadline: null, paused: false, pauseReason: null, pausedRemaining: null, pausedStart: null,
    history: [], events: [] };
}
/** A blind test welcomes late arrivals: they join the next song with no points. */
export function joinGame(input: Game, profile: Record<string, unknown>, hash: string, now: number): Game {
  const g = structuredClone(input);
  if (g.players.filter((p) => !p.left).length >= MAX_PLAYERS) fail("roomFull");
  const p = newPlayer(profile, hash, now);
  p.emblem = Array.from({ length: 8 }, (_, n) => (p.emblem + n) % 8).find((e) => !g.players.some((x) => !x.left && x.emblem === e)) ?? fail("roomFull");
  g.players.push(p); g.updated = now;
  if (g.phase !== "lobby") log(g, "joined", p.name);
  return g;
}

/** Songs for a game: no song twice, even when the mix holds it in several playlists. */
export function pickSongs(options: Options, random: () => number) {
  const pool = new Map<number, Game["queue"][number]>();
  for (const p of PLAYLISTS) {
    if (options.playlist !== MIX && p.id !== options.playlist) continue;
    for (const t of p.tracks)
      if (!pool.has(t.id)) pool.set(t.id, { ...t, ...(p.artistLabel ? { label: p.artistLabel } : {}), ...(p.single ? { single: true } : {}) });
  }
  // Two versions of one song (a film and a party playlist) count as one.
  const seen = new Set<string>();
  const songs = shuffle([...pool.values()], random).filter((t) => {
    const key = display(t.title).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
  return songs.slice(0, options.rounds);
}

function startRound(g: Game, now: number) {
  for (const p of g.players) { p.found = emptyFound(); p.lastGuess = null; }
  g.step = "listening"; g.startAt = now + COUNTDOWN_MS; g.deadline = g.startAt + g.options.duration * 1000;
}
function reveal(g: Game, now: number) {
  const track = g.queue[g.round];
  g.history.push({ round: g.round, track: { id: track.id, artist: track.artist, title: track.title, cover: track.cover }, ...(track.label ? { label: track.label } : {}), ...(track.single ? { single: true } : {}),
    players: g.players.filter((p) => !p.left).map((p) => ({ id: p.id, artist: p.found.artist, title: p.found.title, points: p.found.points, first: p.found.first })) });
  g.step = "reveal"; g.deadline = now + REVEAL_MS;
  log(g, "reveal", display(track.artist), display(track.title));
}
function finish(g: Game) {
  g.phase = "finished"; g.deadline = null; g.startAt = null;
  g.paused = false; g.pauseReason = null; g.pausedRemaining = null; g.pausedStart = null;
  log(g, "finished");
}
function next(g: Game, now: number) {
  if (g.round + 1 >= g.queue.length || !playing(g).length) { finish(g); return; }
  g.round++; startRound(g, now);
}
const everyoneDone = (g: Game) => playing(g).every((p) => p.found.artist !== null && p.found.title !== null);

/** Points for a part found `elapsed` ms into a song of `duration` seconds. */
export const pointsFor = (elapsed: number, duration: number) =>
  Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * Math.min(1, Math.max(0, elapsed) / (duration * 1000)));

function pause(g: Game, reason: "host" | "offline", at: number) {
  g.paused = true; g.pauseReason = reason;
  g.pausedRemaining = g.deadline === null ? null : Math.max(0, g.deadline - at);
  g.pausedStart = g.startAt === null ? null : g.startAt - at;
  g.deadline = null;
}
/** A song paused mid-way starts over after a short countdown, with its full time: nobody heard more than the others. */
function resume(g: Game, now: number) {
  if (g.step === "listening") startRound(g, now);
  else g.deadline = g.pausedRemaining === null ? null : now + g.pausedRemaining;
  g.paused = false; g.pauseReason = null; g.pausedRemaining = null; g.pausedStart = null;
}
export function maintenance(g: Game, now: number) {
  const online = g.players.filter((p) => !p.left && now - p.lastSeen < OFFLINE_MS).sort((a, b) => a.joined - b.joined);
  if (!online.some((p) => p.id === g.host) && online.length) g.host = online[0].id;
  if (g.phase !== "playing" || g.paused) return;
  if (!online.length) { pause(g, "offline", Math.min(now, Math.max(...g.players.filter((p) => !p.left).map((p) => p.lastSeen)))); return; }
  if (g.deadline === null || now < g.deadline) return;
  if (g.step === "listening") reveal(g, g.deadline);
  // A long absence of every client can leave several deadlines behind: catch up from the last one.
  if (g.step === "reveal" && now >= g.deadline!) next(g, now);
}

function guess(g: Game, p: Player, text: unknown, now: number) {
  if (g.step !== "listening" || g.startAt === null) fail("invalidPhase");
  if (now < g.startAt) fail("tooEarly");
  if (typeof text !== "string" || !text.trim() || text.length > MAX_GUESS) fail("invalidGuess");
  if (p.lastGuess && now - p.lastGuess.at < GUESS_GAP_MS) fail("slowDown");
  const track = g.queue[g.round];
  const elapsed = Math.min(now - g.startAt, g.options.duration * 1000);
  const verdicts = judgeSong(text, track.artist, track.single ? track.artist : track.title);
  const gained: Part[] = [];
  for (const part of ["artist", "title"] as const) {
    if (p.found[part] !== null || verdicts[part] !== "exact") continue;
    const first = g.players.length > 1 && !g.players.some((x) => x.found[part] !== null);
    const points = pointsFor(elapsed, g.options.duration) + (first ? FIRST_BONUS : 0);
    p.found[part] = elapsed; p.found.points += points; p.score += points;
    p.stats.parts++; p.stats.time += elapsed;
    if (first) { p.found.first.push(part); p.stats.firsts++; }
    gained.push(part);
    if (!(track.single && part === "title")) log(g, part, p.name, String(elapsed));
  }
  const parts: Part[] = track.single ? ["artist"] : ["artist", "title"];
  const nearly = (kind: Verdict) => parts.find((part) => p.found[part] === null && verdicts[part] === kind) ?? null;
  const near = nearly("close") ?? nearly("partial");
  const already = parts.some((part) => p.found[part] !== null && !gained.includes(part) && verdicts[part] === "exact");
  p.lastGuess = { text: text.trim(), near, at: now,
    verdict: gained.length ? gained : already ? "already" : near ? verdicts[near] as "close" | "partial" : "miss" };
  if (gained.length && everyoneDone(g)) reveal(g, now);
}

export function applyAction(input: Game, actor: string, action: Action, random: () => number = Math.random, now = Date.now()): Game {
  const g = structuredClone(input), p = player(g, actor); g.updated = now;
  if (p.left) fail("notMember");
  maintenance(g, now); p.lastSeen = now;
  if (g.paused && g.pauseReason === "offline") resume(g, now);
  if (action.type === "heartbeat") { maintenance(g, now); return g; }
  const hostOnly = () => { if (g.host !== actor) fail("hostOnly"); };
  if (action.type === "options") {
    hostOnly(); if (g.phase !== "lobby") fail("alreadyStarted");
    if (action.playlist !== undefined) g.options.playlist = [MIX, ...PLAYLISTS.map((x) => x.id)].find((id) => id === action.playlist) ?? fail("invalidAction");
    if (action.rounds !== undefined) g.options.rounds = ROUND_COUNTS.find((n) => n === action.rounds) ?? fail("invalidAmount");
    if (action.duration !== undefined) g.options.duration = DURATIONS.find((n) => n === action.duration) ?? fail("invalidAmount");
    if (action.hints !== undefined) { if (typeof action.hints !== "boolean") fail("invalidAction"); g.options.hints = action.hints; }
    return g;
  }
  if (action.type === "profile") {
    if (action.name !== undefined) { if (g.phase !== "lobby") fail("alreadyStarted"); p.name = validName(action.name); }
    if (action.emblem !== undefined) { const emblem = integer(action.emblem, 0, 7); if (g.players.some((x) => x.id !== actor && !x.left && x.emblem === emblem)) fail("emblemTaken"); p.emblem = emblem; }
    return g;
  }
  if (action.type === "start") {
    hostOnly(); if (g.phase !== "lobby") fail("invalidPhase");
    g.players = g.players.filter((x) => !x.left);
    if (g.players.length < MIN_PLAYERS || g.players.length > MAX_PLAYERS) fail("playerCount");
    for (const x of g.players) { x.score = 0; x.resigned = false; x.stats = { parts: 0, time: 0, firsts: 0 }; }
    g.queue = pickSongs(g.options, random);
    if (!g.queue.length) fail("invalidAction");
    g.started = now; g.round = 0; g.history = []; g.events = []; g.phase = "playing";
    g.paused = false; g.pauseReason = null; g.pausedRemaining = null; g.pausedStart = null;
    startRound(g, now); log(g, "started"); return g;
  }
  if (action.type === "again") {
    hostOnly(); if (g.phase !== "finished") fail("invalidPhase");
    g.players = g.players.filter((x) => !x.left);
    for (const x of g.players) { x.score = 0; x.resigned = false; x.found = emptyFound(); x.lastGuess = null; x.stats = { parts: 0, time: 0, firsts: 0 }; }
    g.phase = "lobby"; g.queue = []; g.history = []; g.round = 0; g.startAt = null; g.deadline = null; return g;
  }
  if (action.type === "pause") {
    hostOnly(); if (g.phase !== "playing") fail("invalidPhase");
    if (g.paused) resume(g, now); else pause(g, "host", now); return g;
  }
  if (action.type === "skip") {
    // The host moves on when a song does not play or nobody has a clue.
    hostOnly(); if (g.phase !== "playing" || g.paused) fail("invalidPhase");
    if (g.step === "listening") reveal(g, now); else next(g, now);
    return g;
  }
  if (action.type === "finish") { hostOnly(); if (g.phase !== "playing") fail("invalidPhase"); finish(g); return g; }
  if (action.type === "kick" || action.type === "leave" || action.type === "resign") {
    if (action.type === "kick") hostOnly();
    const target = action.type === "kick" ? player(g, String(action.player)) : p;
    if (action.type === "kick" && target.id === actor) fail("invalidAction");
    if (action.type === "resign" && (g.phase !== "playing" || target.resigned)) fail("invalidPhase");
    if (g.phase === "lobby") g.players = g.players.filter((x) => x.id !== target.id);
    else {
      target.left = action.type !== "resign"; target.resigned = true;
      log(g, action.type === "resign" ? "resigned" : "left", target.name);
      if (g.phase === "playing") {
        if (!playing(g).length) finish(g);
        else if (g.step === "listening" && !g.paused && everyoneDone(g)) reveal(g, now);
      }
    }
    if (!g.players.some((x) => x.id === g.host && !x.left)) g.host = g.players.find((x) => !x.left)?.id ?? "";
    return g;
  }
  if (g.phase !== "playing") fail("invalidPhase");
  if (g.paused) fail("paused");
  if (p.resigned) fail("eliminated");
  if (action.type === "guess") { guess(g, p, action.text, now); return g; }
  fail("invalidAction");
}

/** How many hint steps have passed in the current song. */
export function hintLevel(g: Game, now: number) {
  if (!g.options.hints || g.phase !== "playing" || g.step !== "listening" || g.paused || g.startAt === null) return 0;
  const elapsed = (now - g.startAt) / (g.options.duration * 1000);
  return HINT_STEPS.filter((s) => elapsed >= s).length;
}
/**
 * The answer slots of `p` for the current song: the full answer once found, else its letters as far as
 * the hints go (null before the first hint). `next` is when more letters show.
 */
function clues(g: Game, p: Player | undefined, now: number) {
  const track = g.phase === "playing" && g.step === "listening" ? g.queue[g.round] : undefined;
  if (!track || !p) return { artist: null, title: null, next: null };
  const level = hintLevel(g, now);
  const slot = (part: Part, answer: string, salt: number) =>
    p.found[part] !== null ? display(answer) : level ? mask(answer, level, track.id + salt) : null;
  const done = p.found.artist !== null && (track.single || p.found.title !== null);
  const step = HINT_STEPS[level];
  return { artist: slot("artist", track.artist, 0), title: track.single ? null : slot("title", track.title, 7919),
    next: g.options.hints && !done && !g.paused && step !== undefined && g.startAt !== null ? g.startAt + step * g.options.duration * 1000 : null };
}

/** What `actor` may see: the song stays secret until the reveal, and nobody sees another player's guesses. */
export function publicGame(g: Game, actor: string, now = Date.now()) {
  const current = g.phase === "playing" ? g.queue[g.round] : undefined;
  return { game: g.game, code: g.code, channel: g.channel, revision: g.revision, host: g.host, phase: g.phase, step: g.step,
    options: g.options, round: g.round, rounds: g.queue.length, startAt: g.startAt, deadline: g.deadline,
    paused: g.paused, pauseReason: g.pauseReason, pausedStart: g.pausedStart,
    label: current?.label ?? null, single: !!current?.single,
    revealed: g.step === "reveal" || g.phase === "finished" ? g.history.at(-1) ?? null : null,
    history: g.phase === "finished" ? g.history : [],
    events: g.events, me: actor, serverTime: now, clues: clues(g, g.players.find((p) => p.id === actor), now),
    // The lobby lists the playlists; the client never loads the library itself.
    playlists: g.phase === "lobby" ? playlistInfo() : [],
    players: g.players.map((p) => ({ id: p.id, name: p.name, emblem: p.emblem, score: p.score, resigned: p.resigned, left: p.left,
      online: g.updated - p.lastSeen < OFFLINE_MS, stats: p.stats,
      found: { artist: p.found.artist, title: p.found.title, points: p.found.points, first: p.found.first },
      lastGuess: p.id === actor ? p.lastGuess : null })),
  };
}
export type PublicGame = ReturnType<typeof publicGame>;
export type PublicPlayer = PublicGame["players"][number];
