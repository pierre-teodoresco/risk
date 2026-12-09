"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Crown, ExternalLink, SkipForward, Volume1, Volume2, VolumeX, Zap } from "lucide-react";
import EmblemBadge from "@/components/EmblemBadge";
import type { Action } from "@/platform/contract";
import type { Lang } from "@/lib/world";
import { soundEnabled } from "@/lib/sound";
import { playCue } from "@/games/cards/sound";
import { display } from "../match";
import { seconds, type BlindtestTexts } from "../i18n";
import type { PublicPlayer } from "../engine";
import type { BlindtestGame } from "./Blindtest";
import { Bars } from "./Screens";

const VOLUME_KEY = "blindtest.volume";
type Props = { game: BlindtestGame; tx: BlindtestTexts; lang: Lang; busy: boolean; act: (a: Action) => Promise<boolean> };

/** Server time, estimated from the last state received; re-renders ten times a second while the game runs. */
function useServerClock(serverTime: number, revision: number, running: boolean) {
  const offset = useRef(0), [, tick] = useState(0);
  useEffect(() => { offset.current = serverTime - Date.now(); }, [serverTime, revision]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(id);
  }, [running]);
  return () => Date.now() + offset.current;
}

/** Plays the round's clip in step with the server: preloaded during the countdown, seeked if this browser is late. */
function useClip(game: BlindtestGame, now: () => number, volume: number) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [blocked, setBlocked] = useState(false), [failed, setFailed] = useState(false);
  const token = game.phase === "playing" ? game.audio : null;
  const startAt = game.startAt, paused = game.paused;
  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audio.current = el;
    const fail = () => setFailed(true);
    el.addEventListener("error", fail);
    return () => { el.pause(); el.removeEventListener("error", fail); el.removeAttribute("src"); el.load(); audio.current = null; };
  }, []);
  useEffect(() => { if (audio.current) audio.current.volume = volume; }, [volume]);
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    setFailed(false);
    if (!token) { el.pause(); return; }
    const src = `/api/blindtest/audio?t=${encodeURIComponent(token)}`;
    if (!el.src.endsWith(src)) { el.pause(); el.src = src; el.load(); }
  }, [token]);
  useEffect(() => {
    const el = audio.current;
    if (!el || !token || startAt === null) return;
    if (paused) { el.pause(); return; }
    let cancelled = false;
    const begin = () => {
      if (cancelled) return;
      const late = Math.max(0, now() - startAt) / 1000;
      try { if (Math.abs(el.currentTime - late) > 0.35) el.currentTime = late; } catch {}
      el.play().then(() => setBlocked(false)).catch((e: unknown) => { if (e instanceof DOMException && e.name === "NotAllowedError") setBlocked(true); });
    };
    const wait = startAt - now();
    // A restarted song (after a pause) goes back to its beginning.
    if (wait > 0) { el.pause(); try { el.currentTime = 0; } catch {} }
    const id = setTimeout(begin, Math.max(0, wait));
    return () => { cancelled = true; clearTimeout(id); };
  }, [token, startAt, paused]); // eslint-disable-line react-hooks/exhaustive-deps
  const unlock = () => { const el = audio.current; if (!el || startAt === null) return; try { el.currentTime = Math.max(0, now() - startAt) / 1000; } catch {} void el.play().then(() => setBlocked(false)).catch(() => {}); };
  return { blocked, failed, unlock };
}

function Found({ ms, first, lang, tx }: { ms: number | null; first: boolean; lang: Lang; tx: BlindtestTexts }) {
  if (ms === null) return <span className="bt-found is-missing">—</span>;
  return <span className="bt-found"><Check size={13} />{seconds(ms, lang)}{first && <em title={tx.firstBonus}><Zap size={11} /></em>}</span>;
}

