import React, { useEffect, useRef, useState } from "react";
import { useGameContext } from "../GameContext";
import { useUser } from "../userContext";
import { getValidAccessToken } from "../../utils/spotifyAuth";
import { loadSpotifySdk } from "../../utils/spotifyPlayer";
import { fetchGenreTracks, pickRandomTrack } from "../../utils/spotifyTracks";

const SESSION_EXPIRED = "Your Spotify session expired. Please log in again.";
const PREMIUM_REQUIRED =
  "Spotify refused playback. A Premium account is required.";

// Messages for the SDK's error events
const PLAYER_ERRORS = {
  initialization_error: "This browser cannot play Spotify songs.",
  authentication_error: SESSION_EXPIRED,
  account_error: PREMIUM_REQUIRED,
  playback_error: "Spotify could not play this song.",
};

const describePlayError = (status) => {
  if (status === 401) return SESSION_EXPIRED;
  if (status === 403) return PREMIUM_REQUIRED;
  return "Could not start the song on Spotify.";
};

const playOnDevice = async (uri, deviceId) => {
  const token = await getValidAccessToken();
  if (!token) throw new Error(SESSION_EXPIRED);

  const response = await fetch(
    `https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`,
    {
      method: "PUT",
      body: JSON.stringify({ uris: [uri] }),
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  if (!response.ok) throw new Error(describePlayError(response.status));
};

// Plays songs in the browser through the Spotify Web Playback SDK.
// Single player: picks a random song whenever `nextSongTrigger` changes.
// Multiplayer: plays `trackUriFromHost`.
function WebPlayback({
  trackUriFromHost,
  nextSongTrigger,
  onSongStarted,
  onTrackChange,
  showAnswer,
  paused,
  volume = 50,
}) {
  const { gameGenre } = useGameContext();
  const { userId } = useUser();

  const [player, setPlayer] = useState(null);
  const [deviceId, setDeviceId] = useState(null);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [error, setError] = useState(null); // { message, retry }
  const [attempt, setAttempt] = useState(0);

  // SDK listeners and requests outlive a render, so they read the latest
  // callbacks from here
  const callbacks = useRef({});
  useEffect(() => {
    callbacks.current = { onSongStarted, onTrackChange };
  });

  const playedUris = useRef(new Set());
  const startedSong = useRef(null); // the request that is already playing
  const currentUri = useRef(null);
  const previousUri = useRef(null);

  // Connect the player, and disconnect it when leaving the game
  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    let newPlayer = null;

    const showError = (message) => {
      if (!cancelled) setError({ message });
    };

    const connect = async () => {
      if (!(await getValidAccessToken())) throw new Error(SESSION_EXPIRED);
      const Spotify = await loadSpotifySdk();
      if (cancelled) return;

      newPlayer = new Spotify.Player({
        name: "Guessify Web Player",
        // The SDK asks again whenever its token expires
        getOAuthToken: async (cb) => {
          const token = await getValidAccessToken();
          if (token) cb(token);
        },
        volume: 0.5,
      });

      newPlayer.addListener("ready", ({ device_id }) => setDeviceId(device_id));
      newPlayer.addListener("not_ready", () => setDeviceId(null));
      Object.entries(PLAYER_ERRORS).forEach(([event, message]) =>
        newPlayer.addListener(event, () => showError(message))
      );
      newPlayer.addListener("autoplay_failed", () =>
        setError({ message: "Your browser blocked playback.", retry: "resume" })
      );
      newPlayer.addListener("player_state_changed", (state) => {
        const track = state?.track_window?.current_track;
        // The previous song can still send updates after a new one is requested
        if (!track || track.uri === previousUri.current) return;
        currentUri.current = track.uri;
        setCurrentTrack(track);
        callbacks.current.onTrackChange?.({
          name: track.name,
          artist: track.artists.map((a) => a.name).join(", "),
        });
      });

      setPlayer(newPlayer);
      await newPlayer.connect();
    };

    connect().catch((err) => showError(err.message));

    return () => {
      cancelled = true;
      newPlayer?.disconnect();
    };
  }, [userId]);

  // Start the requested song
  useEffect(() => {
    if (!deviceId) return undefined;
    if (!trackUriFromHost && nextSongTrigger === undefined) return undefined;

    // Do not start a second song if the device reconnects mid-round
    const request = trackUriFromHost || `round-${nextSongTrigger}`;
    if (startedSong.current === request) return undefined;
    let cancelled = false;

    const start = async () => {
      let track = { uri: trackUriFromHost };
      if (!trackUriFromHost) {
        const tracks = await fetchGenreTracks(gameGenre);
        track = pickRandomTrack(tracks, playedUris.current);
      }
      if (cancelled) return;

      previousUri.current =
        currentUri.current === track.uri ? null : currentUri.current;
      await playOnDevice(track.uri, deviceId);
      if (cancelled) return;

      startedSong.current = request;
      playedUris.current.add(track.uri);
      setError(null);
      callbacks.current.onSongStarted?.(track);
    };

    start().catch((err) => {
      if (!cancelled) setError({ message: err.message, retry: "start" });
    });

    return () => {
      cancelled = true;
    };
  }, [deviceId, trackUriFromHost, nextSongTrigger, gameGenre, attempt]);

  useEffect(() => {
    player?.setVolume(volume / 100).catch(() => {});
  }, [player, volume]);

  useEffect(() => {
    if (paused) player?.pause().catch(() => {});
  }, [player, paused]);

  const handleRetry = () => {
    const { retry } = error;
    setError(null);
    player?.activateElement?.();
    if (retry === "resume") {
      player?.resume().catch(() => {});
    } else {
      setAttempt((prev) => prev + 1);
    }
  };

  const coverUrl = currentTrack?.album?.images?.[0]?.url;

  return (
    <div>
      {coverUrl && (
        <img
          src={coverUrl}
          alt="Album cover"
          style={{
            width: 150,
            height: 150,
            margin: 15,
            filter: showAnswer ? "none" : "blur(10px)",
            transition: "filter 0.3s ease-in-out",
          }}
        />
      )}
      {error ? (
        <div role="alert">
          <p>{error.message}</p>
          {error.retry && (
            <button className="skip-song-button" onClick={handleRetry}>
              Try Again
            </button>
          )}
        </div>
      ) : (
        !coverUrl && <div>Loading song...</div>
      )}
    </div>
  );
}

export default WebPlayback;
