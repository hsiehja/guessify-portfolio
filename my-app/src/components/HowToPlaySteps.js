import React from "react";

const STEPS = [
  {
    icon: "/HTPIcons/HTP_listen.png",
    alt: "Listen to the song",
    text: "LISTEN TO THE SONG",
  },
  {
    icon: "/HTPIcons/HTP_guess.png",
    alt: "Guess the song name",
    text: "GUESS THE SONG NAME IN LIMITED TIME",
  },
  {
    icon: "/HTPIcons/HTP_point.png",
    alt: "Earn points",
    text: "EARN POINTS & LAND ON LEADERBOARD",
  },
];

// Shared by the How to Play page and the in-game overlay. The overlay's styles
// use the same class names with an "overlay-" prefix.
const HowToPlaySteps = ({ classPrefix = "" }) => (
  <>
    <h1 className={`${classPrefix}how-to-title`}>HOW TO PLAY</h1>
    <div className={`${classPrefix}how-to-icons-container`}>
      {STEPS.map(({ icon, alt, text }) => (
        <div key={icon} className={`${classPrefix}how-to-icon-box`}>
          <img src={icon} alt={alt} className={`${classPrefix}how-to-icon`} />
          <p className={`${classPrefix}how-to-description`}>{text}</p>
        </div>
      ))}
    </div>
  </>
);

export default HowToPlaySteps;
