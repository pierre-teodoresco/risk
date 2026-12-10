"use client";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { ArrowRight, Check, Crown, ExternalLink, Lightbulb, SkipForward, Volume1, Volume2, VolumeX, Zap } from "lucide-react";
import EmblemBadge from "@/components/EmblemBadge";
import type { Action } from "@/platform/contract";
import type { Lang } from "@/lib/world";
import { soundEnabled } from "@/lib/sound";
import { playCue } from "@/games/cards/sound";
import { display } from "../match";
import { seconds, type BlindtestTexts } from "../i18n";
import type { Part, PublicPlayer } from "../engine";
import type { BlindtestGame } from "./Blindtest";
import { Bars, Vinyl } from "./Screens";

const VOLUME_KEY = "blindtest.volume";
type Props = { game: BlindtestGame; tx: BlindtestTexts; lang: Lang; busy: boolean; act: (a: Action) => Promise<boolean>; refresh: () => void };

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
const clipSrc = (token: string) => `/api/blindtest/audio?t=${encodeURIComponent(token)}`;
/**
 * Plays the current clip in time with the server. During the reveal a second element loads the next clip
 * (`game.next`), and takes over when that song starts, so the short countdown does not eat its beginning.
 */
function useClip(game: BlindtestGame, now: () => number, volume: number) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const spare = useRef<HTMLAudioElement | null>(null);
  const [blocked, setBlocked] = useState(false), [failed, setFailed] = useState(false);
  const token = game.phase === "playing" ? game.audio : null;
  const next = game.phase === "playing" ? game.next ?? null : null;
  const startAt = game.startAt, paused = game.paused;
  useEffect(() => {
    const fail = (e: Event) => { if (e.target === audio.current) setFailed(true); };
    const make = () => { const el = new Audio(); el.preload = "auto"; el.addEventListener("error", fail); return el; };
    audio.current = make(); spare.current = make();
    return () => {
      for (const el of [audio.current, spare.current]) { if (!el) continue; el.pause(); el.removeEventListener("error", fail); el.removeAttribute("src"); el.load(); }
      audio.current = null; spare.current = null;
    };
  }, []);
  useEffect(() => { for (const el of [audio.current, spare.current]) if (el) el.volume = volume; }, [volume]);
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    setFailed(false);
    if (!token) { el.pause(); return; }
    const src = clipSrc(token);
    if (el.src.endsWith(src)) return;
    el.pause();
    // The next song was loaded during the reveal: swap the two elements.
    const other = spare.current;
    if (other && other.src.endsWith(src)) { audio.current = other; spare.current = el; el.removeAttribute("src"); el.load(); return; }
    el.src = src; el.load();
  }, [token]);
  useEffect(() => {
    const el = spare.current;
    if (!el || !next) return;
    const src = clipSrc(next);
    if (!el.src.endsWith(src)) { el.src = src; el.load(); }
  }, [next]);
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

/** Letter tiles of an answer: "_" is a hidden letter, spaces split words, punctuation shows as is. */
function Tiles({ text, open = false }: { text: string; open?: boolean }) {
  return <span className={"bt-tiles" + (open ? " is-open" : "")}>{text.split(" ").map((word, w) =>
    <span className="bt-word" key={w}>{[...word].map((c, i) => /[\p{L}\p{N}_]/u.test(c)
      ? <i key={i} className={c === "_" ? "is-hidden" : ""} style={{ animationDelay: `${(w * 3 + i) * 22}ms` }}>{c === "_" ? "" : c}</i>
      : <b key={i}>{c}</b>)}</span>)}</span>;
}

