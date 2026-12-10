"use client";
import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Check, Crown, Link2, X } from "lucide-react";
import EmblemBadge from "@/components/EmblemBadge";
import type { Action } from "@/platform/contract";
import type { Preview } from "@/platform/useRoom";
import type { Lang } from "@/lib/world";
import { DURATIONS, MAX_PLAYERS, ROUND_COUNTS } from "../rules";
import type { BlindtestTexts } from "../i18n";
import type { BlindtestGame } from "./Blindtest";
import { Mark, SHELVES, look } from "./look";

function Emblems({ value, taken = [], label, onPick, busy = false }: { value: number; taken?: number[]; label: string; onPick: (e: number) => void; busy?: boolean }) {
  return <div className="bt-emblems" role="group" aria-label={label}>{Array.from({ length: 8 }, (_, e) =>
    <button className="ui-icon-button" type="button" key={e} aria-label={`${label} ${e + 1}`} aria-pressed={value === e} disabled={busy || taken.includes(e)} onClick={() => onPick(e)}>
      <EmblemBadge emblem={e} size={30} />{value === e && <Check size={13} className="bt-emblem-check" />}</button>)}</div>;
}

/** Equaliser bars; still when motion is reduced. */
export function Bars({ count = 7, live = true }: { count?: number; live?: boolean }) {
  return <span className={"bt-bars" + (live ? " is-live" : "")} aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} style={{ animationDelay: `${(i * 137) % 600}ms` }} />)}</span>;
}

/**
 * A record on its platter: it turns while `spinning`, `progress` (0–1) draws the ring of elapsed time,
 * and the centre holds a countdown or the seconds left; at the reveal the label becomes the cover.
 */
export function Vinyl({ spinning, progress, cover, children, size = 300, className = "" }: {
  spinning: boolean; progress?: number; cover?: string | null; children?: ReactNode; size?: number; className?: string;
}) {
  const r = 48, length = 2 * Math.PI * r;
  return <div className={"bt-vinyl-wrap " + className} style={{ "--size": `${size}px` } as CSSProperties}>
    {progress !== undefined && <svg className="bt-ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={r} className="bt-ring-track" />
      <circle cx="50" cy="50" r={r} className="bt-ring-fill" strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(1, Math.max(0, progress)))} />
    </svg>}
    <div className={"bt-vinyl" + (spinning ? " is-spinning" : "")} aria-hidden="true">
      <div className={"bt-vinyl-label" + (cover ? " has-cover" : "")}>{cover && <img src={cover} alt="" />}</div>
    </div>
    {children && <div className="bt-vinyl-centre">{children}</div>}
  </div>;
}

export function Home({ tx, busy, code, setCode, preview, recent, hasRecent, enter }: {
  tx: BlindtestTexts; busy: boolean; code: string; setCode: (c: string) => void; preview: Preview | null; recent: string; hasRecent: boolean;
  enter: (c: string | null, input: Record<string, unknown>) => Promise<boolean>;
}) {
  const [name, setName] = useState(""), [emblem, setEmblem] = useState(0);
  const taken = (preview?.players as { emblem: number }[] | undefined)?.map((p) => p.emblem) ?? [];
  const chosen = taken.includes(emblem) ? Array.from({ length: 8 }, (_, i) => i).find((i) => !taken.includes(i)) ?? emblem : emblem;
  async function submit(e: FormEvent, target: string | null) { e.preventDefault(); await enter(target, { name, emblem: chosen }); }
  return <main className="bt-home">
    <section className="bt-hero">
      <Vinyl spinning size={300} className="bt-hero-disc" />
      <div className="bt-hero-text"><span className="bt-eyebrow">{tx.subtitle}</span>
        <h1>blind<span>test</span></h1>
        <p className="bt-tagline">{tx.tagline}</p><p className="bt-muted">{tx.pitch}</p></div>
    </section>
    <section className="ui-panel bt-entry"><form onSubmit={(e) => void submit(e, preview ? code : null)}>
      <label htmlFor="bt-name">{tx.yourName}</label>
      <input id="bt-name" value={name} maxLength={20} autoComplete="nickname" placeholder={tx.namePlaceholder} required minLength={2} onChange={(e) => setName(e.target.value)} />
      <span>{tx.emblem}</span><Emblems value={chosen} taken={taken} label={tx.emblem} onPick={setEmblem} />
      {preview && <p className="bt-muted">{tx.players} · {preview.players.length}/{MAX_PLAYERS} · {code}</p>}
      <button className="ui-button is-primary is-large" disabled={busy || name.trim().length < 2 || (!!preview && preview.players.length >= MAX_PLAYERS)}>{preview ? tx.join : tx.create}<ArrowRight size={18} /></button>
    </form>
      {!preview && <form className="bt-join" onSubmit={(e) => void submit(e, code)}><span className="bt-muted">{tx.or}</span><label htmlFor="bt-code">{tx.code}</label>
        <div><input id="bt-code" value={code} placeholder="ABC234" maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))} />
          <button className="ui-button" disabled={busy || name.trim().length < 2 || code.length !== 6}>{tx.join}</button></div></form>}
      {hasRecent && !preview && <button className="ui-button" disabled={busy} onClick={() => void enter(recent, { name, emblem })}>{tx.resume} · {recent}</button>}
      <p className="bt-muted bt-credit">{tx.previewCredit}</p>
    </section>
  </main>;
}

