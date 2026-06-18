import { useState, useCallback } from "react";
import { useHandTracking } from "./hooks/useHandTracking";
import VoxelWorld from "./components/VoxelWorld";
import { CHALLENGES } from "./data/challenges";
import "./App.css";

export default function App() {
  const { videoRef, pinchPoint, isPinching, pinchEvent, fistEvent, clearEvent, ready } =
    useHandTracking();

  const [mode, setMode] = useState("free"); // "free" | "challenge"
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [progress, setProgress] = useState({ filled: 0, total: 0 });

  const activeChallenge = mode === "challenge" ? CHALLENGES[challengeIdx] : null;

  const handleProgressChange = useCallback((filled, total) => {
    setProgress({ filled, total });
  }, []);

  const nextChallenge = () => {
    setChallengeIdx((i) => (i + 1) % CHALLENGES.length);
  };

  return (
    <div className="app-container">
      <div className="mode-bar">
        <button
          className={mode === "free" ? "mode-btn active" : "mode-btn"}
          onClick={() => setMode("free")}
        >
          Free build
        </button>
        <button
          className={mode === "challenge" ? "mode-btn active" : "mode-btn"}
          onClick={() => setMode("challenge")}
        >
          Challenge
        </button>

        {mode === "challenge" && (
          <div className="challenge-info">
            <span className="challenge-name">{activeChallenge.name}</span>
            <span className="challenge-progress">
              {progress.filled}/{progress.total} blok
            </span>
            {progress.filled === progress.total && progress.total > 0 && (
              <span className="challenge-done">Selesai! 🎉</span>
            )}
            <button className="next-btn" onClick={nextChallenge}>
              Ganti bentuk
            </button>
          </div>
        )}
      </div>

      <div className="webcam-wrapper">
        <video ref={videoRef} className="webcam-feed" playsInline muted />
        {!ready && <div className="loading-badge">Menyalakan kamera...</div>}
        {isPinching && <div className="pinch-badge">Pinch terdeteksi</div>}
      </div>

      <div className="gesture-hint">
        <span>🤏 Pinch = tambah blok</span>
        <span>✊ Kepal = hapus blok terdekat</span>
        <span>🖐️ Telapak terbuka = hapus semua</span>
      </div>

      <div className="scene-wrapper">
        <VoxelWorld
          pinchEvent={pinchEvent}
          pinchPoint={pinchPoint}
          isPinching={isPinching}
          fistEvent={fistEvent}
          clearEvent={clearEvent}
          challenge={activeChallenge}
          onProgressChange={handleProgressChange}
        />
      </div>
    </div>
  );
}