/** One answer to find: its hint letters, the answer once found, or a "nearly" glow after a close guess. */
function Slot({ label, clue, found, first, near, waiting, hintIn, tx, lang, answer }: {
  label: string; clue: string | null; found: number | null; first: boolean; near: "close" | "partial" | null; waiting: boolean;
  hintIn: number | null; tx: BlindtestTexts; lang: Lang; answer?: string;
}) {
  const shown = answer ?? (found !== null ? clue : null);
  return <div className={"bt-slot" + (found !== null ? " is-found" : "") + (near ? " is-near" : "") + (answer && found === null ? " is-missed" : "")}>
    <div className="bt-slot-head"><span className="bt-slot-label">{label}</span>
      {found !== null ? <span className="bt-slot-time"><Check size={14} />{seconds(found, lang)}{first && <em title={tx.firstBonus}><Zap size={11} />{tx.firstBonus}</em>}</span>
        : near ? <span className="bt-slot-near">{near === "close" ? tx.nearClose : tx.nearPartial}</span>
        : answer ? <span className="bt-slot-time is-missed">{tx.notFound}</span>
        : hintIn !== null && !waiting ? <span className="bt-slot-hint"><Lightbulb size={13} />{tx.hintIn} {hintIn} {tx.seconds}</span> : null}
    </div>
    <div className="bt-slot-body">{shown ? <span className="bt-slot-answer">{shown}</span>
      : clue ? <Tiles text={clue} />
      : <span className="bt-slot-empty">{waiting ? "· · ·" : "?"}</span>}</div>
  </div>;
}

function Scoreboard({ game, tx, lang }: { game: BlindtestGame; tx: BlindtestTexts; lang: Lang }) {
  const players = game.players.filter((p) => !p.left).toSorted((a, b) => b.score - a.score);
  const result = game.step === "reveal" ? game.revealed : null;
  return <section className="bt-board" aria-label={tx.ranking}><h2>{tx.ranking}</h2><ol>{players.map((p, i) => {
    const f = result?.players.find((x) => x.id === p.id) ?? p.found;
    return <li key={p.id} className={(p.id === game.me ? "is-me " : "") + (p.resigned ? "is-out " : "") + (!p.online ? "is-away" : "")}>
      <span className="bt-rank">{i === 0 && p.score > 0 ? <Crown size={15} /> : i + 1}</span><EmblemBadge emblem={p.emblem} size={32} />
      <div><b>{p.name}{p.id === game.me && <small> · {tx.you_}</small>}</b>
        <span className="bt-dots"><i className={f.artist !== null ? "is-on" : ""} title={game.label?.[lang] ?? tx.artist} />{!game.single && <i className={f.title !== null ? "is-on" : ""} title={tx.title} />}</span></div>
      {f.points > 0 && <em className="bt-gain" key={f.points}>+{f.points}</em>}
      <strong>{p.score}</strong></li>;
  })}</ol></section>;
}

function Feed({ game, tx, lang }: { game: BlindtestGame; tx: BlindtestTexts; lang: Lang }) {
  const items = game.events.filter((e) => ["artist", "title", "joined", "resigned", "left"].includes(e.key)).slice(-5).reverse();
  if (!items.length) return null;
  const verb: Record<string, string> = { artist: tx.feedArtist, title: tx.feedTitle, joined: tx.feedJoined, resigned: tx.feedResigned, left: tx.feedLeft };
  return <ul className="bt-feed" aria-live="polite">{items.map((e) =>
    <li key={e.id} className={"is-" + e.key}><b>{e.args[0]}</b> {e.key === "artist" && game.label ? `${tx.feedLabel} ${game.label[lang]}` : verb[e.key]}{e.args[1] && (e.key === "artist" || e.key === "title") && <span> · {seconds(Number(e.args[1]), lang)}</span>}</li>)}</ul>;
}

function RoundDots({ game, tx }: { game: BlindtestGame; tx: BlindtestTexts }) {
  return <div className="bt-rounds" aria-label={tx.roundOf(game.round + 1, game.rounds)}>
    <span><b>{game.round + 1}</b>/{game.rounds}</span>
    <span className="bt-round-dots" aria-hidden="true">{Array.from({ length: game.rounds }, (_, i) => <i key={i} className={i < game.round ? "is-done" : i === game.round ? "is-now" : ""} />)}</span>
  </div>;
}

