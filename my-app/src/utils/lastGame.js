// The finished single-player game, handed from the game to the results page.
// Kept locally so the results still show if saving to Firestore failed.
const KEY = "lastGame";

export const saveLastGame = (game) =>
  sessionStorage.setItem(KEY, JSON.stringify(game));

export const getLastGame = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
};
