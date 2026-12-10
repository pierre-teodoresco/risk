// The blind test as a platform brick. The view adds the sealed audio link of the current song and,
// during the reveal, the link of the next one so that browsers can load it before it starts.
import "server-only";
import type { GameModule } from "@/platform/contract";
import { applyAction, createGame, joinGame, publicGame, type Game } from "./engine";
import { seal } from "./audio";

export const blindtest: GameModule<Game> = {
  id: "blindtest", create: createGame, join: joinGame, apply: applyAction,
  view: (g, actor) => {
    const song = g.phase === "playing" ? g.queue[g.round] : undefined;
    const next = g.phase === "playing" && g.step === "reveal" ? g.queue[g.round + 1] : undefined;
    return { ...publicGame(g, actor), audio: song ? seal(song.id, g.code, g.started, g.round) : null,
      next: next ? seal(next.id, g.code, g.started, g.round + 1) : null };
  },
  preview: (g) => ({ code: g.code, phase: g.phase, players: g.players.filter((p) => !p.left).map((p) => ({ name: p.name, emblem: p.emblem })) }),
  // Wrong guesses and quiet heartbeats stay private: only found answers and steps wake the other players.
  notify: (a, b, action) => (action.type !== "heartbeat" && action.type !== "guess") || a.host !== b.host || a.phase !== b.phase ||
    a.paused !== b.paused || a.step !== b.step || a.round !== b.round || a.events.at(-1)?.id !== b.events.at(-1)?.id ||
    a.players.length !== b.players.length,
};
