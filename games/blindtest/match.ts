// Answer checking for the blind test: forgiving about case, accents, punctuation, articles,
// "feat." credits, bracketed versions and small typos. Shared by the engine and the library script.

const ARTICLES = new Set(["the", "le", "la", "les", "l", "a", "an", "un", "une"]);

/** Lowercase words without accents, punctuation, bracketed parts or featured artists. */
export function normalize(text: string, keepBrackets = false, keepArticle = false) {
  let s = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (!keepBrackets) s = s.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  s = s
    .replace(/\s(feat\.?|ft\.?|featuring)\s.*$/, " ")
    .replace(/&/g, " and ")
    .replace(/['’`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const words = s.split(" ").filter((w) => w && w !== "and" && w !== "et");
  // A leading article is optional ("The Weeknd" = "Weeknd"); the caller also tries the form that keeps it.
  if (!keepArticle && words.length > 1 && ARTICLES.has(words[0])) words.shift();
  return words.join(" ");
}

export function distance(a: string, b: string) {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = old;
    }
  }
  return row[b.length];
}

/** Typos allowed for an answer of this length: none for short names, then about one in six letters. */
export const tolerance = (length: number) => (length <= 4 ? 0 : length <= 7 ? 1 : Math.floor(length / 6) + 1);

/** Every accepted spelling of an answer: "A/B" lists alternatives; brackets and a leading article are optional. */
export function variants(answer: string) {
  const out = new Set<string>();
  for (const alt of answer.split("/"))
    for (const brackets of [false, true])
      for (const article of [false, true]) {
        const v = normalize(alt, brackets, article);
        if (v) out.add(v);
      }
  return [...out];
}

export type Verdict = "exact" | "close" | "miss";
/** Separators between an artist and a title in one guess: "Daft Punk - One More Time", "One More Time par Daft Punk". */
const SEPARATORS = /\s[-–—:|\/]\s|\s[-–—]|[-–—]\s|\s(?:par|by|de)\s|,|\//;

function closeness(pieces: string[], answer: string) {
  let best = Infinity;
  for (const target of variants(answer))
    for (const piece of pieces) {
      const d = distance(piece, target);
      if (d <= tolerance(target.length)) return 0;
      if (target.length >= 4) best = Math.min(best, d / target.length);
    }
  return best;
}
const pieces = (guess: string) =>
  [guess, ...guess.split(SEPARATORS)].flatMap((p) => [normalize(p, true, true), normalize(p, true)]).filter(Boolean);

/** Whether `guess` names `answer`: the whole guess, or one side of a separator, within a few typos. */
export function judge(guess: string, answer: string): Verdict {
  const score = closeness(pieces(guess), answer);
  return score === 0 ? "exact" : score <= 0.35 ? "close" : "miss";
}

/** Both parts of a song in one guess, separated or not: "daft punk one more time". */
export function judgeSong(guess: string, artist: string, title: string): { artist: Verdict; title: Verdict } {
  const result = { artist: judge(guess, artist), title: judge(guess, title) };
  if (result.artist === "exact" && result.title === "exact") return result;
  const whole = normalize(guess, true);
  for (const a of variants(artist))
    for (const t of variants(title))
      for (const both of [`${a} ${t}`, `${t} ${a}`])
        if (distance(whole, both) <= tolerance(a.length) + tolerance(t.length)) return { artist: "exact", title: "exact" };
  return result;
}

/** The answer as shown on screen: its first spelling. */
export const display = (answer: string) => answer.split("/")[0].trim();
