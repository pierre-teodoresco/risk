// Blind test constants shared by the server engine and the browser (which never loads the song library).
export const MIN_PLAYERS = 1, MAX_PLAYERS = 8;
export const ROUND_COUNTS = [10, 15, 20] as const;
export const DURATIONS = [15, 20, 30] as const;
/** Time for every browser to load the preview before it starts, then the answer stays on screen. */
export const COUNTDOWN_MS = 2000, REVEAL_MS = 8000;
export const MIX = "mix";
export const OFFLINE_MS = 60000;
/** Points for a part found at once, down to the floor at the very end; the first to find it earns a bonus. */
export const MAX_POINTS = 100, MIN_POINTS = 40, FIRST_BONUS = 20;
/** Shares of the listening time after which the letters of the answers start to show, when hints are on. */
export const HINT_STEPS = [0.3, 0.55, 0.8] as const;
