import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import io from "socket.io-client";
import { getDoc } from "firebase/firestore";
import PlayGameMulti from "./PlayGameMulti";
import { fetchGenreTracks, pickRandomTrack } from "../../utils/spotifyTracks";

let mockPlayback; // the props PlayGameMulti last gave to WebPlayback
let socket;

jest.mock("../../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore");
jest.mock("socket.io-client");
jest.mock("../../utils/spotifyTracks");
jest.mock("../GameContext", () => ({ useGameContext: () => ({ gameGenre: "" }) }));
jest.mock("../userContext", () => ({
  useUser: () => ({ userId: "ana", userProfile: null }),
}));
jest.mock("../WebPlayback/WebPlayback", () => (props) => {
  mockPlayback = props;
  return null;
});

const receive = (event, ...args) =>
  act(async () => socket.listeners[event](...args));
const sent = (event) =>
  socket.emit.mock.calls.filter(([name]) => name === event).map(([, data]) => data);

beforeEach(() => {
  socket = {
    listeners: {},
    on: (event, handler) => {
      socket.listeners[event] = handler;
    },
    emit: jest.fn(),
    disconnect: jest.fn(),
  };
  io.mockReturnValue(socket);
  getDoc.mockResolvedValue({ data: () => ({ displayName: "Ana Lee" }) });
  fetchGenreTracks.mockResolvedValue([{ uri: "uri:1" }]);
  pickRandomTrack.mockReturnValue({ uri: "uri:1" });
});

// Joins a room with two players, then answers the server's "joinRoom" reply
const joinGame = async ({ hostId }) => {
  render(
    <MemoryRouter initialEntries={["/game/play-multiplayer/ROOM1"]}>
      <Routes>
        <Route path="/game/play-multiplayer/:roomCode" element={<PlayGameMulti />} />
      </Routes>
    </MemoryRouter>
  );
  await receive("connect");
  const reply = socket.emit.mock.calls.find(([name]) => name === "joinRoom")[2];
  await act(async () =>
    reply([{ userId: "ana" }, { userId: "ben" }], hostId, true, 0, "ROCK")
  );
};

const startRound = async (name) => {
  await receive("playSongUri", `uri:${name}`);
  act(() => mockPlayback.onTrackChange({ name, artist: "Someone" }));
};

const guess = (text) => {
  const input = screen.getByLabelText("Song title");
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input);
};

test("only the host can start songs, using the room's genre", async () => {
  await joinGame({ hostId: "ana" });
  fireEvent.click(screen.getByText("Start Song"));
  await waitFor(() =>
    expect(sent("playSongUri")).toEqual([{ roomCode: "ROOM1", uri: "uri:1" }])
  );
  expect(fetchGenreTracks).toHaveBeenCalledWith("ROCK");
});

test("other players have no host controls until they become the host", async () => {
  await joinGame({ hostId: "ben" });
  expect(screen.queryByText("Start Song")).not.toBeInTheDocument();
  await receive("hostChanged", "ana");
  expect(screen.getByText("Start Song")).toBeInTheDocument();
});

test("a correct guess is shared and scores only once", async () => {
  await joinGame({ hostId: "ben" });
  await startRound("Halo");
  guess("halo");
  guess("halo");
  expect(screen.getByText("Score: 1000")).toBeInTheDocument();
  expect(sent("updateScore")).toHaveLength(1);
  expect(sent("playerGuessed")[0]).toMatchObject({ userId: "ana", isCorrect: true });
});

test("the previous answer does not count while the next song loads", async () => {
  await joinGame({ hostId: "ben" });
  await startRound("Halo");
  await receive("playSongUri", "uri:next");
  guess("halo");
  expect(sent("updateScore")).toHaveLength(0);
});

test("the host reports missed players once per round", async () => {
  await joinGame({ hostId: "ana" });
  await startRound("Halo");
  await receive("playerGuessed", { userId: "ben", guess: "!", isCorrect: true });

  fireEvent.click(screen.getByText("Next Song"));
  await waitFor(() => expect(sent("playSongUri")).toHaveLength(1));
  fireEvent.click(screen.getByText("Next Song"));
  await waitFor(() => expect(sent("playSongUri")).toHaveLength(2));
  expect(sent("roundEnded")).toEqual([{ roomCode: "ROOM1", missedUserIds: ["ana"] }]);
});

test("the server ends the game for everyone", async () => {
  await joinGame({ hostId: "ben" });
  await receive("gameOver");
  expect(screen.getByText("VIEW RESULTS")).toBeInTheDocument();
  expect(mockPlayback.paused).toBe(true);
});
