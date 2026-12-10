"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Flag, LayoutGrid, Link2, LogOut, Pause, Play, Square, Volume2, VolumeX, WifiOff } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import ConfirmAction from "@/components/ConfirmAction";
import { LANG_KEY, confirmationTexts } from "@/lib/i18n";
import type { Lang } from "@/lib/world";
import { SOUND_KEY, soundEnabled, setSoundEnabled } from "@/lib/sound";
import { useRoom } from "@/platform/useRoom";
import { playCue } from "@/games/cards/sound";
import type { PublicGame } from "../engine";
import { errorText, blindtestTexts } from "../i18n";
import { Home, Lobby } from "./Screens";
const Stage = dynamic(() => import("./Stage"));
const Rules = dynamic(() => import("./Rules"));
export type BlindtestGame = PublicGame & { audio: string | null; next?: string | null };

export default function Blindtest() {
  const [lang, setLang] = useState<Lang>("fr"), [cues, setCues] = useState(false), [rules, setRules] = useState(false), [copied, setCopied] = useState(false),
    [confirm, setConfirm] = useState<"leave" | "resign" | "finish" | null>(null);
  const room = useRoom<BlindtestGame>("blindtest", "/blindtest"), g = room.state, tx = blindtestTexts(lang);
  useEffect(() => {
    try { const saved = localStorage.getItem(LANG_KEY); if (saved === "fr" || saved === "en") setLang(saved); } catch {}
    setCues(soundEnabled(undefined, false));
    const update = (e: StorageEvent) => { if (e.key === SOUND_KEY) setCues(soundEnabled(undefined, false)); };
    window.addEventListener("storage", update); return () => window.removeEventListener("storage", update);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  function language(next: Lang) { setLang(next); try { localStorage.setItem(LANG_KEY, next); } catch {} }
  const copy = useCallback(async () => {
    if (!g) return;
    try { await navigator.clipboard.writeText(`${location.origin}/blindtest?room=${g.code}`); setCopied(true); } catch { room.setError("serverError"); }
  }, [g?.code]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!copied) return; const id = setTimeout(() => setCopied(false), 2500); return () => clearTimeout(id); }, [copied]);
  const me = g?.players.find((p) => p.id === g.me), host = !!g && g.host === g.me;
  return <div className="bt-blindtest"><header className="bt-top">{g && <span className="bt-room-tag">{g.code}</span>}<nav aria-label={tx.howToPlay}>
    <a className="orb small" href="/" aria-label={tx.allGames} title={tx.allGames}><LayoutGrid /></a><ThemeToggle lang={lang} />
    <button className="ui-icon-button" aria-label={tx.howToPlay} title={tx.howToPlay} aria-expanded={rules} onClick={() => setRules(true)}><BookOpen /></button>
    {g && <button className="ui-icon-button" aria-label={copied ? tx.copied : tx.invite} title={copied ? tx.copied : tx.invite} onClick={() => void copy()}><Link2 /></button>}
    {g?.phase === "playing" && host && <button className="ui-icon-button" aria-label={g.paused ? tx.resumeGame : tx.pause} title={g.paused ? tx.resumeGame : tx.pause} disabled={room.busy} onClick={() => void room.act({ type: "pause" })}>{g.paused ? <Play /> : <Pause />}</button>}
    {g?.phase === "playing" && host && <button className="ui-icon-button" aria-label={tx.finish} title={tx.finish} onClick={() => setConfirm("finish")}><Square /></button>}
    <button className="ui-icon-button" aria-label={tx.sound} title={tx.sound} aria-pressed={cues} onClick={() => { const on = !cues; setCues(on); setSoundEnabled(on); if (on) playCue("select"); }}>{cues ? <Volume2 /> : <VolumeX />}</button>
    <div className="ui-choice" role="group" aria-label={tx.language}>{(["fr", "en"] as const).map((l) => <button key={l} aria-pressed={lang === l} onClick={() => language(l)}>{l.toUpperCase()}</button>)}</div>
    {g?.phase === "playing" && me && !me.resigned && <button className="ui-icon-button" aria-label={tx.resign} title={tx.resign} onClick={() => setConfirm("resign")}><Flag /></button>}
    {g && <button className="ui-icon-button" aria-label={tx.leave} title={tx.leave} onClick={() => setConfirm("leave")}><LogOut /></button>}
  </nav></header>
    {room.loading ? <main className="bt-loading" role="status">{tx.loading}</main>
      : !g ? <Home tx={tx} busy={room.busy} code={room.room} setCode={room.setRoom} preview={room.preview} recent={room.recent} hasRecent={!!room.recent && room.hasSession(room.recent)} enter={room.enter} />
      : g.phase === "lobby" ? <Lobby game={g} tx={tx} lang={lang} busy={room.busy} act={room.act} copy={() => void copy()} copied={copied} />
      : <Stage game={g} tx={tx} lang={lang} busy={room.busy} act={room.act} refresh={room.refresh} />}
    {g?.paused && <div className="bt-pause-veil" role="status"><div className="ui-panel"><h2>{tx.paused}</h2><p>{g.pauseReason === "offline" ? tx.offlinePause : tx.hostPause}</p>{host && <button className="ui-button is-primary" disabled={room.busy} onClick={() => void room.act({ type: "pause" })}>{tx.resumeGame}</button>}</div></div>}
    {rules && <Rules tx={tx} onClose={() => setRules(false)} />}
    {g && confirm && <ConfirmAction key={confirm} lang={lang} title={confirm === "leave" ? tx.leave : confirm === "finish" ? tx.finish : tx.resign}
      description={confirm === "leave" ? confirmationTexts(lang).leave : confirm === "finish" ? tx.finishConfirm : tx.resignConfirm} busy={room.busy}
      error={room.error ? errorText(room.error, lang) : undefined} onConfirm={() => room.act({ type: confirm })} onCancel={() => setConfirm(null)} />}
    {room.lost && <div className="bt-network" role="status"><WifiOff size={16} />{tx.connectionLost}</div>}
    {room.error && !confirm && <div className="bt-error" role="alert"><span>{errorText(room.error, lang)}</span><button className="ui-icon-button" aria-label={tx.close} onClick={() => room.setError("")}>×</button></div>}
  </div>;
}
