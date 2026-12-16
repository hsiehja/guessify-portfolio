import React, { useState } from "react";
import "./BonusPointsPopup.css";

// Upper half of the screen, to the left or right of the game panel
const randomPosition = () => {
  const left = Math.random() * 15 + (Math.random() < 0.5 ? 20 : 65);
  return { top: `${Math.random() * 40 + 10}%`, left: `${left}%` };
};

const BonusPointsPopup = ({ points }) => {
  const [position] = useState(randomPosition);

  return (
    <div className="bonus-points-popup" style={position}>
      <p>Bonus Points!</p>
      <p className="bonus-points">+{points}</p>
    </div>
  );
};

export default BonusPointsPopup;
