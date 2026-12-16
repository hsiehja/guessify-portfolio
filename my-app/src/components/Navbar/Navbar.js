import React from "react";
import { Link, useLocation } from "react-router-dom";
import authenticate from "../Login";
import { useUser } from "../userContext";
import "./Navbar.css";

const PAGES = [
  { path: "/how-to-play", label: "HOW TO PLAY" },
  { path: "/about", label: "ABOUT" },
  { path: "/leaderboard", label: "LEADERBOARD" },
];

// Pages with a running game pass `onNavClick(event, path)`, so they can ask for
// confirmation before the player leaves.
const Navbar = ({ onNavClick = () => {} }) => {
  const { pathname } = useLocation();
  const { userId, userProfile } = useUser();
  const isLandingPage = pathname === "/";

  return (
    <nav className={`navbar ${isLandingPage ? "no-logo" : ""}`}>
      {!isLandingPage && (
        <Link to="/" className="nav-link" onClick={(e) => onNavClick(e, "/")}>
          <img src="/logo.png" alt="Guessify home" className="logo" />
        </Link>
      )}

      {PAGES.map(({ path, label }) => (
        <Link
          key={path}
          to={path}
          className={`nav-link ${pathname === path ? "nav-link-border" : ""}`}
          onClick={(e) => onNavClick(e, path)}
        >
          {label}
        </Link>
      ))}

      {userId ? (
        <Link
          to="/profile"
          className="nav-link profile-link"
          onClick={(e) => onNavClick(e, "/profile")}
        >
          <img
            src={userProfile?.profileImage || "/logo192.png"}
            alt="Profile"
            className="nav-profile-pic"
          />
        </Link>
      ) : (
        <button
          onClick={() => authenticate("profile")}
          className="nav-link nav-login-button profile-link"
        >
          LOGIN
        </button>
      )}
    </nav>
  );
};

export default Navbar;