function Scoreboard({ game, tx, lang }: { game: BlindtestGame; tx: BlindtestTexts; lang: Lang }) {
  const players = game.players.filter((p) => !p.left).toSorted((a, b) => b.score - a.score);
  const result = game.revealed;
  return <section className="ui-panel bt-board" aria-label={tx.ranking}><h2>{tx.ranking}</h2><ol>{players.map((p, i) => {
    const r = game.step === "reveal" ? result?.players.find((x) => x.id === p.id) : null;
    const f = r ?? p.found;
    return <li key={p.id} className={(p.id === game.me ? "is-me " : "") + (p.resigned ? "is-out " : "") + (!p.online ? "is-away" : "")}>
      <span className="bt-rank">{i + 1}</span><EmblemBadge emblem={p.emblem} size={30} />
      <div><b>{p.name}{p.id === game.me && <small> · {tx.you}</small>}</b>
        <span className="bt-parts"><span className={f.artist !== null ? "is-on" : ""}>{game.label?.[lang] ?? tx.artist}</span>{!game.single && <span className={f.title !== null ? "is-on" : ""}>{tx.title}</span>}
          {f.points > 0 && <em>+{f.points}</em>}</span></div>
      <strong>{p.score}</strong></li>;
  })}</ol></section>;
}

function Feed({ game, tx, lang }: { game: BlindtestGame; tx: BlindtestTexts; lang: Lang }) {
  const items = game.events.filter((e) => ["artist", "title", "joined", "resigned", "left"].includes(e.key)).slice(-6).reverse();
  if (!items.length) return null;
  const verb: Record<string, string> = { artist: tx.feedArtist, title: tx.feedTitle, joined: tx.feedJoined, resigned: tx.feedResigned, left: tx.feedLeft };
  return <ul className="bt-feed" aria-live="polite">{items.map((e) =>
    <li key={e.id}><b>{e.args[0]}</b> {e.key === "artist" && game.label ? `${tx.feedLabel} ${game.label[lang]}` : verb[e.key]}{e.args[1] && (e.key === "artist" || e.key === "title") && <span> · {seconds(Number(e.args[1]), lang)}</span>}</li>)}</ul>;
}

function Reveal({ game, tx, lang, now }: { game: BlindtestGame; tx: BlindtestTexts; lang: Lang; now: number }) {
  const r = game.revealed;
  if (!r) return null;
  const mine = r.players.find((p) => p.id === game.me);
  const left = game.deadline ? Math.max(0, Math.ceil((game.deadline - now) / 1000)) : 0;
  const last = game.round + 1 >= game.rounds;
  return <section className="bt-reveal" aria-live="assertive">
    <img src={r.track.cover} alt="" width={160} height={160} />
    <div><span className="bt-eyebrow">{tx.answer}</span>
      {r.single ? <><h2>{display(r.track.artist)}</h2><p>{display(r.track.title)}{r.label && <small> · {r.label[lang]}</small>}</p></>
        : <><h2>{display(r.track.title)}</h2><p>{display(r.track.artist)}{r.label && <small> · {r.label[lang]}</small>}</p></>}
      {mine && <div className="bt-mine"><span><b>{r.label?.[lang] ?? tx.artist}</b><Found ms={mine.artist} first={mine.first.includes("artist")} lang={lang} tx={tx} /></span>
        {!r.single && <span><b>{tx.title}</b><Found ms={mine.title} first={mine.first.includes("title")} lang={lang} tx={tx} /></span>}
        {mine.points > 0 && <strong>+{mine.points} {tx.points}</strong>}</div>}
      {!game.paused && <p className="bt-muted">{last ? tx.lastSong : tx.nextIn} {left} {tx.seconds}</p>}</div>
  </section>;
}

