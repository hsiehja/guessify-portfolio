const API = "https://api.spotify.com/v1";

const getStartOfToday = () => new Date().setHours(0, 0, 0, 0);

const mostCommon = (values) => {
  const counts = new Map();
  values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

// Recently played is newest first, so stop at the first page that reaches
// yesterday
const countSongsToday = async (get) => {
  const startOfToday = getStartOfToday();
  const isToday = (item) => new Date(item.played_at).getTime() >= startOfToday;

  let count = 0;
  let url = `${API}/me/player/recently-played?limit=50`;
  while (url) {
    const page = await get(url);
    const items = page?.items || [];
    const playedToday = items.filter(isToday);
    count += playedToday.length;
    url = playedToday.length === items.length ? page?.next : null;
  }
  return count;
};

// Loads the player's Spotify profile and listening stats. Only the profile is
// required: a stat Spotify does not return falls back to a default.
export const fetchSpotifyProfile = async (accessToken) => {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const get = async (url) => {
    const response = await fetch(url, { headers });
    return response.ok ? response.json() : null;
  };

  const profileResponse = await fetch(`${API}/me`, { headers });
  if (profileResponse.status === 403) {
    throw new Error("This Spotify account does not have access to Guessify yet.");
  }
  if (!profileResponse.ok) {
    throw new Error("Failed to fetch Spotify user profile.");
  }
  const user = await profileResponse.json();

  const [topArtists, topTracks, songCount] = await Promise.all([
    get(`${API}/me/top/artists?limit=5`),
    get(`${API}/me/top/tracks?limit=5`),
    countSongsToday(get),
  ]);
  const artists = topArtists?.items || [];
  const tracks = topTracks?.items || [];

  // Spotify no longer returns popularity to every app
  const popularities = artists
    .map((artist) => artist.popularity)
    .filter(Number.isFinite);
  const obscurity =
    popularities.length > 0
      ? Math.round(
          100 - popularities.reduce((sum, p) => sum + p, 0) / popularities.length
        )
      : null;

  return {
    id: user.id,
    displayName: user.display_name || user.id,
    profileImage:
      user.images?.[0]?.url || tracks[0]?.album?.images?.[0]?.url || null,
    topGenre: mostCommon(artists.flatMap((a) => a.genres || [])) || "Unknown",
    topArtist: artists[0]?.name || "Unknown",
    topSongs: tracks.map((track) => track.name),
    songCount,
    obscurity, // null when Spotify gives no popularity data
  };
};