export function Lobby({ game, tx, lang, busy, act, copied, copy }: {
  game: BlindtestGame; tx: BlindtestTexts; lang: Lang; busy: boolean; act: (a: Action) => Promise<boolean>; copied: boolean; copy: () => void;
}) {
  const me = game.players.find((p) => p.id === game.me)!, host = game.host === game.me, locked = !host || busy;
  const hints = !!game.options.hints;
  const chosen = game.playlists.find((p) => p.id === game.options.playlist);
  return <main className="bt-lobby">
    <section className="ui-panel bt-lobby-room">
      <span className="bt-eyebrow">{tx.lobby}</span>
      <h1 className="bt-room-code">{game.code}</h1>
      <button className="ui-button" onClick={copy}><Link2 size={16} />{copied ? tx.copied : tx.invite}</button>
      <h2>{tx.players} <small>{game.players.length}/{MAX_PLAYERS}</small></h2>
      <ul className="bt-lobby-players">{game.players.map((p) => <li key={p.id} className={p.id === game.me ? "is-me" : ""}><EmblemBadge emblem={p.emblem} size={36} /><b>{p.name}</b>
        {p.id === game.host && <small className="bt-tag"><Crown size={12} />{tx.host}</small>}{p.id === game.me && <small className="bt-tag">{tx.you}</small>}
        {host && p.id !== game.me && <button className="ui-icon-button" aria-label={`${tx.kick} ${p.name}`} disabled={busy} onClick={() => void act({ type: "kick", player: p.id })}><X size={16} /></button>}</li>)}</ul>
      <span className="bt-label">{tx.emblem}</span>
      <Emblems value={me.emblem} taken={game.players.filter((p) => p.id !== me.id).map((p) => p.emblem)} label={tx.emblem} busy={busy} onPick={(emblem) => void act({ type: "profile", emblem })} />
      <p className="bt-muted">{tx.lateJoin}</p>
    </section>
    <section className="ui-panel bt-lobby-setup">
      <h2 id="bt-playlist-label">{tx.playlist}</h2>
      <div role="radiogroup" aria-labelledby="bt-playlist-label">{SHELVES.map((shelf) => {
        const items = game.playlists.filter((p) => look(p.id).shelf === shelf);
        if (!items.length) return null;
        return <div className="bt-shelf" key={shelf}><h3>{tx.groups[shelf]}</h3><div className={"bt-playlists is-" + shelf}>{items.map((p) => {
          const on = game.options.playlist === p.id;
          return <button key={p.id} role="radio" aria-checked={on} disabled={locked && !on} className={"bt-crate" + (on ? " is-on" : "")} style={{ "--hue": look(p.id).hue } as CSSProperties}
            onClick={() => { if (!locked && !on) void act({ type: "options", playlist: p.id }); }}>
            <span className="bt-crate-mark"><Mark id={p.id} /></span><b>{p.name[lang]}</b><small>{p.count} {tx.songs}</small>
            {on && <Check className="bt-crate-check" size={16} aria-hidden="true" />}</button>;
        })}</div></div>;
      })}</div>
      <div className="bt-options">
        <div><span className="bt-label">{tx.rounds}</span><div className="ui-choice" role="group" aria-label={tx.rounds}>{ROUND_COUNTS.map((n) =>
          <button key={n} aria-pressed={game.options.rounds === n} disabled={locked} onClick={() => void act({ type: "options", rounds: n })}>{n}</button>)}</div></div>
        <div><span className="bt-label">{tx.duration}</span><div className="ui-choice" role="group" aria-label={tx.duration}>{DURATIONS.map((n) =>
          <button key={n} aria-pressed={game.options.duration === n} disabled={locked} onClick={() => void act({ type: "options", duration: n })}>{n} {tx.seconds}</button>)}</div></div>
        <div><span className="bt-label">{tx.hints}</span><div className="ui-choice" role="group" aria-label={tx.hints}>{[true, false].map((v) =>
          <button key={String(v)} aria-pressed={hints === v} disabled={locked} onClick={() => void act({ type: "options", hints: v })}>{v ? tx.on : tx.off}</button>)}</div>
          <small className="bt-muted bt-option-note">{hints ? tx.hintsOn : tx.hintsOff}</small></div>
      </div>
      <div className="bt-launch">
        {chosen && <div className="bt-launch-pick" style={{ "--hue": look(chosen.id).hue } as CSSProperties}><span className="bt-crate-mark"><Mark id={chosen.id} size={20} /></span>
          <span><b>{chosen.name[lang]}</b><small>{game.options.rounds} {tx.songs} · {game.options.duration} {tx.seconds} · {tx.playersReady(game.players.length)}</small></span></div>}
        {host ? <button className="ui-button is-primary is-large" disabled={busy} onClick={() => void act({ type: "start" })}>{tx.start}<ArrowRight size={18} /></button>
          : <p className="bt-muted">{tx.waitHost}</p>}
      </div>
    </section>
  </main>;
}
