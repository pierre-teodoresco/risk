// Resolves games/blindtest/sources.json on Deezer's public API and writes games/blindtest/library.json:
// for each song, the Deezer track id (to fetch a fresh 30-second preview at play time) and its cover.
// Run: npm run blindtest:library  (no key needed; respects Deezer's 50 requests / 5 s).
import { readFileSync, writeFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { judge, display, normalize } from "../games/blindtest/match";

type Source = { playlists: { id: string; name: { fr: string; en: string }; artistLabel?: { fr: string; en: string }; single?: boolean; tracks: string[] }[] };
type DeezerTrack = {
  id: number; title: string; title_short: string; preview: string; readable: boolean; rank: number;
  artist: { name: string }; album: { cover_medium: string; title: string };
};
const dir = new URL("../games/blindtest/", import.meta.url);
const source: Source = JSON.parse(readFileSync(new URL("sources.json", dir), "utf8"));
// Songs already resolved are kept: only new lines, and those missing last time, are searched again.
type Resolved = { id: number; artist: string; title: string; cover: string };
const known = new Map<string, Resolved>();
if (existsSync(new URL("library.json", dir)))
  for (const p of JSON.parse(readFileSync(new URL("library.json", dir), "utf8")).playlists as { tracks: Resolved[] }[])
    for (const t of p.tracks) known.set(`${t.artist}|${t.title}`, t);
/** Deezer often credits a band in full: "Bob Marley & The Wailers" for "Bob Marley". */
const sameArtist = (credited: string, answer: string) =>
  judge(credited, answer) === "exact" || answer.split("/").some((a) => { const n = normalize(a); return n.length >= 4 && normalize(credited).startsWith(n + " "); });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function search(q: string): Promise<DeezerTrack[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    await sleep(130);
    const res = await fetch("https://api.deezer.com/search?" + new URLSearchParams({ q, limit: "25" }));
    const data = await res.json();
    if (data.error?.code === 4) { await sleep(5000); continue; } // quota: wait and retry
    return data.data ?? [];
  }
  return [];
}

async function track(id: number): Promise<DeezerTrack | null> {
  await sleep(130);
  const data = await (await fetch(`https://api.deezer.com/track/${id}`)).json();
  return data.id && data.readable && data.preview ? data : null;
}
async function resolve(artist: string, title: string) {
  const a = display(artist);
  // "*": any performer (TV theme songs credited to many compilations); the most played version wins.
  const good = (x: DeezerTrack) =>
    x.readable && !!x.preview && (artist === "*" || sameArtist(x.artist.name, artist)) &&
    (judge(x.title_short, title) === "exact" || judge(x.title, title) === "exact");
  const queries = title.split("/").flatMap((t) => artist === "*" ? [`track:"${t.trim()}"`, t.trim()] : [`artist:"${a}" track:"${t.trim()}"`, `${a} ${t.trim()}`]);
  for (const q of queries) {
    const hits = (await search(q)).filter(good);
    // Prefer the most played version: usually the original release rather than a cover or a live take.
    hits.sort((x, y) => y.rank - x.rank);
    if (hits[0]) return hits[0];
  }
  return null;
}

const playlists = [];
const missing: string[] = [];
for (const p of source.playlists) {
  const tracks = [];
  for (const line of p.tracks) {
    // Third field: the performer on Deezer when the answer is something else (a film, an alias).
    const [artist, title, performer] = line.split("|").map((s) => s.trim());
    const kept = known.get(`${artist}|${title}`);
    if (kept) { tracks.push(kept); continue; }
    // "#123": a Deezer track chosen by hand, when search cannot tell the original theme from covers.
    const hit = performer?.startsWith("#") ? await track(Number(performer.slice(1))) : await resolve(performer || artist, title);
    if (!hit) { missing.push(`${p.id}: ${line}`); continue; }
    tracks.push({ id: hit.id, artist, title, cover: hit.album.cover_medium });
  }
  console.log(`${p.id}: ${tracks.length}/${p.tracks.length}`);
  playlists.push({ id: p.id, name: p.name, ...(p.artistLabel ? { artistLabel: p.artistLabel } : {}), ...(p.single ? { single: true } : {}), tracks });
}
writeFileSync(new URL("library.json", dir), JSON.stringify({ playlists }, null, 1) + "\n");
if (missing.length) console.log("Introuvables :\n" + missing.join("\n"));
