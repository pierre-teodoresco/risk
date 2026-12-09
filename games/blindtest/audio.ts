// Opaque audio links for the blind test. A client receives a sealed token, never the Deezer track id,
// so the network tab does not give the answer away; /api/blindtest/audio opens it and redirects to a fresh preview.
import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac } from "node:crypto";
import { GameError } from "@/platform/errors";

const key = () => {
  const secret = process.env.MAPPA_STORE_SECRET;
  if (!secret) throw new GameError("notConfigured");
  return createHash("sha256").update("blindtest-audio:" + secret).digest();
};
/**
 * Seals a track id. The nonce is derived from the room, the game start and the round, which never repeat
 * for two different songs, so every client of a round gets the same token and the browser keeps its cache.
 */
export function seal(trackId: number, room: string, started: number, round: number) {
  const k = key();
  const iv = createHmac("sha256", k).update(`${room}:${started}:${round}`).digest().subarray(0, 12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([cipher.update(String(trackId), "utf8"), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url");
}
export function unseal(token: string) {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 29 || raw.length > 64) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const id = Number(Buffer.concat([decipher.update(raw.subarray(12, raw.length - 16)), decipher.final()]).toString("utf8"));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

// Deezer preview links are signed for a short while: keep each one a few minutes, per server instance.
const PREVIEW_TTL_MS = 5 * 60 * 1000;
const cache = new Map<number, { url: string; at: number }>();
export async function previewUrl(trackId: number) {
  const hit = cache.get(trackId);
  if (hit && Date.now() - hit.at < PREVIEW_TTL_MS) return hit.url;
  const res = await fetch(`https://api.deezer.com/track/${trackId}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  const data = (await res.json()) as { preview?: string };
  if (!data.preview || !data.preview.startsWith("https://")) return null;
  if (cache.size > 2000) cache.clear();
  cache.set(trackId, { url: data.preview, at: Date.now() });
  return data.preview;
}
