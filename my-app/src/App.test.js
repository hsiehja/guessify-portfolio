import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import App from "./App";
import { UserProvider } from "./components/userContext";
import { completeLogin } from "./utils/spotifyAuth";
import { fetchSpotifyProfile } from "./utils/spotifyProfile";

jest.mock("./firebase", () => ({ db: {} }));
jest.mock("firebase/firestore");
jest.mock("./utils/spotifyProfile");
jest.mock("./utils/spotifyAuth", () => ({
  ...jest.requireActual("./utils/spotifyAuth"),
  completeLogin: jest.fn(),
}));

const tokens = { accessToken: "a", refreshToken: "r", expiresAt: Date.now() + 1e6 };

const openPage = (path) =>
  render(
    <UserProvider>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </UserProvider>
  );

const logIn = () => {
  localStorage.setItem("spotifyTokens", JSON.stringify(tokens));
  localStorage.setItem("userId", "ana");
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  doc.mockReturnValue({});
  getDoc.mockResolvedValue({ exists: () => false, data: () => undefined });
  getDocs.mockResolvedValue({ docs: [], forEach: () => {} });
  setDoc.mockResolvedValue();
});

test("the home page offers to play and to log in", () => {
  openPage("/");
  expect(screen.getByText("PLAY")).toBeInTheDocument();
  expect(screen.getByText("LOGIN")).toBeInTheDocument();
});

test("the game asks for a login first", () => {
  openPage("/game");
  expect(screen.getByText("LOG IN WITH SPOTIFY TO PLAY")).toBeInTheDocument();
});

test("a logged-in player can choose a genre, with a single navbar", async () => {
  logIn();
  openPage("/game");
  expect(screen.getAllByRole("navigation")).toHaveLength(1);
  fireEvent.click(screen.getByText("SINGLEPLAYER"));
  expect(await screen.findAllByText(/HIGH SCORE: ---/)).toHaveLength(12);
});

test("the leaderboard does not claim that a guest is at the top", async () => {
  openPage("/leaderboard");
  expect(await screen.findByText("LOG IN TO SEE YOUR RANK!")).toBeInTheDocument();
});

test("the login callback saves the profile without tokens or email", async () => {
  completeLogin.mockResolvedValue({ tokens, nextPage: "profile" });
  fetchSpotifyProfile.mockResolvedValue({
    id: "ana",
    displayName: "Ana",
    obscurity: null,
  });
  openPage("/callback");
  await waitFor(() => expect(localStorage.getItem("userId")).toBe("ana"));

  const saved = setDoc.mock.calls[0][1];
  expect(saved).toMatchObject({ spotifyId: "ana", obscurity: 0 });
  ["accessToken", "refreshToken", "email"].forEach((field) =>
    expect(saved).not.toHaveProperty(field)
  );
  expect(JSON.parse(localStorage.getItem("spotifyTokens"))).toEqual(tokens);
  expect(await screen.findByText("PROFILE")).toBeInTheDocument();
});

test("a failed login shows why and keeps the player logged out", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  completeLogin.mockRejectedValue(new Error("access_denied"));
  openPage("/callback");
  expect(await screen.findByText("access_denied")).toBeInTheDocument();
  expect(localStorage.getItem("spotifyTokens")).toBeNull();
});

test("logging out clears the Spotify session", async () => {
  logIn();
  openPage("/profile");
  jest.spyOn(console, "error").mockImplementation(() => {}); // jsdom cannot navigate
  fireEvent.click(await screen.findByText("LOGOUT"));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 200)));
  expect(localStorage.getItem("spotifyTokens")).toBeNull();
  expect(localStorage.getItem("userId")).toBeNull();
});
