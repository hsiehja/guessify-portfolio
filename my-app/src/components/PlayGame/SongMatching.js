import stringSimilarity from "string-similarity";

const SIMILARITY_THRESHOLD = 0.95; // allows a small typo in longer titles

// Lowercases and drops accents and punctuation, keeping letters and digits from
// any alphabet so that, for example, Korean titles still work.
const simplify = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// The titles we accept: without the parts in brackets, or with them included.
// Suffixes such as " - Remastered 2011" are ignored; hyphenated words are kept.
const acceptedTitles = (songTitle) => {
  const main = songTitle.split(/\s[-–—]\s/)[0];
  const withoutBrackets = main.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  return [...new Set([simplify(withoutBrackets), simplify(main)])].filter(
    Boolean
  );
};

const countSharedWords = (guess, title) => {
  const titleWords = new Set(title.split(" "));
  return [...new Set(guess.split(" "))].filter((word) => titleWords.has(word))
    .length;
};

// All but one word of the title were guessed
const isCloseGuess = (guess, title) => {
  const needed = Math.max(1, title.split(" ").length - 1);
  return countSharedWords(guess, title) >= needed;
};

// Classical titles are long, so any two matching words are enough
const isClassicalMatch = (guess, title) =>
  countSharedWords(guess, title) >= Math.min(2, title.split(" ").length);

export function isSongTitleCorrect(userInput, songTitle, gameGenre) {
  const guess = simplify(userInput || "");
  const titles = acceptedTitles(songTitle || "");
  if (!guess || titles.length === 0) return { isCorrect: false, isClose: false };

  if (gameGenre === "CLASSICAL") {
    return {
      isCorrect: titles.some((title) => isClassicalMatch(guess, title)),
      isClose: false,
    };
  }

  const isCorrect = titles.some(
    (title) =>
      stringSimilarity.compareTwoStrings(guess, title) >= SIMILARITY_THRESHOLD
  );
  return {
    isCorrect,
    isClose: !isCorrect && titles.some((title) => isCloseGuess(guess, title)),
  };
}
