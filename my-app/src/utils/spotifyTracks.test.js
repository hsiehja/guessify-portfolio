import { GENRE_PLAYLISTS } from "../config/genres";
import { getPlayableTracks, pickRandomTrack } from "./spotifyTracks";

const item = (overrides) => ({
  item: {
    uri: "spotify:track:1",
    type: "track",
    name: "Halo",
    artists: [{ name: "Beyoncé" }],
    ...overrides,
  },
});

test("every genre has its own playlist", () => {
  const ids = Object.values(GENRE_PLAYLISTS);
  ids.forEach((id) => expect(id).toMatch(/^[A-Za-z0-9]{22}$/));
  expect(new Set(ids).size).toBe(ids.length);
});

test("keeps only songs that can be played", () => {
  const tracks = getPlayableTracks([
    item(),
    item({ type: "episode" }),
    item({ is_local: true }),
    item({ is_playable: false }),
    { item: null },
  ]);
  expect(tracks).toEqual([
    { uri: "spotify:track:1", name: "Halo", artist: "Beyoncé" },
  ]);
});

test("does not repeat a song until all have been played", () => {
  const tracks = [{ uri: "a" }, { uri: "b" }];
  expect(pickRandomTrack(tracks, new Set(["a"]))).toEqual({ uri: "b" });
  expect(tracks).toContain(pickRandomTrack(tracks, new Set(["a", "b"])));
});
