import { isSongTitleCorrect } from "./SongMatching";

const isCorrect = (guess, title, genre = "POP") =>
  isSongTitleCorrect(guess, title, genre).isCorrect;

test.each([
  ["  BLINDING   lights ", "Blinding Lights"],
  ["anti hero", "Anti-Hero"],
  ["dont stop believin", "Don’t Stop Believin'"],
  ["halo", "Halo - Remastered 2011"],
  ["levitating", "Levitating (feat. DaBaby)"],
  ["satisfaction", "(I Can't Get No) Satisfaction"],
  ["i cant get no satisfaction", "(I Can't Get No) Satisfaction"],
  ["deja vu", "Déjà Vu"],
  ["you and me", "You & Me"],
  ["봄날", "봄날"],
])("accepts %p for %p", (guess, title) => {
  expect(isCorrect(guess, title)).toBe(true);
});

test.each([
  ["", "Halo"],
  ["", "봄날"],
  ["!!!", "봄날"],
  ["anything", ""],
  ["hello", "Halo"],
])("rejects %p for %p", (guess, title) => {
  expect(isCorrect(guess, title)).toBe(false);
});

test("reports a close guess when one word is missing", () => {
  expect(isSongTitleCorrect("shape of", "Shape of You", "POP")).toEqual({
    isCorrect: false,
    isClose: true,
  });
});

describe("classical titles", () => {
  const title = "Nocturne No. 2 in E-Flat Major, Op. 9";

  test("need two different matching words", () => {
    expect(isCorrect("nocturne 2", title, "CLASSICAL")).toBe(true);
    expect(isCorrect("nocturne nocturne", title, "CLASSICAL")).toBe(false);
  });

  test("need one word when the title only has one", () => {
    expect(isCorrect("bolero", "Boléro", "CLASSICAL")).toBe(true);
  });
});
