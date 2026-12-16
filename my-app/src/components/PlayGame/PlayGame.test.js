import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { setDoc } from "firebase/firestore";
import PlayGame from "./PlayGame";
import { getLastGame } from "../../utils/lastGame";

let mockGenre;
let mockPlayback; // the props PlayGame last gave to WebPlayback

jest.mock("../../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  setDoc: jest.fn(),
}));
jest.mock("../GameContext", () => ({
  useGameContext: () => ({ gameGenre: mockGenre }),
}));
jest.mock("../userContext", () => ({
  useUser: () => ({ userId: "ana", userProfile: null }),
}));
jest.mock("../WebPlayback/WebPlayback", () => (props) => {
  mockPlayback = props;
  return null;
});

const renderGame = () =>
  render(
    <MemoryRouter initialEntries={["/game/play"]}>
      <PlayGame />
    </MemoryRouter>
  );
const startSong = (name) =>
  act(() => mockPlayback.onSongStarted({ name, artist: "Someone" }));
const advance = (seconds) => act(() => jest.advanceTimersByTime(seconds * 1000));
const guess = (text) => {
  const input = screen.getByLabelText("Song title");
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input);
};

beforeEach(() => {
  jest.useFakeTimers();
  sessionStorage.clear();
  mockGenre = "POP";
  // Set here because CRA resets mock implementations before each test
  require("firebase/firestore").doc.mockReturnValue({ id: "game-1" });
  setDoc.mockResolvedValue();
});

afterEach(() => jest.useRealTimers());

test("a correct guess scores, reveals the cover and loads another song", () => {
  renderGame();
  startSong("Halo");
  advance(3);
  expect(screen.getByRole("timer")).toHaveTextContent("12");

  guess("halo");
  expect(screen.getByText("Score: 800")).toBeInTheDocument();
  expect(mockPlayback.showAnswer).toBe(true);
  expect(mockPlayback.nextSongTrigger).toBe(0);

  advance(2);
  expect(mockPlayback.showAnswer).toBe(false);
  expect(mockPlayback.nextSongTrigger).toBe(1);
});

test("three misses end the game, save it once and offer the results", async () => {
  renderGame();
  startSong("Halo");
  advance(15);
  expect(screen.getByText("Missed: 1")).toBeInTheDocument();

  advance(3);
  startSong("Hello");
  fireEvent.click(screen.getByText("Skip Song"));
  advance(3);
  startSong("Stay");
  fireEvent.click(screen.getByText("Skip Song"));
  expect(screen.getByRole("status")).toHaveTextContent("Game Over!");

  await act(async () => jest.advanceTimersByTime(3000));
  expect(screen.getByText("VIEW RESULTS")).toBeInTheDocument();
  expect(setDoc).toHaveBeenCalledTimes(1);
  expect(setDoc.mock.calls[0][1]).toMatchObject({
    userId: "ana",
    genre: "POP",
    score: 0,
    gameId: "game-1",
  });
  expect(getLastGame()).toMatchObject({ score: 0, saveStatus: "saved" });
});

test("leaving asks for confirmation first", () => {
  renderGame();
  fireEvent.click(screen.getByText("ABOUT"));
  expect(screen.getByText("ARE YOU SURE?")).toBeInTheDocument();
});

test("without a genre there is no game to show", () => {
  mockGenre = "";
  renderGame();
  expect(screen.queryByText("GUESS THE SONG!")).not.toBeInTheDocument();
});

test("stops its timers when it is removed", () => {
  const { unmount } = renderGame();
  startSong("Halo");
  unmount();
  expect(jest.getTimerCount()).toBe(0);
});
