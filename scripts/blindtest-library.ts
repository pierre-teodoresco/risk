// Resolves games/blindtest/sources.json on Deezer's public API and writes games/blindtest/library.json:
// for each song, the Deezer track id (to fetch a fresh 30-second preview at play time) and its cover.
// Run: npm run blindtest:library  (no key needed; respects Deezer's 50 requests / 5 s).
import { readFileSync, writeFileSync } from "node:fs";
import { judge, display } from "../games/blindtest/match";

type Source = { playlists: { id: string; name: { fr: string; en: string }; artistLabel?: { fr: string; en: string }; tracks: string[] }[] };
type DeezerTrack = {
  id: number; title: string; title_short: string; preview: string; readable: boolean; rank: number;
  artist: { name: string }; album: { cover_medium: string; title: string };
};
const dir = new URL("../games/blindtest/", import.meta.url);
const source: Source = JSON.parse(readFileSync(new URL("sources.json", dir), "utf8"));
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

async function resolve(artist: string, title: string) {
  const a = display(artist);
  const good = (x: DeezerTrack) =>
    x.readable && !!x.preview && judge(x.artist.name, artist) === "exact" &&
    (judge(x.title_short, title) === "exact" || judge(x.title, title) === "exact");
  const queries = title.split("/").flatMap((t) => [`artist:"${a}" track:"${t.trim()}"`, `${a} ${t.trim()}`]);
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
    const hit = await resolve(performer || artist, title);
    if (!hit) { missing.push(`${p.id}: ${line}`); continue; }
    tracks.push({ id: hit.id, artist, title, cover: hit.album.cover_medium });
  }
  console.log(`${p.id}: ${tracks.length}/${p.tracks.length}`);
  playlists.push({ id: p.id, name: p.name, ...(p.artistLabel ? { artistLabel: p.artistLabel } : {}), tracks });
}
writeFileSync(new URL("library.json", dir), JSON.stringify({ playlists }, null, 1) + "\n");
if (missing.length) console.log("Introuvables :\n" + missing.join("\n"));
