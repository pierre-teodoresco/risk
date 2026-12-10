import test from "node:test";
import assert from "node:assert/strict";
import {
  applyAction, createGame, joinGame, publicGame, pickSongs, pointsFor, PLAYLISTS, MIX,
  COUNTDOWN_MS, REVEAL_MS, MAX_POINTS, MIN_POINTS, FIRST_BONUS, type Game,
} from "../games/blindtest/engine";
import { judge, judgeSong, normalize, mask } from "../games/blindtest/match";
import { HINT_STEPS } from "../games/blindtest/rules";

const at = 1_000_000;
function rng(seed = 7) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function room(count = 2) {
  let g = createGame("ABC234", { name: "QA Alice", emblem: 0 }, "hash-0", at);
  for (let n = 1; n < count; n++) g = joinGame(g, { name: `QA Player ${n}`, emblem: 0 }, `hash-${n}`, at + n);
  return g;
}
function start(count = 2, options: Record<string, unknown> = {}) {
  let g = room(count);
  if (Object.keys(options).length) g = applyAction(g, g.host, { type: "options", ...options }, rng(), at + 5);
  return applyAction(g, g.host, { type: "start" }, rng(), at + 10);
}
const act = (g: Game, actor: string, type: string, now: number, extra: Record<string, unknown> = {}) =>
  applyAction(g, actor, { type, ...extra }, rng(), now);
const song = (g: Game) => g.queue[g.round];
const first = (answer: string) => answer.split("/")[0];

test("answers forgive case, accents, articles, brackets and small typos", () => {
  assert.equal(judge("daft punk", "Daft Punk"), "exact");
  assert.equal(judge("Daft Pnk", "Daft Punk"), "exact");
  assert.equal(judge("weeknd", "The Weeknd"), "exact");
  assert.equal(judge("les lacs du conemara", "Les lacs du Connemara"), "exact");
  assert.equal(judge("celine dion", "Céline Dion"), "exact");
  assert.equal(judge("time of my life", "(I've Had) The Time of My Life"), "exact");
  assert.equal(judge("i've had the time of my life", "(I've Had) The Time of My Life"), "exact");
  assert.equal(judge("dont stop me now", "Don't Stop Me Now"), "exact");
  assert.equal(judge("frozen", "La Reine des neiges/Frozen"), "exact");
  assert.equal(judge("gims", "Gims/Maître Gims"), "exact");
  // Both parts in one line, with or without a separator.
  assert.equal(judge("daft punk - one more time", "One More Time"), "exact");
  assert.equal(judge("daft punk - one more time", "Daft Punk"), "exact");
  assert.equal(judge("one more time par daft punk", "Daft Punk"), "exact");
  assert.deepEqual(judgeSong("daft punk one more time", "Daft Punk", "One More Time"), { artist: "exact", title: "exact" });
  assert.deepEqual(judgeSong("one more tme daft pank", "Daft Punk", "One More Time"), { artist: "exact", title: "exact" });
  // A longer, different answer is not the short one.
  assert.equal(judge("crazy in love", "Crazy"), "miss");
  assert.equal(judge("christine and the queens", "Queen"), "miss");
  assert.notEqual(judge("one", "La zone"), "exact");
  assert.equal(judge("zone", "La zone"), "exact");
  assert.equal(judge("lady gaga", "Gala"), "miss");
  assert.equal(judge("billie jea", "Billie Jean"), "exact");
  assert.equal(judge("bili jeaan", "Billie Jean"), "close");
  // Short names need the exact spelling; far guesses miss.
  assert.equal(judge("jil", "Jul"), "miss");
  assert.equal(judge("madonna", "Michael Jackson"), "miss");
  assert.equal(judge("billie jeen", "Billie Jean"), "exact");
  assert.equal(judge("bilie jan", "Billie Jean"), "exact");
  assert.equal(judge("rolling stones", "Rolling in the Deep"), "miss");
  assert.equal(judge("toi + moi", "Toi + Moi"), "exact");
  assert.equal(judge("...baby one more time", "...Baby One More Time"), "exact");
  assert.equal(normalize("Michael Jackson feat. Someone"), "michael jackson");
  // A piece of a longer answer is "partial": whole words, two of them or one long one.
  assert.equal(judge("wake me up", "Wake Me Up Before You Go-Go"), "partial");
  assert.equal(judge("bohemian", "Bohemian Rhapsody"), "partial");
  assert.equal(judge("michael", "Michael Jackson"), "partial");
  assert.equal(judge("love", "Love Story"), "miss");
  assert.equal(judge("the", "The Time of My Life"), "miss");
  assert.equal(judge("crazy in love", "Crazy"), "miss");
});