function Final({ game, tx, lang, busy, act }: Props) {
  const players = game.players.filter((p) => !p.left).toSorted((a, b) => b.score - a.score);
  const winner = players[0];
  const avg = (p: PublicPlayer) => p.stats.parts ? seconds(Math.round(p.stats.time / p.stats.parts), lang) : "—";
  return <main className="bt-final">
    <section className="ui-panel bt-final-head"><span className="bt-eyebrow">{tx.over}</span>
      {winner && <h1><Crown size={30} /> {winner.name} <span>{tx.winner}</span></h1>}
      <div className="bt-summary"><table><thead><tr><th>{tx.podium}</th><th>{tx.score}</th><th>{tx.partsFound}</th><th>{tx.firsts}</th><th>{tx.avgTime}</th></tr></thead>
        <tbody>{players.map((p, i) => <tr key={p.id} className={p.id === game.me ? "is-me" : ""}><th><span className="bt-rank">{i + 1}</span><EmblemBadge emblem={p.emblem} size={26} />{p.name}</th>
          <td><b>{p.score}</b></td><td>{p.stats.parts}</td><td>{p.stats.firsts}</td><td>{avg(p)}</td></tr>)}</tbody></table></div>
      {game.host === game.me ? <button className="ui-button is-primary is-large" disabled={busy} onClick={() => void act({ type: "again" })}>{tx.again}<ArrowRight size={18} /></button> : <p className="bt-muted">{tx.waitAgain}</p>}
    </section>
    {game.history.length > 0 && <section className="ui-panel"><h2>{tx.replay}</h2><ol className="bt-history">{game.history.map((h) => {
      const mine = h.players.find((p) => p.id === game.me);
      return <li key={h.round}><img src={h.track.cover} alt="" width={56} height={56} loading="lazy" /><div><b>{display(h.single ? h.track.artist : h.track.title)}</b><span>{display(h.single ? h.track.title : h.track.artist)}</span></div>
        {mine && <span className="bt-parts"><span className={mine.artist !== null ? "is-on" : ""}>{h.label?.[lang] ?? tx.artist}</span>{!h.single && <span className={mine.title !== null ? "is-on" : ""}>{tx.title}</span>}</span>}
        <a className="ui-icon-button" href={`https://www.deezer.com/track/${h.track.id}`} target="_blank" rel="noopener noreferrer" aria-label={`${tx.listenDeezer} · ${display(h.track.title)}`} title={tx.listenDeezer}><ExternalLink size={16} /></a></li>;
    })}</ol><p className="bt-muted">{tx.previewCredit}</p></section>}
  </main>;
}

