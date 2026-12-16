import { fetchSpotifyProfile } from "./spotifyProfile";

const respondWith = (routes) => {
  global.fetch = jest.fn(async (url) => {
    const key = Object.keys(routes).find((path) => url.includes(path));
    const [status, body] = routes[key] || [404, {}];
    return { ok: status === 200, status, json: async () => body };
  });
};

test("still logs in when Spotify leaves out the optional data", async () => {
  respondWith({
    "/me/top/artists": [200, { items: [{ name: "Adele" }] }],
    "/me/top/tracks": [403, {}],
    "/me/player": [500, {}],
    "/v1/me": [200, { id: "ana", display_name: null }],
  });
  expect(await fetchSpotifyProfile("token")).toEqual({
    id: "ana",
    displayName: "ana",
    profileImage: null,
    topGenre: "Unknown",
    topArtist: "Adele",
    topSongs: [],
    songCount: 0,
    obscurity: null,
  });
});

test("calculates the listening stats", async () => {
  const yesterday = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  respondWith({
    "/me/top/artists": [
      200,
      {
        items: [
          { name: "A", genres: ["pop", "soul"], popularity: 90 },
          { name: "B", genres: ["soul"], popularity: 70 },
        ],
      },
    ],
    "/me/top/tracks": [200, { items: [{ name: "Halo" }] }],
    "/me/player": [
      200,
      {
        items: [
          { played_at: new Date().toISOString() },
          { played_at: yesterday },
        ],
        next: "https://api.spotify.com/v1/me/player/older",
      },
    ],
    "/v1/me": [200, { id: "ana", display_name: "Ana", images: [{ url: "pic" }] }],
  });
  expect(await fetchSpotifyProfile("token")).toMatchObject({
    profileImage: "pic",
    topGenre: "soul",
    topSongs: ["Halo"],
    songCount: 1,
    obscurity: 20,
  });
});

test("explains when the account is not on the app's user list", async () => {
  respondWith({ "/v1/me": [403, {}] });
  await expect(fetchSpotifyProfile("token")).rejects.toThrow(/does not have access/);
});
