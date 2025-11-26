/**
 * Player Card Component
 * 
 * Displays a single animation player with:
 * - Canvas/SVG container for the animation
 * - Status indicator (playing, paused, loading, error)
 * - Time display (current / duration)
 * - Local playback controls
 * 
 * This component manages the lifecycle of the player adapter,
 * mounting it when the component renders and destroying it on unmount.
 */

import { memo, useRef, useEffect, useCallback } from "react";
import { useSelector } from "@xstate/react";
import type { ActorRefFrom } from "xstate";
import type { playerMachine } from "../machines/playerMachine";
import type { PlayerAdapter, PlayerConfig } from "../types";
import styles from "./PlayerCard.module.css";

interface PlayerCardProps {
  /** Configuration for this player */
  config: PlayerConfig;
  
  /** Reference to the player's state machine actor */
  actor: ActorRefFrom<typeof playerMachine>;
  
  /** Factory function to create the adapter */
  createAdapter: () => PlayerAdapter;
}

/**
 * Format seconds as MM:SS.ms
 */
function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return "0:00.0";
  
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 10);
  
  return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
}

/**
 * Speed options for local speed control.
 */
const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3];

export const PlayerCard = memo(function PlayerCard({
  config,
  actor,
  createAdapter,
}: PlayerCardProps) {
  // Container ref for mounting the player
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Adapter ref - stored outside React state to avoid re-renders
  const adapterRef = useRef<PlayerAdapter | null>(null);

  // Select relevant state from the actor
  const status = useSelector(actor, (state) => state.context.status);
  const currentTime = useSelector(actor, (state) => state.context.currentTime);
  const duration = useSelector(actor, (state) => state.context.duration);
  const loop = useSelector(actor, (state) => state.context.loop);
  const speed = useSelector(actor, (state) => state.context.speed);
  const errorMessage = useSelector(actor, (state) => state.context.errorMessage);

  // Derived state
  const isPlaying = status === "playing";
  const isReady = status === "ready" || status === "playing" || status === "paused";
  const isLoading = status === "loading";
  const isError = status === "error";
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Track if this instance has mounted the adapter
  const hasMountedRef = useRef(false);

  /**
   * Mount adapter when component mounts.
   * 
   * NOTE: We intentionally don't destroy the adapter on unmount during development
   * because React StrictMode will remount components. The adapter is only destroyed
   * when the actor is stopped (which happens when the app unmounts completely).
   */
  useEffect(() => {
    // Skip if already mounted or no container
    if (!containerRef.current) return;
    
    // If we already have an adapter registered, don't create a new one
    // This handles StrictMode double-mount
    if (adapterRef.current && hasMountedRef.current) {
      console.log(`[PlayerCard ${config.id}] Adapter already exists, skipping creation`);
      return;
    }

    console.log(`[PlayerCard ${config.id}] Creating and mounting adapter`);

    // Create and mount the adapter
    const adapter = createAdapter();
    adapterRef.current = adapter;
    hasMountedRef.current = true;
    
    // Mount with default options - loop/speed will be updated via SET_LOOP/SET_SPEED events
    adapter.mount(containerRef.current, { loop: true, speed: 1 });
    
    // Register adapter with the state machine
    actor.send({ type: "SET_ADAPTER", adapter });
    
    console.log(`[PlayerCard ${config.id}] Adapter registered with state machine`);

    // Cleanup - only destroy adapter if component is truly unmounting
    // In development with StrictMode, we keep the adapter alive
    return () => {
      // In production or when the app is truly unmounting, destroy the adapter
      // We check if the actor is still running - if not, we can safely destroy
      const snapshot = actor.getSnapshot();
      if (snapshot.status === "stopped") {
        console.log(`[PlayerCard ${config.id}] Actor stopped, destroying adapter`);
        adapterRef.current?.destroy();
        adapterRef.current = null;
        hasMountedRef.current = false;
      } else {
        console.log(`[PlayerCard ${config.id}] Keeping adapter alive (StrictMode remount)`);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createAdapter, actor, config.id]);

  // Local control handlers
  const handlePlay = useCallback(() => {
    actor.send({ type: "PLAY" });
  }, [actor]);

  const handlePause = useCallback(() => {
    actor.send({ type: "PAUSE" });
  }, [actor]);

  const handleStop = useCallback(() => {
    actor.send({ type: "STOP" });
  }, [actor]);

  const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const progress = Number(e.target.value) / 100;
    actor.send({ type: "SEEK", progress });
  }, [actor]);

  const handleSpeedChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const speed = Number(e.target.value);
    actor.send({ type: "SET_SPEED", speed });
  }, [actor]);

  const handleLoopToggle = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    actor.send({ type: "SET_LOOP", loop: e.target.checked });
  }, [actor]);

  return (
    <div className={styles.card}>
      {/* Header */}
      <div className={styles.header}>
        <h3 className={styles.title}>{config.label}</h3>
        <div className={`${styles.statusBadge} ${styles[status]}`}>
          {status}
        </div>
      </div>

      {/* Player Container */}
      <div className={styles.playerWrapper}>
        {isError ? (
          <div className={styles.errorContainer}>
            <span className={styles.errorIcon}>⚠️</span>
            <p className={styles.errorText}>{errorMessage || "An error occurred"}</p>
          </div>
        ) : (
          <>
            <div 
              ref={containerRef} 
              className={styles.playerContainer}
            />
            {isLoading && (
              <div className={styles.loadingOverlay}>
                <div className={styles.spinner} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Time Display */}
      <div className={styles.timeDisplay}>
        <span className={styles.currentTime}>{formatTime(currentTime)}</span>
        <span className={styles.timeSeparator}>/</span>
        <span className={styles.duration}>{formatTime(duration)}</span>
      </div>

      {/* Seek Slider */}
      <div className={styles.seekRow}>
        <input
          type="range"
          min="0"
          max="100"
          value={progress}
          onChange={handleSeek}
          disabled={!isReady}
          className={styles.seekSlider}
          aria-label="Seek position"
        />
      </div>

      {/* Controls */}
      <div className={styles.controls}>
        {/* Playback Buttons */}
        <div className={styles.buttonGroup}>
          {isPlaying ? (
            <button
              className={`${styles.controlButton} ${styles.pauseButton}`}
              onClick={handlePause}
              disabled={!isReady}
              aria-label="Pause"
              title="Pause"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className={styles.icon}>
                <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
              </svg>
            </button>
          ) : (
            <button
              className={`${styles.controlButton} ${styles.playButton}`}
              onClick={handlePlay}
              disabled={!isReady}
              aria-label="Play"
              title="Play"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className={styles.icon}>
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>
          )}

          <button
            className={`${styles.controlButton} ${styles.stopButton}`}
            onClick={handleStop}
            disabled={!isReady}
            aria-label="Stop"
            title="Stop"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className={styles.icon}>
              <path d="M6 6h12v12H6z" />
            </svg>
          </button>
        </div>

        {/* Speed and Loop */}
        <div className={styles.settingsGroup}>
          <select
            className={styles.speedSelect}
            value={speed}
            onChange={handleSpeedChange}
            disabled={!isReady}
            aria-label="Playback speed"
          >
            {SPEED_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}x
              </option>
            ))}
          </select>

          <label className={styles.loopLabel}>
            <input
              type="checkbox"
              checked={loop}
              onChange={handleLoopToggle}
              disabled={!isReady}
              className={styles.loopCheckbox}
            />
            <span>Loop</span>
          </label>
        </div>
      </div>
    </div>
  );
});