function Final({ game, tx, lang, busy, act }: Props) {
  const players = game.players.filter((p) => !p.left).toSorted((a, b) => b.score - a.score);
  const avg = (p: PublicPlayer) => p.stats.parts ? seconds(Math.round(p.stats.time / p.stats.parts), lang) : "—";
  const podium = [players[1], players[0], players[2]];
  return <main className="bt-final">
    <section className="ui-panel bt-final-head"><span className="bt-eyebrow">{tx.over}</span>
      {players[0] && <h1><Crown size={30} /> {players[0].name} <span>{tx.winner}</span></h1>}
      <div className="bt-podium">{podium.map((p, i) => p && <div key={p.id} className={"bt-step is-" + ["second", "first", "third"][i] + (p.id === game.me ? " is-me" : "")}>
        <EmblemBadge emblem={p.emblem} size={i === 1 ? 64 : 48} /><b>{p.name}</b><strong>{p.score}</strong>
        <div className="bt-step-block">{i === 1 ? <Crown size={22} /> : i === 0 ? 2 : 3}</div></div>)}</div>
      <div className="bt-summary"><table><thead><tr><th>{tx.podium}</th><th>{tx.score}</th><th>{tx.partsFound}</th><th>{tx.firsts}</th><th>{tx.avgTime}</th></tr></thead>
        <tbody>{players.map((p, i) => <tr key={p.id} className={p.id === game.me ? "is-me" : ""}><th><span className="bt-rank">{i + 1}</span><EmblemBadge emblem={p.emblem} size={26} />{p.name}</th>
          <td><b>{p.score}</b></td><td>{p.stats.parts}</td><td>{p.stats.firsts}</td><td>{avg(p)}</td></tr>)}</tbody></table></div>
      {game.host === game.me ? <button className="ui-button is-primary is-large" disabled={busy} onClick={() => void act({ type: "again" })}>{tx.again}<ArrowRight size={18} /></button> : <p className="bt-muted">{tx.waitAgain}</p>}
    </section>
    {game.history.length > 0 && <section className="ui-panel"><h2>{tx.replay}</h2><ol className="bt-history">{game.history.map((h) => {
      const mine = h.players.find((p) => p.id === game.me);
      return <li key={h.round}><img src={h.track.cover} alt="" width={56} height={56} loading="lazy" /><div><b>{display(h.single ? h.track.artist : h.track.title)}</b><span>{display(h.single ? h.track.title : h.track.artist)}</span></div>
        {mine && <span className="bt-dots is-labelled"><i className={mine.artist !== null ? "is-on" : ""} title={h.label?.[lang] ?? tx.artist} />{!h.single && <i className={mine.title !== null ? "is-on" : ""} title={tx.title} />}{mine.points > 0 && <em>+{mine.points}</em>}</span>}
        <a className="ui-icon-button" href={`https://www.deezer.com/track/${h.track.id}`} target="_blank" rel="noopener noreferrer" aria-label={`${tx.listenDeezer} · ${display(h.track.title)}`} title={tx.listenDeezer}><ExternalLink size={16} /></a></li>;
    })}</ol><p className="bt-muted">{tx.previewCredit}</p></section>}
  </main>;
}

