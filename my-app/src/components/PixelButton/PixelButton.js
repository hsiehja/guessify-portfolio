import React, { useState } from "react";

const PRESS_MS = 120; // long enough to see the pressed image

// The pixel-art button. `className` supplies the size and position, because
// every page places the images and label differently. `busy` keeps the button
// pressed, and ignores clicks, while a slow action is running.
const PixelButton = ({ className, label, onClick, busy = false, disabled }) => {
  const [isPressed, setIsPressed] = useState(false);
  const showPressed = isPressed || busy;

  const handleClick = () => {
    if (showPressed) return;
    setIsPressed(true);
    setTimeout(() => {
      setIsPressed(false);
      onClick();
    }, PRESS_MS);
  };

  return (
    <button
      className={`${className} ${showPressed ? "clicked" : ""}`}
      onClick={handleClick}
      disabled={disabled}
    >
      {showPressed ? (
        <img
          className="clicked"
          src="/buttons/button_rectangle_onClick.png"
          alt=""
        />
      ) : (
        <>
          <img
            className="default"
            src="/buttons/button_rectangle_default.png"
            alt=""
          />
          <img
            className="hover"
            src="/buttons/button_rectangle_hover.png"
            alt=""
          />
        </>
      )}
      <span className={showPressed ? "clicked-text" : ""}>{label}</span>
    </button>
  );
};

export default PixelButton;
