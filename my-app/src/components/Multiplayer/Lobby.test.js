import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { io } from "socket.io-client";
import { doc, getDoc, setDoc } from "firebase/firestore";
import Lobby from "./Lobby";

let mockGameGenre;
let socket;

jest.mock("../../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore");
jest.mock("socket.io-client");
jest.mock("../GameContext", () => ({
  useGameContext: () => ({ gameGenre: mockGameGenre }),
}));
jest.mock("../userContext", () => ({
  useUser: () => ({ userId: "ana", userProfile: null }),
}));

const firestoreDocs = {
  "users/ana": { displayName: "Ana Lee" },
  "users/ben": { displayName: "Ben Cho" },
  "gamesMulti/ROOM1": { genre: "JAZZ" },
};
const players = [{ userId: "ana" }, { userId: "ben" }];

const receive = (event, ...args) =>
  act(async () => socket.listeners[event](...args));
const sent = (event) =>
  socket.emit.mock.calls.filter(([name]) => name === event).map(([, data]) => data);

beforeEach(() => {
  mockGameGenre = "";
  socket = {
    listeners: {},
    on: (event, handler) => {
      socket.listeners[event] = handler;
    },
    emit: jest.fn(),
    disconnect: jest.fn(),
  };
  io.mockReturnValue(socket);
  doc.mockImplementation((_, collection, id) => `${collection}/${id}`);
  getDoc.mockImplementation(async (path) => ({ data: () => firestoreDocs[path] }));
  setDoc.mockReset().mockResolvedValue();
});

const joinLobby = async ({ hostId, gameStarted = false }) => {
  render(
    <MemoryRouter initialEntries={["/game/lobby/ROOM1"]}>
      <Routes>
        <Route path="/game/lobby/:roomCode" element={<Lobby />} />
        <Route path="/game/play-multiplayer/:roomCode" element="GAME PAGE" />
      </Routes>
    </MemoryRouter>
  );
  await receive("connect");
  const reply = socket.emit.mock.calls.find(([name]) => name === "joinRoom")[2];
  await act(async () => reply(players, hostId, gameStarted));
};

test("shows the players and the saved genre, with no start button for guests", async () => {
  await joinLobby({ hostId: "ben" });
  expect(screen.getByText("2/6 PLAYERS JOINED")).toBeInTheDocument();
  expect(screen.getByText("Ana")).toBeInTheDocument();
  expect(screen.getByText("Ben")).toBeInTheDocument();
  expect(screen.getByText("JAZZ")).toBeInTheDocument();
  expect(screen.queryByText("START")).not.toBeInTheDocument();
});

test("the host shares and saves the genre they picked", async () => {
  mockGameGenre = "ROCK";
  await joinLobby({ hostId: "ana" });
  expect(sent("updateGenre")).toEqual([{ roomCode: "ROOM1", genre: "ROCK" }]);
  expect(setDoc).toHaveBeenCalledWith(
    "gamesMulti/ROOM1",
    { genre: "ROCK" },
    { merge: true }
  );
});

test("a host who refreshed the page keeps the saved genre", async () => {
  await joinLobby({ hostId: "ana" });
  expect(sent("updateGenre")).toHaveLength(0);
  expect(setDoc).not.toHaveBeenCalled();
});

test("starting a game tells the server and saves the player names", async () => {
  await joinLobby({ hostId: "ana" });
  fireEvent.click(screen.getByText("START"));
  await waitFor(() =>
    expect(sent("startGame")).toEqual([{ roomCode: "ROOM1", genre: "JAZZ" }])
  );
  expect(setDoc.mock.calls[0][1]).toMatchObject({
    genre: "JAZZ",
    status: "in-progress",
    players: [
      { userId: "ana", firstName: "Ana", score: null },
      { userId: "ben", firstName: "Ben", score: null },
    ],
  });

  await receive("gameStarted");
  expect(screen.getByText("GAME PAGE")).toBeInTheDocument();
});

test("a player who joins late goes straight to the game", async () => {
  await joinLobby({ hostId: "ben", gameStarted: true });
  expect(screen.getByText("GAME PAGE")).toBeInTheDocument();
});