export default function Stage(props: Props) {
  const { game, tx, lang, busy, act, refresh } = props;
  const running = game.phase === "playing";
  const clock = useServerClock(game.serverTime, game.revision, running);
  const [volume, setVolume] = useState(0.8), [text, setText] = useState("");
  useEffect(() => { try { const v = Number(localStorage.getItem(VOLUME_KEY)); if (localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1) setVolume(v); } catch {} }, []);
  const clip = useClip(game, clock, volume);
  const lastVolume = useRef(0.8);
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

  // More letters show at set times: read the room again then (and once more if this clock ran ahead of the server's).
  const nextClue = game.clues.next;
  useEffect(() => {
    if (!nextClue) return;
    const wait = nextClue - clock();
    if (wait < -3000) return;
    const id = setTimeout(refresh, Math.max(250, wait + 200));
    return () => clearTimeout(id);
  }, [nextClue, game.serverTime]); // eslint-disable-line react-hooks/exhaustive-deps

  if (game.phase === "finished") return <Final {...props} />;
  const reveal = game.step === "reveal" ? game.revealed : null;
  const waiting = game.startAt !== null && now < game.startAt;
  const total = game.options.duration * 1000, elapsed = game.startAt === null ? 0 : Math.min(total, Math.max(0, now - game.startAt));
  const countdown = game.startAt === null ? 0 : Math.ceil((game.startAt - now) / 1000);
  const single = reveal ? !!reveal.single : game.single;
  const label = reveal ? reveal.label : game.label;
  const done = !!me && me.found.artist !== null && (single || me.found.title !== null);
  const canGuess = game.step === "listening" && !waiting && !game.paused && !!me && !me.resigned && !done;
  const g = me?.lastGuess;
  // The "nearly" glow stays on its slot until the next guess.
  const near = (part: Part) => g && g.near === part && (g.verdict === "close" || g.verdict === "partial" || Array.isArray(g.verdict)) && me?.found[part] === null
    ? (Array.isArray(g.verdict) ? "partial" : g.verdict) as "close" | "partial" : null;
  const partName = (part: Part) => part === "artist" ? label?.[lang] ?? tx.artist : tx.title;
  const feedback = !g ? null : Array.isArray(g.verdict)
    ? { kind: "ok", text: (label && (single || g.verdict.length === 1 && g.verdict[0] === "artist") ? `${tx.gotLabel} ${label[lang]}${lang === "fr" ? " !" : "!"}` : g.verdict.length === 2 || single ? tx.gotBoth : g.verdict[0] === "artist" ? tx.gotArtist : tx.gotTitle)
      + (g.near ? ` ${tx.alsoNear} ${partName(g.near).toLowerCase()}.` : "") }
    : g.verdict === "close" || g.verdict === "partial" ? { kind: "close", text: `${g.verdict === "close" ? tx.nearClose : tx.nearPartial} · ${partName(g.near ?? "title")}` }
    : { kind: g.verdict, text: g.verdict === "already" ? tx.already : tx.miss };
  const hintIn = game.clues.next ? Math.max(0, Math.ceil((game.clues.next - now) / 1000)) : null;
  const left = Math.max(0, Math.ceil((total - elapsed) / 1000));
  const nextIn = reveal && game.deadline ? Math.max(0, Math.ceil((game.deadline - now) / 1000)) : 0;
  const mine = reveal?.players.find((p) => p.id === game.me);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const guess = text.trim();
    if (!guess || !canGuess || busy) return;
    if (await act({ type: "guess", text: guess })) setText("");
    input.current?.focus();
  }
  function changeVolume(v: number) { if (volume > 0) lastVolume.current = volume; setVolume(v); try { localStorage.setItem(VOLUME_KEY, String(v)); } catch {} }
  const host = game.host === game.me;
  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const slots: Part[] = single ? ["artist"] : ["title", "artist"];

  return <main className={"bt-stage" + (reveal ? " is-reveal" : "")}>
    <div className="bt-play">
      <div className="bt-meta"><RoundDots game={game} tx={tx} />
        <div className="bt-volume" style={{ "--fill": `${Math.round(volume * 100)}%` } as CSSProperties}>
          <button type="button" aria-label={volume === 0 ? tx.unmute : tx.mute} title={volume === 0 ? tx.unmute : tx.mute} onClick={() => changeVolume(volume === 0 ? lastVolume.current || 0.8 : 0)}><VolumeIcon size={17} /></button>
          <input type="range" min={0} max={1} step={0.05} value={volume} aria-label={tx.volume} onChange={(e) => changeVolume(Number(e.target.value))} /></div>
        {host && <button className="ui-button" disabled={busy || game.paused} onClick={() => void act({ type: "skip" })}><SkipForward size={16} />{reveal ? tx.next : tx.skip}</button>}</div>

      <section className="bt-deck" aria-live="polite">
        <Vinyl spinning={!reveal && !waiting && !game.paused} progress={reveal ? 1 : elapsed / total} cover={reveal?.track.cover} size={260} className={reveal ? "is-reveal" : waiting ? "is-waiting" : ""}>
          {reveal ? null : waiting ? <span className="bt-countdown" key={countdown}>{countdown}</span>
            : <span className="bt-left"><b>{left}</b><small>{tx.seconds}</small></span>}
        </Vinyl>
        <div className="bt-answers">
          <div className="bt-deck-status">{reveal ? <span className="bt-eyebrow">{tx.answer}</span>
            : waiting ? <span className="bt-eyebrow">{tx.getReady}</span>
            : <span className="bt-eyebrow bt-listening"><Bars count={4} live={!game.paused} />{tx.listen}</span>}
            {label && <span className="bt-label-tag">{single ? label[lang] : `${tx.artist} = ${label[lang]}`}</span>}</div>
          {slots.map((part) => <Slot key={part} label={partName(part)} tx={tx} lang={lang} waiting={waiting}
            clue={game.clues[part]} found={reveal ? mine?.[part] ?? null : me?.found[part] ?? null}
            first={(reveal ? mine?.first : me?.found.first)?.includes(part) ?? false} near={reveal ? null : near(part)}
            hintIn={hintIn}
            answer={reveal ? display(part === "artist" ? reveal.track.artist : single ? reveal.track.artist : reveal.track.title) : undefined} />)}
          {reveal ? <div className="bt-reveal-foot">
            {mine && mine.points > 0 ? <strong className="bt-points">+{mine.points} {tx.points}</strong> : <span className="bt-muted">{reveal.players.some((p) => p.points > 0) ? "" : tx.nobody}</span>}
            {single && <span className="bt-muted">{display(reveal.track.title)}</span>}
            {!game.paused && <span className="bt-next"><i style={{ animationDuration: `${Math.max(1, nextIn)}s` }} key={game.round} />{game.round + 1 >= game.rounds ? tx.lastSong : tx.nextIn} {nextIn} {tx.seconds}</span>}
          </div> : !game.options.hints && !waiting && <p className="bt-muted bt-nohint">{tx.noHints}</p>}
        </div>
      </section>

      {clip.blocked && <div className="bt-alert"><span>{tx.audioBlocked}</span><button className="ui-button is-primary" onClick={clip.unlock}>{tx.audioUnlock}</button></div>}
      {clip.failed && game.step === "listening" && <div className="bt-alert is-error">{tx.audioError}</div>}
      {me?.resigned ? <p className="bt-muted bt-center">{tx.spectating}</p>
        : !reveal && <form className={"bt-guess" + (feedback ? " is-" + feedback.kind : "")} onSubmit={(e) => void submit(e)}>
          <label htmlFor="bt-guess" className="sr-only">{single && label ? label[lang] : tx.guessLabel}</label>
          <div className="bt-guess-box" key={g?.at}><input id="bt-guess" ref={input} value={text} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} maxLength={120}
            placeholder={done ? tx.allFound : single && label ? `${label[lang]}…` : tx.guessLabel + "…"} disabled={done} onChange={(e) => setText(e.target.value)} autoFocus />
            <button className="ui-button is-primary" disabled={!canGuess || busy || !text.trim()} aria-label={tx.send}><ArrowRight size={20} /></button></div>
          <p className="bt-feedback" role="status" key={"f" + g?.at}>{feedback?.text ?? (done ? tx.allFound : "")}</p>
        </form>}
    </div>
    <aside className="ui-panel bt-side"><Scoreboard game={game} tx={tx} lang={lang} /><Feed game={game} tx={tx} lang={lang} /></aside>
  </main>;
}
