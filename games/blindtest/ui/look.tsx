// How each playlist looks in the lobby: its shelf, its colour and its mark (a decade or an icon).
import { Castle, Clapperboard, Flame, Guitar, Headphones, Heart, MicVocal, Mic, Music, PartyPopper, Shuffle, Skull, Sparkles, Sun, Swords, Tv, type LucideIcon } from "lucide-react";
import { MIX } from "../rules";

export type Shelf = "top" | "decades" | "genres" | "screens";
type Look = { shelf: Shelf; hue: number; mark: string | LucideIcon };
const LOOKS: Record<string, Look> = {
  [MIX]: { shelf: "top", hue: 350, mark: Shuffle },
  soiree: { shelf: "top", hue: 300, mark: PartyPopper },
  "hits-80": { shelf: "decades", hue: 318, mark: "80" },
  "hits-90": { shelf: "decades", hue: 265, mark: "90" },
  "hits-2000": { shelf: "decades", hue: 205, mark: "00" },
  "hits-2010": { shelf: "decades", hue: 170, mark: "10" },
  "hits-2020": { shelf: "decades", hue: 28, mark: "20" },
  rock: { shelf: "genres", hue: 8, mark: Guitar },
  metal: { shelf: "genres", hue: 230, mark: Skull },
  "rap-fr": { shelf: "genres", hue: 40, mark: Mic },
  "rap-us": { shelf: "genres", hue: 52, mark: MicVocal },
  electro: { shelf: "genres", hue: 190, mark: Headphones },
  "rnb-soul": { shelf: "genres", hue: 335, mark: Heart },
  reggae: { shelf: "genres", hue: 120, mark: Sun },
  latino: { shelf: "genres", hue: 18, mark: Flame },
  kpop: { shelf: "genres", hue: 285, mark: Sparkles },
  "chanson-fr": { shelf: "genres", hue: 215, mark: Music },
  disney: { shelf: "screens", hue: 220, mark: Castle },
  films: { shelf: "screens", hue: 0, mark: Clapperboard },
  "dessins-animes": { shelf: "screens", hue: 48, mark: Tv },
  animes: { shelf: "screens", hue: 342, mark: Swords },
};
export const SHELVES: Shelf[] = ["top", "decades", "genres", "screens"];
export const look = (id: string): Look => LOOKS[id] ?? { shelf: "genres", hue: 350, mark: Music };

/** The playlist's mark: big digits for a decade, else its icon. */
export function Mark({ id, size = 26 }: { id: string; size?: number }) {
  const { mark: M } = look(id);
  return typeof M === "string" ? <span className="bt-mark-digits" aria-hidden="true">{M}</span> : <M size={size} aria-hidden="true" />;
}
