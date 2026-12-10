import type { Lang } from "@/lib/world";
import { errorText as sharedError } from "@/lib/i18n";
import { COUNTDOWN_MS, FIRST_BONUS, MAX_POINTS, MIN_POINTS } from "./rules";

const fr = {
  subtitle: "Blind test · 1–8 joueurs · seul ou entre amis", tagline: "Trois notes suffisent. Encore faut-il être le plus rapide.",
  pitch: "Un extrait de 30 secondes, le même pour tout le monde. Tape l’artiste et le titre avant les autres.",
  yourName: "Ton pseudo", namePlaceholder: "Comment t’appelle-t-on ?", emblem: "Ton emblème", create: "Créer un salon", join: "Rejoindre", or: "ou rejoindre des amis", code: "Code du salon", resume: "Reprendre la partie",
  allGames: "Tous les jeux", language: "Langue", sound: "Effets sonores", volume: "Volume de la musique", mute: "Couper la musique", unmute: "Remettre la musique", howToPlay: "Règles du jeu", close: "Fermer", loading: "Retour au salon…",
  lobby: "Salle d’attente", invite: "Copier le lien d’invitation", copied: "Lien copié", players: "Joueurs", host: "Hôte", you: "Toi", kick: "Retirer",
  playlist: "Playlist", rounds: "Nombre de titres", duration: "Temps d’écoute", seconds: "s", songs: "titres", start: "Lancer le blind test", waitHost: "L’hôte choisit la playlist et lance la partie.",
  lateJoin: "Les retardataires peuvent rejoindre en cours de partie.",
  pause: "Mettre en pause", resumeGame: "Reprendre", paused: "Partie en pause", offlinePause: "La partie reprend au retour d’un joueur. Le titre en cours repartira du début.",
  hostPause: "Le titre en cours repartira du début à la reprise.",
  skip: "Passer ce titre", next: "Titre suivant", finish: "Terminer la partie", finishConfirm: "Le classement actuel devient le classement final. Les joueurs gardent leur place pour une revanche.",
  leave: "Quitter le salon", resign: "Abandonner", resignConfirm: "Tu ne marques plus de points. Tu gardes ta place pour écouter et pour la revanche.",
  connectionLost: "Connexion interrompue. Reconnexion en cours…",
  song: "Titre", of: "sur", getReady: "Prêts ?", listen: "Écoute…", guessLabel: "Artiste, titre, ou les deux", guessPlaceholder: "Tape ta réponse et Entrée", send: "Valider",
  artist: "Artiste", title: "Titre", found: "Trouvé", foundIn: "en", notFound: "Pas trouvé", close_: "Presque ! Vérifie l’orthographe.", miss: "Non, ce n’est pas ça.", already: "Celle-là, tu l’as déjà !",
  gotArtist: "Bien vu, c’est l’artiste !", gotTitle: "Bien vu, c’est le titre !", gotBoth: "Artiste et titre, bravo !", allFound: "Tu as tout trouvé. Attends les autres…",
  firstBonus: "premier", points: "pts", score: "Score", ranking: "Classement", answer: "La réponse", nextIn: "Titre suivant dans", lastSong: "Classement final dans",
  audioBlocked: "Ton navigateur a bloqué le son.", audioUnlock: "Activer le son", audioError: "L’extrait ne se charge pas. L’hôte peut passer ce titre.",
  spectating: "Tu écoutes sans jouer. Ta place est gardée pour la revanche.",
  feedArtist: "a trouvé l’artiste", feedLabel: "a trouvé :", gotLabel: "Bien vu :", feedTitle: "a trouvé le titre", feedJoined: "a rejoint la partie", feedResigned: "a abandonné", feedLeft: "est parti",
  over: "Fin du blind test", winner: "remporte la partie", podium: "Le classement", avgTime: "Réaction moyenne", firsts: "Premiers", partsFound: "Réponses",
  replay: "Les titres de la partie", again: "Nouvelle partie", waitAgain: "L’hôte peut relancer une partie.", listenDeezer: "Écouter sur Deezer",
  previewCredit: "Extraits musicaux fournis par Deezer.",
  hints: "Indices", hintsOn: "Lettres dévoilées peu à peu", hintsOff: "Sans aide", on: "Oui", off: "Non",
  groups: { top: "Pour commencer", decades: "Par époque", genres: "Par genre", screens: "Écrans" },
  hintIn: "Indice dans", listenWell: "Écoute bien…", noHints: "Pas d’indice dans cette partie",
  nearClose: "Presque ! Vérifie l’orthographe", nearPartial: "Presque ! Il en manque un bout", alsoNear: "Et presque :",
  roundOf: (n: number, total: number) => `Titre ${n} sur ${total}`, yourRound: "Ta manche", nobody: "Personne n’a trouvé",
  you_: "toi", leader: "En tête", second: "2e", third: "3e", playersReady: (n: number) => n === 1 ? "1 joueur" : `${n} joueurs`,
  ruleTitle: "Le blind test", ruleIntro: "Tout le monde entend le même extrait au même moment. Trouve l’artiste et le titre le plus vite possible.",
  ruleSections: [
    ["La partie", "L’hôte choisit une playlist, le nombre de titres (10, 15 ou 20) et le temps d’écoute (15, 20 ou 30 secondes). Chaque titre démarre après un court compte à rebours, le même pour tous. On peut jouer seul ou jusqu’à 8, et rejoindre une partie en cours."],
    ["Répondre", "Tape l’artiste, le titre, ou les deux d’un coup (« Daft Punk - One More Time ») puis Entrée. Autant d’essais que tu veux. Majuscules, accents, ponctuation, « feat. » et petites fautes de frappe sont pardonnés. « Presque ! » signale une réponse proche : une faute de trop, ou un bout seulement (« wake me up » pour « Wake Me Up Before You Go-Go »). Trouver le titre ne suffit pas : l’artiste se cherche à part, et l’inverse. Les autres ne voient jamais ce que tu tapes, seulement ce que tu as trouvé."],
    ["Les points", `Chaque bonne réponse (artiste ou titre) vaut de ${MAX_POINTS} points tout de suite à ${MIN_POINTS} points à la dernière seconde. Le premier de la table à trouver une réponse gagne ${FIRST_BONUS} points de bonus. Ton temps de réaction est affiché à chaque titre et sa moyenne au classement final.`],
    ["Les indices", "Si l’hôte les active dans le salon, les lettres des réponses se dévoilent pendant l’écoute : d’abord la forme (le nombre de mots et de lettres), puis la première lettre de chaque mot, puis d’autres lettres. Les points baissent avec le temps : attendre l’indice coûte cher."],
    ["Fin d’un titre", "Le titre se dévoile à la fin du temps, ou dès que tout le monde a tout trouvé. L’hôte peut passer un titre, mettre en pause (le titre reprend du début) ou terminer la partie. Abandonner te laisse écouter sans marquer."],
    ["Les playlists", "Par époque (années 80 à aujourd’hui), par genre (rock, metal, rap français et US, électro, R&B et soul, reggae, latino, K-pop, chanson française), Disney, films et séries, spécial soirée, génériques de dessins animés, openings d’animés, ou le grand mix de tout ça. Pour Disney, la première réponse est le film. Pour les dessins animés et les animés, une seule réponse : le nom de la série. Les extraits viennent de Deezer."],
  ] as [string, string][],
};
export type BlindtestTexts = typeof fr;
const en: BlindtestTexts = {
  subtitle: "Blind test · 1–8 players · solo or with friends", tagline: "Three notes are enough. Now be the fastest.",
  pitch: "One 30-second clip, the same for everyone. Type the artist and the title before the others.",
  yourName: "Your name", namePlaceholder: "What should we call you?", emblem: "Your emblem", create: "Create a room", join: "Join", or: "or join your friends", code: "Room code", resume: "Return to the game",
  allGames: "All games", language: "Language", sound: "Sound effects", volume: "Music volume", mute: "Mute the music", unmute: "Unmute the music", howToPlay: "How to play", close: "Close", loading: "Back to your room…",
  lobby: "Lobby", invite: "Copy invite link", copied: "Link copied", players: "Players", host: "Host", you: "You", kick: "Remove",
  playlist: "Playlist", rounds: "Number of songs", duration: "Listening time", seconds: "s", songs: "songs", start: "Start the blind test", waitHost: "The host picks the playlist and starts the game.",
  lateJoin: "Latecomers can join a game in progress.",
  pause: "Pause", resumeGame: "Resume", paused: "Game paused", offlinePause: "The game resumes when a player returns. The current song will start over.",
  hostPause: "The current song will start over when the game resumes.",
  skip: "Skip this song", next: "Next song", finish: "End the game", finishConfirm: "The current ranking becomes final. Players keep their seats for a rematch.",
  leave: "Leave the room", resign: "Give up", resignConfirm: "You stop scoring. You keep your seat to listen and for the rematch.",
  connectionLost: "Connection lost. Reconnecting…",
  song: "Song", of: "of", getReady: "Ready?", listen: "Listen…", guessLabel: "Artist, title, or both", guessPlaceholder: "Type your answer and press Enter", send: "Submit",
  artist: "Artist", title: "Title", found: "Found", foundIn: "in", notFound: "Not found", close_: "Almost! Check the spelling.", miss: "No, that’s not it.", already: "You already got that one!",
  gotArtist: "Nice, that’s the artist!", gotTitle: "Nice, that’s the title!", gotBoth: "Artist and title, well done!", allFound: "You found everything. Waiting for the others…",
  firstBonus: "first", points: "pts", score: "Score", ranking: "Ranking", answer: "The answer", nextIn: "Next song in", lastSong: "Final ranking in",
  audioBlocked: "Your browser blocked the sound.", audioUnlock: "Turn sound on", audioError: "The clip won’t load. The host can skip this song.",
  spectating: "You are listening without playing. Your seat is kept for the rematch.",
  feedArtist: "found the artist", feedLabel: "found:", gotLabel: "Nice:", feedTitle: "found the title", feedJoined: "joined the game", feedResigned: "gave up", feedLeft: "left",
  over: "Blind test over", winner: "wins the game", podium: "Ranking", avgTime: "Average reaction", firsts: "Firsts", partsFound: "Answers",
  replay: "Songs of this game", again: "New game", waitAgain: "The host can start a new game.", listenDeezer: "Listen on Deezer",
  previewCredit: "Music clips provided by Deezer.",
  hints: "Hints", hintsOn: "Letters show little by little", hintsOff: "No help", on: "On", off: "Off",
  groups: { top: "Start here", decades: "By decade", genres: "By genre", screens: "On screen" },
  hintIn: "Hint in", listenWell: "Listen closely…", noHints: "No hints this game",
  nearClose: "Almost! Check the spelling", nearPartial: "Almost! There’s more to it", alsoNear: "And almost:",
  roundOf: (n: number, total: number) => `Song ${n} of ${total}`, yourRound: "Your round", nobody: "Nobody found it",
  you_: "you", leader: "Leading", second: "2nd", third: "3rd", playersReady: (n: number) => n === 1 ? "1 player" : `${n} players`,
  ruleTitle: "The blind test", ruleIntro: "Everyone hears the same clip at the same time. Find the artist and the title as fast as you can.",
  ruleSections: [
    ["The game", "The host picks a playlist, the number of songs (10, 15 or 20) and the listening time (15, 20 or 30 seconds). Each song starts after a short countdown, the same for all. Play solo or up to 8, and join a game in progress."],
    ["Answering", "Type the artist, the title, or both at once (“Daft Punk - One More Time”) then Enter. Try as often as you like. Case, accents, punctuation, “feat.” and small typos are forgiven. “Almost!” flags a near answer: one typo too many, or only a piece of it (“wake me up” for “Wake Me Up Before You Go-Go”). Finding the title is not enough: the artist is found separately, and the other way round. Others never see what you type, only what you found."],
    ["Points", `Each right answer (artist or title) is worth ${MAX_POINTS} points at once, down to ${MIN_POINTS} points at the last second. The first at the table to find an answer earns a ${FIRST_BONUS}-point bonus. Your reaction time shows after each song and its average in the final ranking.`],
    ["Hints", "If the host turns them on in the lobby, the letters of the answers show during the song: first the shape (how many words and letters), then the first letter of each word, then more letters. Points drop over time: waiting for a hint costs."],
    ["End of a song", "The song is revealed when time runs out, or as soon as everyone found everything. The host can skip a song, pause (the song starts over) or end the game. Giving up lets you listen without scoring."],
    ["Playlists", "By decade (80s to today), by genre (rock, metal, French and US rap, electronic, R&B and soul, reggae, Latin, K-pop, French classics), Disney, movies and TV, party anthems, cartoon theme songs, anime openings, or the big mix of them all. For Disney, the first answer is the film. For cartoons and anime, one answer only: the name of the show. Clips come from Deezer."],
  ],
};
export const blindtestTexts = (lang: Lang) => (lang === "fr" ? fr : en);
export const countdownSeconds = Math.round(COUNTDOWN_MS / 1000);
export function errorText(code: string, lang: Lang) {
  const errors: Record<string, [string, string]> = {
    emblemTaken: ["Cet emblème vient d’être choisi.", "That emblem is already taken."],
    playerCount: ["Il faut 1 à 8 joueurs.", "You need 1 to 8 players."],
    tooEarly: ["Attends que la musique démarre !", "Wait for the music to start!"],
    slowDown: ["Doucement, une réponse à la fois !", "Easy, one answer at a time!"],
    invalidGuess: ["Tape une réponse de 120 caractères au plus.", "Type an answer of up to 120 characters."],
  };
  return errors[code]?.[lang === "fr" ? 0 : 1] ?? sharedError(code, lang);
}
/** "2,4 s" or "2.4 s". */
export const seconds = (ms: number, lang: Lang) => (ms / 1000).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " s";
