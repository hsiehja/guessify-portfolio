import React, { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase";
import Navbar from "../../components/Navbar/Navbar";
import PixelButton from "../../components/PixelButton/PixelButton";
import { useUser } from "../../components/userContext";
import { clearTokens } from "../../utils/spotifyAuth";
import PosterGenerator from "./PosterGenerator";
import "./Profile.css";

const DAY_MS = 24 * 60 * 60 * 1000;

const formatDaysSince = (timestamp) =>
  timestamp ? `${Math.floor((Date.now() - timestamp) / DAY_MS)} days` : "N/A";

const ProfileDetails = ({ profile }) => (
  <>
    {profile.profileImage && (
      <img src={profile.profileImage} alt="Profile" className="profile-pic" />
    )}
    <h3>{profile.displayName}</h3>

    <p className="info-title">TOP GENRES:</p>
    <p>{profile.topGenre}</p>

    <p className="info-title">OBSCURITY RATING:</p>
    <p>{profile.obscurity}%</p>

    <p className="info-title"># SONGS LISTENED TODAY:</p>
    <p>{profile.songCount}</p>

    <p className="info-title">DAYS SINCE JOINED:</p>
    <p>{formatDaysSince(profile.createdAt)}</p>
  </>
);

// Shows the stats saved at the last login; they are not refreshed from Spotify
const Profile = () => {
  const { userId, setUserId, setUserProfile } = useUser();
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState("Loading...");

  useEffect(() => {
    if (!userId) return;

    const loadProfile = async () => {
      const snapshot = await getDoc(doc(db, "users", userId));
      if (snapshot.exists()) {
        setProfile(snapshot.data());
      } else {
        setMessage("No profile found. Log in again to create one.");
      }
    };

    loadProfile().catch((err) => {
      console.error("Error loading profile:", err.message);
      setMessage("Could not load your profile.");
    });
  }, [userId]);

  const handleLogout = () => {
    clearTokens();
    setUserId(null);
    setUserProfile(null);
    window.location.href = "/";
  };

  return (
    <div className="profile-container">
      <Navbar />
      <div className="profile-overlays-wrapper">
        <div className="profile-panel">
          <div className="profile-overlay-panel">
            <h2 className="profile-title">PROFILE</h2>
            <div className="profile-content">
              {profile ? (
                <ProfileDetails profile={profile} />
              ) : (
                <p>{userId ? message : "Log in to see your profile."}</p>
              )}
            </div>
          </div>

          <div className="profile-button-wrapper">
            <div className="profile-button-container">
              <PixelButton
                className="profile-button"
                label="LOGOUT"
                onClick={handleLogout}
              />
            </div>
          </div>
        </div>

        <PosterGenerator profile={profile} />
      </div>
    </div>
  );
};

export default Profile;
