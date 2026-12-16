import React, { createContext, useContext, useState, useEffect } from "react";
import { hasSpotifySession } from "../utils/spotifyAuth";

const UserContext = createContext(null);

export const UserProvider = ({ children }) => {
  // Without Spotify tokens nothing can play, so show the player as logged out
  const [userId, setUserId] = useState(() =>
    hasSpotifySession() ? localStorage.getItem("userId") : null
  );
  const [userProfile, setUserProfile] = useState(() => {
    if (!hasSpotifySession()) return null;
    const savedProfile = localStorage.getItem("userProfile");
    return savedProfile ? JSON.parse(savedProfile) : null;
  });

  useEffect(() => {
    if (userId) {
      localStorage.setItem("userId", userId);
    } else {
      localStorage.removeItem("userId");
    }
  }, [userId]);

  useEffect(() => {
    if (userProfile) {
      localStorage.setItem("userProfile", JSON.stringify(userProfile));
    } else {
      localStorage.removeItem("userProfile");
    }
  }, [userProfile]);

  return (
    <UserContext.Provider
      value={{ userId, setUserId, userProfile, setUserProfile }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);