export default function Stage(props: Props) {
  const { game, tx, lang, busy, act } = props;
  const running = game.phase === "playing";
  const clock = useServerClock(game.serverTime, game.revision, running);
  const [volume, setVolume] = useState(0.8), [text, setText] = useState("");
  useEffect(() => { try { const v = Number(localStorage.getItem(VOLUME_KEY)); if (localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1) setVolume(v); } catch {} }, []);
  const clip = useClip(game, clock, volume);
  const input = useRef<HTMLInputElement>(null);
  const me = game.players.find((p) => p.id === game.me);
  const previous = useRef<BlindtestGame | null>(null);
  const now = clock();

  // Sound cues and focus: a new song puts the cursor back in the answer field.
  useEffect(() => {
    const old = previous.current; previous.current = game;
    if (!old || !me) return;
    if (old.round !== game.round || (old.step === "reveal" && game.step === "listening")) { setText(""); input.current?.focus(); }
    const cue = soundEnabled(undefined, false);
    const mine = old.players.find((p) => p.id === game.me);
    if (cue && me.lastGuess && me.lastGuess.at !== mine?.lastGuess?.at) playCue(Array.isArray(me.lastGuess.verdict) ? "win" : me.lastGuess.verdict === "miss" ? "error" : "turn");
    else if (cue && old.step === "listening" && game.step === "reveal") playCue("draw");
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  if (game.phase === "finished") return <Final {...props} />;
  const waiting = game.startAt !== null && now < game.startAt;
  const total = game.options.duration * 1000, elapsed = game.startAt === null ? 0 : Math.min(total, Math.max(0, now - game.startAt));
  const countdown = game.startAt === null ? 0 : Math.ceil((game.startAt - now) / 1000);
  const done = !!me && me.found.artist !== null && me.found.title !== null;
  const canGuess = game.step === "listening" && !waiting && !game.paused && !!me && !me.resigned && !done;
  const g = me?.lastGuess;
  const feedback = !g ? null : Array.isArray(g.verdict)
    ? { kind: "ok", text: game.label && (game.single || g.verdict[0] === "artist" && g.verdict.length === 1) ? `${tx.gotLabel} ${game.label[lang]}${lang === "fr" ? " !" : "!"}` : g.verdict.length === 2 ? tx.gotBoth : g.verdict[0] === "artist" ? tx.gotArtist : tx.gotTitle }
    : { kind: g.verdict, text: g.verdict === "close" ? tx.close_ : g.verdict === "already" ? tx.already : tx.miss };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const guess = text.trim();
    if (!guess || !canGuess || busy) return;
    if (await act({ type: "guess", text: guess })) setText("");
    input.current?.focus();
  }
  function changeVolume(v: number) { setVolume(v); try { localStorage.setItem(VOLUME_KEY, String(v)); } catch {} }
  const host = game.host === game.me;
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return <main className="bt-stage">
    <div className="bt-play">
      <div className="bt-meta"><span>{tx.song} <b>{game.round + 1}</b> {tx.of} {game.rounds}</span>
        <label className="bt-volume"><VolumeIcon size={16} aria-hidden="true" /><span className="sr-only">{tx.volume}</span>
          <input type="range" min={0} max={1} step={0.05} value={volume} aria-label={tx.volume} onChange={(e) => changeVolume(Number(e.target.value))} /></label>
        {host && <button className="ui-button" disabled={busy || game.paused} onClick={() => void act({ type: "skip" })}><SkipForward size={16} />{game.step === "reveal" ? tx.next : tx.skip}</button>}</div>
      {game.step === "reveal" ? <Reveal game={game} tx={tx} lang={lang} now={now} />
        : <section className="bt-disc" aria-live="polite">
          {waiting ? <><span className="bt-countdown" key={countdown}>{countdown}</span><p>{tx.getReady}</p></>
            : <><Bars count={9} live={!game.paused} /><p>{tx.listen}</p></>}
          <div className="bt-progress" role="progressbar" aria-valuemin={0} aria-valuemax={game.options.duration} aria-valuenow={Math.round(elapsed / 1000)}><i style={{ width: `${(elapsed / total) * 100}%` }} /></div>
          <span className="bt-timer">{Math.max(0, Math.ceil((total - elapsed) / 1000))} {tx.seconds}</span>
        </section>}
      {clip.blocked && <div className="bt-alert"><span>{tx.audioBlocked}</span><button className="ui-button is-primary" onClick={clip.unlock}>{tx.audioUnlock}</button></div>}
      {clip.failed && game.step === "listening" && <div className="bt-alert is-error">{tx.audioError}</div>}
      {me?.resigned ? <p className="bt-muted bt-center">{tx.spectating}</p>
        : game.step === "listening" && <form className="bt-guess" onSubmit={(e) => void submit(e)}>
          <label htmlFor="bt-guess">{game.single && game.label ? game.label[lang] : tx.guessLabel}</label>
          <div><input id="bt-guess" ref={input} value={text} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} maxLength={120}
            placeholder={done ? tx.allFound : tx.guessPlaceholder} disabled={done} onChange={(e) => setText(e.target.value)} autoFocus />
            <button className="ui-button is-primary" disabled={!canGuess || busy || !text.trim()}>{tx.send}</button></div>
          <div className="bt-status">
            {me && <span className={"bt-chip" + (me.found.artist !== null ? " is-on" : "")}>{game.label?.[lang] ?? tx.artist}{me.found.artist !== null && <> · {seconds(me.found.artist, lang)}</>}</span>}
            {me && !game.single && <span className={"bt-chip" + (me.found.title !== null ? " is-on" : "")}>{tx.title}{me.found.title !== null && <> · {seconds(me.found.title, lang)}</>}</span>}
            {feedback && <span className={"bt-feedback is-" + feedback.kind} key={g!.at} role="status">{feedback.text}</span>}
          </div>
        </form>}
    </div>
    <aside><Scoreboard game={game} tx={tx} lang={lang} /><Feed game={game} tx={tx} lang={lang} /></aside>
  </main>;
}
