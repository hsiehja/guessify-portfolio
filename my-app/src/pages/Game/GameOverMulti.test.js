import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import GameOverMulti from "./GameOverMulti";

jest.mock("../../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore");
jest.mock("../../components/userContext", () => ({
  useUser: () => ({ userId: "ben", userProfile: null }),
}));

const openResults = (firestoreDocs) => {
  doc.mockImplementation((_, collection, id) => `${collection}/${id}`);
  getDoc.mockImplementation(async (path) => ({ data: () => firestoreDocs[path] }));
  render(
    <MemoryRouter initialEntries={["/game/gameover-multi/ROOM1"]}>
      <Routes>
        <Route path="/game/gameover-multi/:roomCode" element={<GameOverMulti />} />
      </Routes>
    </MemoryRouter>
  );
};

test("ranks the players and names everyone who missed the most", async () => {
  openResults({
    "gamesMulti/ROOM1": {
      genre: "POP",
      quickestGuesser: "Ana",
      fastestGuessedSong: "Halo by Someone",
      players: [
        { userId: "ben", score: 800, missedCount: 2 },
        { userId: "ana", score: 1800, missedCount: 0 },
        { userId: "cam", score: 400, missedCount: 2 },
      ],
    },
    "users/ana": { displayName: "Ana Lee" },
    "users/ben": { displayName: "Ben Cho" },
  });

  expect(await screen.findByText("YOU CAME SECOND FOR POP!")).toBeInTheDocument();
  expect(await screen.findByText("Ben, Anon (2 misses)")).toBeInTheDocument();
  expect(screen.getByText("Halo by Someone")).toBeInTheDocument();
  const scores = screen.getAllByText(/^(1800|800|400)$/).map((e) => e.textContent);
  expect(scores).toEqual(["1800", "800", "400"]);
});

test("says so when the room has no saved game", async () => {
  openResults({});
  expect(
    await screen.findByText("NO RESULTS FOUND FOR THIS ROOM")
  ).toBeInTheDocument();
});