test("hint masks keep the shape, then the first letters, then more, always the same", () => {
  assert.equal(mask("Wake Me Up", 1, 5), "____ __ __");
  assert.equal(mask("Wake Me Up", 2, 5), "W___ M_ U_");
  assert.equal(mask("Go-Go!", 2, 5), "G_-G_!");
  const third = mask("Wake Me Up Before You Go-Go", 3, 42);
  assert.equal(third, mask("Wake Me Up Before You Go-Go", 3, 42));
  assert.ok(third.split("").filter((c) => c !== "_").length > mask("Wake Me Up Before You Go-Go", 2, 42).split("").filter((c) => c !== "_").length);
  assert.equal(mask("Gims/Maître Gims", 2, 1), "G___");
});

test("a near guess says which part is near; the other part is still to find", () => {
  let g = start(1);
  const [a] = g.players.map((p) => p.id);
  const track = song(g), t0 = g.startAt!;
  g = act(g, a, "guess", t0 + 1000, { text: first(track.title) });
  assert.deepEqual(g.players[0].lastGuess?.verdict, ["title"]);
  assert.equal(g.step, "listening");
  g = act(g, a, "guess", t0 + 2000, { text: first(track.artist) });
  assert.deepEqual(g.players[0].lastGuess?.verdict, ["artist"]);
  assert.equal(g.step, "reveal");
  // On a known song: "wake me up" is near the title.
  g = start(1);
  g.queue[0] = { id: 1, artist: "Wham!", title: "Wake Me Up Before You Go-Go", cover: "https://x" };
  g = act(g, g.players[0].id, "guess", g.startAt! + 500, { text: "wake me up" });
  assert.equal(g.players[0].lastGuess?.verdict, "partial");
  assert.equal(g.players[0].lastGuess?.near, "title");
  g = act(g, g.players[0].id, "guess", g.startAt! + 1500, { text: "wham - wake me" });
  assert.deepEqual(g.players[0].lastGuess?.verdict, ["artist"]);
  assert.equal(g.players[0].lastGuess?.near, "title");
});

test("hints show letters as time passes, only when the host turns them on", () => {
  assert.equal(room(1).options.hints, false);
  let g = start(2, { hints: true });
  const [a, b] = g.players.map((p) => p.id);
  g.queue[0] = { id: 1, artist: "Wham!", title: "Wake Me Up Before You Go-Go", cover: "https://x" };
  const t0 = g.startAt!, span = g.options.duration * 1000;
  assert.deepEqual(publicGame(g, a, t0 + 100).clues, { artist: null, title: null, next: t0 + HINT_STEPS[0] * span });
  assert.equal(publicGame(g, a, t0 + HINT_STEPS[0] * span).clues.title, "____ __ __ ______ ___ __-__");
  assert.equal(publicGame(g, a, t0 + HINT_STEPS[1] * span).clues.artist, "W___!");
  assert.equal(publicGame(g, a, t0 + HINT_STEPS[2] * span).clues.next, null);
  // A found part shows in full to its finder only.
  g = act(g, a, "guess", t0 + 1000, { text: "wham" });
  assert.equal(publicGame(g, a, t0 + 1100).clues.artist, "Wham!");
  assert.equal(publicGame(g, b, t0 + 1100).clues.artist, null);
  // Off: no letters, ever.
  let off = start(1, { hints: false });
  assert.equal(off.options.hints, false);
  assert.deepEqual(publicGame(off, off.players[0].id, off.deadline! - 1).clues, { artist: null, title: null, next: null });
  off = act(off, off.players[0].id, "heartbeat", off.deadline! + 1);
  assert.equal(publicGame(off, off.players[0].id).clues.artist, null);
});

