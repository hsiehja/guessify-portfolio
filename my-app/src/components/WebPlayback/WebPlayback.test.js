import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import WebPlayback from "./WebPlayback";
import { getValidAccessToken } from "../../utils/spotifyAuth";
import { loadSpotifySdk } from "../../utils/spotifyPlayer";
import { fetchGenreTracks, pickRandomTrack } from "../../utils/spotifyTracks";

jest.mock("../../utils/spotifyAuth");
jest.mock("../../utils/spotifyPlayer");
jest.mock("../../utils/spotifyTracks");
jest.mock("../GameContext", () => ({
  useGameContext: () => ({ gameGenre: "POP" }),
}));
jest.mock("../userContext", () => ({ useUser: () => ({ userId: "ana" }) }));

const halo = { uri: "uri:halo", name: "Halo", artist: "Beyoncé" };
let listeners;
let player;

const fire = (event, data) => act(async () => listeners[event](data));
const sdkState = (uri, name) => ({
  track_window: {
    current_track: { uri, name, artists: [{ name: "X" }], album: { images: [] } },
  },
});

beforeEach(() => {
  listeners = {};
  player = {
    addListener: (event, handler) => {
      listeners[event] = handler;
    },
    connect: jest.fn().mockResolvedValue(true),
    disconnect: jest.fn(),
    setVolume: jest.fn().mockResolvedValue(),
    pause: jest.fn().mockResolvedValue(),
  };
  getValidAccessToken.mockResolvedValue("token");
  loadSpotifySdk.mockResolvedValue({
    Player: function Player() {
      return player;
    },
  });
  fetchGenreTracks.mockResolvedValue([halo]);
  pickRandomTrack.mockReturnValue(halo);
  global.fetch = jest.fn().mockResolvedValue({ ok: true });
});

const renderReady = async (props) => {
  const view = render(<WebPlayback {...props} />);
  await waitFor(() => expect(player.connect).toHaveBeenCalled());
  await fire("ready", { device_id: "device" });
  return view;
};

test("plays a song once the player is ready and reports which one", async () => {
  const onSongStarted = jest.fn();
  await renderReady({ nextSongTrigger: 0, onSongStarted });
  expect(onSongStarted).toHaveBeenCalledWith(halo);
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    uris: ["uri:halo"],
  });
});

test("a reconnecting device does not start another song in the same round", async () => {
  const onSongStarted = jest.fn();
  await renderReady({ nextSongTrigger: 0, onSongStarted });
  await fire("not_ready");
  await fire("ready", { device_id: "device" });
  expect(onSongStarted).toHaveBeenCalledTimes(1);
});

test("shows a playback failure and can try again", async () => {
  global.fetch.mockResolvedValueOnce({ ok: false, status: 404 });
  const onSongStarted = jest.fn();
  await renderReady({ nextSongTrigger: 0, onSongStarted });
  expect(screen.getByRole("alert")).toHaveTextContent("Could not start the song");
  expect(onSongStarted).not.toHaveBeenCalled();

  fireEvent.click(screen.getByText("Try Again"));
  await waitFor(() => expect(onSongStarted).toHaveBeenCalledTimes(1));
});

test("explains that Premium is required", async () => {
  await renderReady({ nextSongTrigger: 0 });
  await fire("account_error");
  expect(screen.getByRole("alert")).toHaveTextContent("Premium");
});

test("explains an expired session", async () => {
  getValidAccessToken.mockResolvedValue(null);
  render(<WebPlayback nextSongTrigger={0} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("log in again");
});

test("ignores late updates about the previous song", async () => {
  const onTrackChange = jest.fn();
  const { rerender } = await renderReady({ trackUriFromHost: "uri:1", onTrackChange });
  await fire("player_state_changed", sdkState("uri:1", "One"));
  rerender(<WebPlayback trackUriFromHost="uri:2" onTrackChange={onTrackChange} />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
  await fire("player_state_changed", sdkState("uri:1", "One"));
  await fire("player_state_changed", sdkState("uri:2", "Two"));
  expect(onTrackChange.mock.calls.map(([track]) => track.name)).toEqual(["One", "Two"]);
});

test("disconnects the player when leaving the game", async () => {
  const { unmount } = await renderReady({ nextSongTrigger: 0 });
  unmount();
  expect(player.disconnect).toHaveBeenCalled();
});
