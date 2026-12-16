import React, { useRef } from "react";

const VolumeControl = ({ volume, onChange }) => {
  const volumeBeforeMute = useRef(50);

  const toggleMute = () => {
    if (volume > 0) {
      volumeBeforeMute.current = volume;
      onChange(0);
    } else {
      onChange(volumeBeforeMute.current);
    }
  };

  return (
    <div className="audio-controls">
      <button
        type="button"
        onClick={toggleMute}
        aria-label={volume > 0 ? "Mute" : "Unmute"}
      >
        {volume > 0 ? "🔈" : "🔇"}
      </button>
      <input
        type="range"
        min="0"
        max="100"
        value={volume}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label="Volume"
      />
    </div>
  );
};

export default VolumeControl;
