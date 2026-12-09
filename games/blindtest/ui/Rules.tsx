"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { BlindtestTexts } from "../i18n";

export default function Rules({ tx, onClose }: { tx: BlindtestTexts; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = dialog.current!; el.showModal();
    return () => { el.close(); if (trigger?.isConnected) trigger.focus(); };
  }, []);
  return <dialog className="ui-panel bt-rules" ref={dialog} aria-labelledby="bt-rules-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
    onClick={(e) => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose(); } }}>
    <button className="ui-icon-button bt-close" aria-label={tx.close} onClick={onClose} autoFocus><X /></button>
    <span className="bt-eyebrow">BLIND TEST</span><h2 id="bt-rules-title">{tx.ruleTitle}</h2><p>{tx.ruleIntro}</p>
    <ol className="bt-rule-sections">{tx.ruleSections.map(([title, body]) => <li key={title}><h3>{title}</h3><p>{body}</p></li>)}</ol>
    <p className="bt-muted">{tx.previewCredit}</p>
    <button className="ui-button is-primary" onClick={onClose}>{tx.close}</button>
  </dialog>;
}
