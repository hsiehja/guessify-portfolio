import { DEFAULT_GENRE, GENRE_PLAYLISTS } from "../config/genres";
import { getValidAccessToken } from "./spotifyAuth";

const tracksByGenre = new Map(); // avoids refetching the playlist every round

export const getPlayableTracks = (items = []) =>
  items
    .map((entry) => entry.item)
    .filter(
      (item) =>
        item?.uri &&
        item.type === "track" &&
        !item.is_local &&
        item.is_playable !== false
    )
    .map((track) => ({
      uri: track.uri,
      name: track.name,
      artist: (track.artists || []).map((a) => a.name).join(", "),
    }));

// Prefers songs that have not been played yet; starts over once all have been
export const pickRandomTrack = (tracks, playedUris = new Set()) => {
  const unplayed = tracks.filter((track) => !playedUris.has(track.uri));
  const pool = unplayed.length > 0 ? unplayed : tracks;
  return pool[Math.floor(Math.random() * pool.length)];
};

const describeError = (status) => {
  if (status === 401) return "Your Spotify session expired. Please log in again.";
  if (status === 429) return "Spotify is limiting requests. Please try again later.";
  return "Could not load songs for this genre from Spotify.";
};

// Throws an Error whose message can be shown to the player
export const fetchGenreTracks = async (genre) => {
  const key = GENRE_PLAYLISTS[genre] ? genre : DEFAULT_GENRE;
  if (tracksByGenre.has(key)) return tracksByGenre.get(key);

  const token = await getValidAccessToken();
  if (!token) throw new Error(describeError(401));

  const response = await fetch(
    `https://api.spotify.com/v1/playlists/${GENRE_PLAYLISTS[key]}/items`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!response.ok) throw new Error(describeError(response.status));

  const tracks = getPlayableTracks((await response.json()).items);
  if (tracks.length === 0) throw new Error("This genre has no playable songs.");

  tracksByGenre.set(key, tracks);
  return tracks;
};