test("the library is complete and every playlist can fill the longest game", () => {
  assert.ok(PLAYLISTS.length >= 8);
  for (const p of PLAYLISTS) {
    assert.ok(p.tracks.length >= 20, p.id);
    for (const t of p.tracks) assert.ok(t.id > 0 && t.artist && t.title && t.cover.startsWith("https://"), `${p.id} ${t.title}`);
  }
  const mix = pickSongs({ playlist: MIX, rounds: 20, duration: 30 }, rng());
  assert.equal(mix.length, 20);
  assert.equal(new Set(mix.map((t) => t.id)).size, 20);
});

test("a round: countdown, guesses, speed points, first bonus and reveal", () => {
  let g = start(2, { rounds: 10, duration: 30 });
  const [a, b] = g.players.map((p) => p.id);
  assert.equal(g.phase, "playing");
  assert.equal(g.queue.length, 10);
  assert.equal(g.startAt, at + 10 + COUNTDOWN_MS);
  assert.throws(() => act(g, a, "guess", at + 100, { text: "x" }), /tooEarly/);
  const t0 = g.startAt!;
  g = act(g, a, "guess", t0 + 1000, { text: "certainly not this" });
  assert.equal(g.players[0].lastGuess?.verdict, "miss");
  g = act(g, a, "guess", t0 + 3000, { text: first(song(g).artist) });
  const alice = g.players[0];
  assert.equal(alice.found.artist, 3000);
  assert.equal(alice.found.points, pointsFor(3000, 30) + FIRST_BONUS);
  // Bob finds the artist later, without the bonus, then the title with the bonus.
  g = act(g, b, "guess", t0 + 15000, { text: `${first(song(g).artist)} ${first(song(g).title)}` });
  const bob = g.players[1];
  assert.equal(bob.found.artist, 15000);
  assert.equal(bob.found.title, 15000);
  assert.deepEqual(bob.found.first, ["title"]);
  assert.equal(bob.score, pointsFor(15000, 30) * 2 + FIRST_BONUS);
  assert.equal(g.step, "listening");
  // A part found twice does not count twice.
  const score = g.players[0].score;
  g = act(g, a, "guess", t0 + 16000, { text: first(song(g).artist) });
  assert.equal(g.players[0].score, score);
  assert.equal(g.players[0].lastGuess?.verdict, "already");
  // Everyone done: early reveal.
  g = act(g, a, "guess", t0 + 20000, { text: first(song(g).title) });
  assert.equal(g.step, "reveal");
  assert.equal(g.history.length, 1);
  assert.equal(g.deadline, t0 + 20000 + REVEAL_MS);
  // The reveal ends into the next song.
  g = act(g, a, "heartbeat", g.deadline! + 1);
  assert.equal(g.round, 1);
  assert.equal(g.step, "listening");
  assert.equal(g.players[0].found.artist, null);
});

test("a theme-song playlist asks one answer: the show counts for both parts", () => {
  const single = PLAYLISTS.find((p) => p.single)!;
  assert.ok(single && single.artistLabel);
  let g = start(1, { playlist: single.id, rounds: 10, duration: 30 });
  const a = g.host;
  assert.equal(publicGame(g, a).single, true);
  g = act(g, a, "guess", g.startAt! + 2000, { text: first(song(g).artist) });
  assert.equal(g.players[0].found.artist, 2000);
  assert.equal(g.players[0].found.title, 2000);
  assert.equal(g.step, "reveal");
  assert.equal(g.history[0].single, true);
  assert.equal(g.events.filter((e) => e.key === "artist" || e.key === "title").length, 1);
});

test("points shrink with time, from the maximum to the floor", () => {
  assert.equal(pointsFor(0, 30), MAX_POINTS);
  assert.equal(pointsFor(30000, 30), MIN_POINTS);
  assert.equal(pointsFor(99999, 30), MIN_POINTS);
  assert.ok(pointsFor(10000, 30) > pointsFor(20000, 30));
});

