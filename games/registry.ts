// The hub's game shelf. Adding a brick starts here: one entry per game, in shelf order.
// A "live" game is served at gamePath(id); a "soon" game is shown on the shelf without a link.
// Box art lives in components/hub/art.tsx, keyed by the same id.
import type { Lang } from "@/lib/world";

export const HUB_NAME = "tablée";

export type GameStatus = "live" | "soon";
export type GameEntry = {
  /** URL segment and storage prefix: lowercase, no spaces. */
  id: string;
  name: string;
  status: GameStatus;
  players: { min: number; max: number };
  minutes: { min: number; max: number };
  tagline: Record<Lang, string>;
  pitch: Record<Lang, string>;
  /** Colour of the box edge, badge and call to action. */
  accent: string;
};

export const GAMES: GameEntry[] = [
  {
    id: "mappa",
    name: "Bastion",
    status: "live",
    players: { min: 3, max: 6 },
    minutes: { min: 60, max: 120 },
    tagline: { fr: "Conquiers le monde. Trahis tes amis.", en: "Conquer the world. Betray your friends." },
    pitch: {
      fr: "Stratégie et diplomatie secrète sur une carte du monde en 3D.",
      en: "Strategy and secret diplomacy on a 3D world map.",
    },
    accent: "#4cbb4f",
  },
  // Working titles: the names of the games they echo are trademarks.
  {
    id: "pioche",
    name: "Pioche",
    status: "live",
    players: { min: 2, max: 8 },
    minutes: { min: 15, max: 30 },
    tagline: { fr: "Vide ta main avant les autres.", en: "Empty your hand before anyone else." },
    pitch: {
      fr: "Jeu de défausse rapide : couleurs, chiffres et cartes piégées.",
      en: "Fast shedding game: colours, numbers and trick cards.",
    },
    accent: "#ff7a45",
  },
  {
    id: "grand-tour",
    name: "Grand Tour",
    status: "live",
    players: { min: 2, max: 6 },
    minutes: { min: 30, max: 60 },
    tagline: { fr: "Achète, construis, ruine la table.", en: "Buy, build, bankrupt the table." },
    pitch: {
      fr: "Course à l'immobilier autour du monde, enchères et échanges.",
      en: "A property race around the world, with auctions and trades.",
    },
    accent: "#ffd24d",
  },
  {
    id: "echecs",
    name: "Échecs",
    status: "live",
    players: { min: 2, max: 2 },
    minutes: { min: 10, max: 40 },
    tagline: { fr: "Le roi tombe, la partie aussi.", en: "When the king falls, so does the game." },
    pitch: {
      fr: "Les échecs, avec pendule, nulle proposée et revanche.",
      en: "Chess, with a clock, draw offers and rematches.",
    },
    accent: "#5c9171",
  },
  {
    id: "dames",
    name: "Dames",
    status: "live",
    players: { min: 2, max: 2 },
    minutes: { min: 15, max: 40 },
    tagline: { fr: "Prise obligatoire, rafle majoritaire.", en: "Capture is a must, the longest line wins." },
    pitch: {
      fr: "Le jeu de dames international sur 10 × 10 cases.",
      en: "International draughts on a 10 × 10 board.",
    },
    accent: "#9a6a4b",
  },
  {
    id: "poker",
    name: "Poker",
    status: "live",
    players: { min: 2, max: 8 },
    minutes: { min: 20, max: 30 },
    tagline: { fr: "Deux cartes. Toutes les possibilités.", en: "Two cards. Every possibility." },
    pitch: {
      fr: "Tournoi de Texas Hold’em no-limit entre amis, avec des jetons fictifs.",
      en: "A no-limit Texas Hold’em tournament with friends and play chips.",
    },
    accent: "#57806a",
  },
  {
    id: "blackjack",
    name: "Blackjack",
    status: "live",
    players: { min: 1, max: 7 },
    minutes: { min: 20, max: 40 },
    tagline: { fr: "La maison joue. À toi de la battre.", en: "The house plays. Your move." },
    pitch: {
      fr: "Blackjack de casino, croupier automatique et jetons fictifs. Seul ou entre amis.",
      en: "Casino blackjack with an automatic dealer and play chips. Solo or with friends.",
    },
    accent: "#b49556",
  },
  {
    id: "jeu-oublie",
    name: "Le jeu de mon enfance que je n'arrive pas à retrouver et qui n'existe plus que dans ma tête",
    status: "live",
    players: { min: 2, max: 4 },
    minutes: { min: 10, max: 20 },
    tagline: { fr: "Conquiers le damier. Retrouve ton enfance (ou pas).", en: "Conquer the board. Find your childhood (or not)." },
    pitch: {
      fr: "Stratégie en temps réel sur un damier isométrique : escargots, joggeurs, armoires et mamies.",
      en: "Real-time strategy on an isometric board: snails, joggers, wardrobes and grannies.",
    },
    accent: "#ff3fa4",
  },
  {
    id: "blindtest",
    name: "Blind test",
    status: "live",
    players: { min: 1, max: 8 },
    minutes: { min: 10, max: 20 },
    tagline: { fr: "Trois notes et tu l'as.", en: "Three notes and you've got it." },
    pitch: {
      fr: "Près de 800 titres en 20 playlists, des tubes aux génériques d'animés : sois le plus rapide.",
      en: "Nearly 800 songs in 20 playlists, from hits to anime openings: be the fastest.",
    },
    accent: "#e2566d",
  },
  {
    id: "loup-garou",
    name: "Loup-garou",
    status: "soon",
    players: { min: 6, max: 16 },
    minutes: { min: 20, max: 45 },
    tagline: { fr: "La nuit, les loups ont faim.", en: "At night, the wolves get hungry." },
    pitch: {
      fr: "Rôles cachés, votes et accusations jusqu'à l'aube.",
      en: "Hidden roles, votes and accusations until dawn.",
    },
    accent: "#9b8cff",
  },
];

export const gamePath = (id: string) => `/${id}`;
export const gameName = (id: string) => GAMES.find((game) => game.id === id)?.name ?? id;
