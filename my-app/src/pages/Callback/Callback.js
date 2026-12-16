import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import "../../global.css";
import { useUser } from "../../components/userContext";
import { completeLogin, saveTokens } from "../../utils/spotifyAuth";
import { fetchSpotifyProfile } from "../../utils/spotifyProfile";

// Creates or updates the player's public profile. Spotify tokens and email are
// deliberately left out, because other players can read these documents.
const saveProfile = async ({ id, ...profile }) => {
  const userRef = doc(db, "users", id);
  const existing = (await getDoc(userRef)).data();

  const savedProfile = {
    ...profile,
    obscurity: profile.obscurity ?? existing?.obscurity ?? 0,
  };
  await setDoc(
    userRef,
    {
      ...savedProfile,
      spotifyId: id,
      createdAt: existing?.createdAt || Date.now(),
    },
    { merge: true }
  );
  return savedProfile;
};

const Callback = () => {
  const [error, setError] = useState("");
  const { setUserId, setUserProfile } = useUser();
  const navigate = useNavigate();
  const hasStarted = useRef(false);

  useEffect(() => {
    // The authorization code can only be used once
    if (hasStarted.current) return;
    hasStarted.current = true;

    const finishLogin = async () => {
      try {
        const { tokens, nextPage } = await completeLogin(window.location.search);
        const spotifyProfile = await fetchSpotifyProfile(tokens.accessToken);
        const savedProfile = await saveProfile(spotifyProfile);

        saveTokens(tokens);
        setUserId(spotifyProfile.id);
        setUserProfile(savedProfile);
        navigate(`/${nextPage}`, { replace: true });
      } catch (err) {
        console.error("Spotify login failed:", err.message);
        setError(err.message);
      }
    };

    finishLogin();
  }, [setUserId, setUserProfile, navigate]);

  return (
    <div className="overlay-panel">
      {error ? (
        <div role="alert">
          <h2 className="overlay-title">Could not log in with Spotify</h2>
          <p>{error}</p>
          <Link to="/" className="nav-link">
            BACK TO HOME
          </Link>
        </div>
      ) : (
        <h2 className="overlay-title">Connecting to Spotify...</h2>
      )}
    </div>
  );
};

export default Callback;