test("the song stays secret until the reveal and guesses stay private", () => {
  let g = start(2);
  const [a, b] = g.players.map((p) => p.id);
  const view = JSON.stringify(publicGame(g, a, g.startAt! + 100));
  const track = song(g);
  assert.ok(!view.includes(String(track.id)));
  assert.ok(!view.includes(first(track.title)));
  assert.ok(!view.includes(track.cover));
  assert.ok(!view.includes("hash-0"));
  g = act(g, a, "guess", g.startAt! + 500, { text: "my secret guess" });
  assert.ok(!JSON.stringify(publicGame(g, b)).includes("my secret guess"));
  assert.equal(publicGame(g, a).players[0].lastGuess?.text, "my secret guess");
  g = act(g, a, "heartbeat", g.deadline! + 1);
  assert.equal(g.step, "reveal");
  assert.equal(publicGame(g, b).revealed?.track.title, track.title);
});

test("the game ends after the last song, and the rematch returns to the lobby", () => {
  let g = start(1, { rounds: 10, duration: 15 });
  const a = g.host;
  for (let n = 0; n < 10; n++) {
    g = act(g, a, "heartbeat", g.deadline! + 1);
    assert.equal(g.step, "reveal");
    g = act(g, a, "heartbeat", g.deadline! + 1);
  }
  assert.equal(g.phase, "finished");
  assert.equal(g.history.length, 10);
  assert.equal(publicGame(g, a).history.length, 10);
  g = act(g, a, "again", g.updated + 1);
  assert.equal(g.phase, "lobby");
  assert.equal(g.players[0].score, 0);
});

test("late arrivals join a game in progress; resigning keeps the seat", () => {
  let g = start(2);
  g = joinGame(g, { name: "QA Late", emblem: 0 }, "hash-late", g.updated + 1);
  assert.equal(g.players.length, 3);
  assert.equal(new Set(g.players.map((p) => p.emblem)).size, 3);
  const late = g.players[2].id;
  g = act(g, late, "guess", g.startAt! + 100, { text: first(song(g).artist) });
  assert.ok(g.players[2].score > 0);
  g = act(g, g.players[1].id, "resign", g.updated + 1);
  assert.equal(g.players[1].resigned, true);
  assert.equal(g.players[1].left, false);
  assert.throws(() => act(g, g.players[1].id, "guess", g.updated + 1, { text: "x" }), /eliminated/);
});

test("host controls: skip, pause restarts the song, finish, and options in the lobby", () => {
  let g = room(2);
  const [a, b] = g.players.map((p) => p.id);
  assert.throws(() => act(g, b, "options", at + 3, { rounds: 10 }), /hostOnly/);
  assert.throws(() => act(g, a, "options", at + 3, { playlist: "nope" }), /invalidAction/);
  assert.throws(() => act(g, a, "options", at + 3, { hints: "yes" }), /invalidAction/);
  g = act(g, a, "options", at + 3, { playlist: PLAYLISTS[0].id, rounds: 20, duration: 20, hints: false });
  assert.deepEqual(g.options, { playlist: PLAYLISTS[0].id, rounds: 20, duration: 20, hints: false });
  g = act(g, a, "start", at + 4);
  assert.ok(g.queue.every((t) => PLAYLISTS[0].tracks.some((x) => x.id === t.id)));
  g = act(g, a, "skip", g.startAt! + 2000);
  assert.equal(g.step, "reveal");
  g = act(g, a, "skip", g.updated + 1);
  assert.equal(g.round, 1);
  g = act(g, a, "pause", g.startAt! + 5000);
  assert.equal(g.paused, true);
  assert.throws(() => act(g, b, "guess", g.updated + 1, { text: "x" }), /paused/);
  const back = g.updated + 60_000;
  g = act(g, a, "pause", back);
  assert.equal(g.startAt, back + COUNTDOWN_MS);
  g = act(g, a, "finish", g.updated + 1);
  assert.equal(g.phase, "finished");
});
