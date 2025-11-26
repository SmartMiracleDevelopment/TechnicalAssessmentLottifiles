/**
 * Global Controls Component
 * 
 * Provides unified controls for managing all players simultaneously:
 * - Play/Pause/Stop all animations
 * - Seek to a specific position across all players
 * - Set global playback speed
 * - Toggle global looping
 * 
 * Controls are disabled when no file is loaded.
 */

import { memo } from "react";
import type { GlobalPlaybackContext, GlobalPlaybackEvent } from "../machines/globalPlaybackMachine";
import styles from "./GlobalControls.module.css";

interface GlobalControlsProps {
  /** Current state context from the global machine */
  context: GlobalPlaybackContext;
  
  /** Send function for dispatching events to the global machine */
  send: (event: GlobalPlaybackEvent) => void;
  
  /** Whether the machine is in loading state */
  isLoading: boolean;
}

/**
 * Speed options for the playback speed selector.
 */
const SPEED_OPTIONS = [
  { value: 0.25, label: "0.25x" },
  { value: 0.5, label: "0.5x" },
  { value: 0.75, label: "0.75x" },
  { value: 1, label: "1x" },
  { value: 1.5, label: "1.5x" },
  { value: 2, label: "2x" },
  { value: 3, label: "3x" },
];

export const GlobalControls = memo(function GlobalControls({
  context,
  send,
  isLoading,
}: GlobalControlsProps) {
  const { isFileLoaded, isGlobalLoop, globalSpeed, errorMessage } = context;
  const isDisabled = !isFileLoaded || isLoading;

  const handlePlay = () => send({ type: "PLAY_ALL" });
  const handlePause = () => send({ type: "PAUSE_ALL" });
  const handleStop = () => send({ type: "STOP_ALL" });
  
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const progress = Number(e.target.value) / 100;
    send({ type: "SEEK_ALL", progress });
  };
  
  const handleSpeedChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const speed = Number(e.target.value);
    send({ type: "SET_GLOBAL_SPEED", speed });
  };
  
  const handleLoopToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
    send({ type: "SET_GLOBAL_LOOP", loop: e.target.checked });
  };

  const handleClearError = () => send({ type: "CLEAR_ERROR" });

  return (
    <div className={styles.container}>
      {/* Error Banner */}
      {errorMessage && (
        <div className={styles.errorBanner}>
          <span className={styles.errorIcon}>⚠️</span>
          <span className={styles.errorText}>{errorMessage}</span>
          <button 
            className={styles.errorDismiss}
            onClick={handleClearError}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      <div className={styles.controlsRow}>
        {/* Playback Buttons */}
        <div className={styles.buttonGroup}>
          <button
            className={`${styles.controlButton} ${styles.playButton}`}
            onClick={handlePlay}
            disabled={isDisabled}
            aria-label="Play all"
            title="Play All"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className={styles.icon}>
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>

          <button
            className={`${styles.controlButton} ${styles.pauseButton}`}
            onClick={handlePause}
            disabled={isDisabled}
            aria-label="Pause all"
            title="Pause All"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className={styles.icon}>
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
            </svg>
          </button>

          <button
            className={`${styles.controlButton} ${styles.stopButton}`}
            onClick={handleStop}
            disabled={isDisabled}
            aria-label="Stop all"
            title="Stop All"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className={styles.icon}>
              <path d="M6 6h12v12H6z" />
            </svg>
          </button>
        </div>

        {/* Seek Slider */}
        <div className={styles.seekContainer}>
          <label className={styles.label}>Seek</label>
          <input
            type="range"
            min="0"
            max="100"
            defaultValue="0"
            className={styles.seekSlider}
            onChange={handleSeek}
            disabled={isDisabled}
            aria-label="Seek position"
          />
        </div>

        {/* Speed Selector */}
        <div className={styles.speedContainer}>
          <label className={styles.label}>Speed</label>
          <select
            className={styles.speedSelect}
            value={globalSpeed}
            onChange={handleSpeedChange}
            disabled={isDisabled}
            aria-label="Playback speed"
          >
            {SPEED_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Loop Toggle */}
        <div className={styles.loopContainer}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={isGlobalLoop}
              onChange={handleLoopToggle}
              disabled={isDisabled}
              className={styles.checkbox}
            />
            <span className={styles.checkboxText}>Loop</span>
          </label>
        </div>
      </div>

      {/* Loading Indicator */}
      {isLoading && (
        <div className={styles.loadingIndicator}>
          <div className={styles.spinner} />
          <span>Loading animation...</span>
        </div>
      )}
    </div>
  );
});

