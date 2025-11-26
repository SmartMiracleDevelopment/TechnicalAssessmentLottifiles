/**
 * Core Types and Player Adapter Interface
 * 
 * This file defines the common interfaces and types used throughout the
 * Multi Lottie Player application. The PlayerAdapter interface provides
 * a unified API for all animation player implementations, allowing the
 * React components and XState machines to interact with different
 * renderers (Lottie Web, DotLottie, Skottie) through a consistent interface.
 */

/**
 * Unique identifier for each player instance.
 * Each ID represents a specific player slot in the UI grid.
 */
export type PlayerId = 
  | "dotlottie-web" 
  | "skottie" 
  | "lottie-web-1" 
  | "lottie-web-2";

/**
 * Possible states for a player during its lifecycle.
 * 
 * - idle: Initial state, no animation loaded
 * - loading: Animation data is being loaded/parsed
 * - ready: Animation is loaded and ready for playback
 * - playing: Animation is currently playing
 * - paused: Animation is paused at a specific frame
 * - error: An error occurred (loading failed, renderer error, etc.)
 */
export type PlayerStatus = 
  | "idle" 
  | "loading" 
  | "ready" 
  | "playing" 
  | "paused" 
  | "error";

/**
 * Player Adapter Interface
 * 
 * This interface defines the contract that all player implementations must follow.
 * It abstracts away the differences between various Lottie rendering libraries
 * (lottie-web, DotLottie, Skottie) and provides a unified API for:
 * 
 * - Mounting/destroying players in DOM containers
 * - Loading .lottie animation files
 * - Controlling playback (play, pause, stop, seek)
 * - Adjusting playback settings (loop, speed)
 * - Querying playback state (current time, duration)
 * 
 * Why this exists:
 * Different Lottie libraries have different APIs. By defining a common interface,
 * we can swap implementations without changing the React components or XState
 * machines that consume them. This follows the Adapter design pattern.
 */
export interface PlayerAdapter {
  /**
   * Initialize the player and attach it to a DOM container element.
   * Must be called before any other methods.
   * 
   * @param container - The HTML element where the animation will be rendered
   * @param options - Initial configuration for loop behavior and playback speed
   */
  mount: (container: HTMLElement, options: { loop: boolean; speed: number }) => void;

  /**
   * Load a .lottie animation file from binary data.
   * The adapter is responsible for parsing the data appropriately for its
   * underlying library. Returns a promise that resolves when loading is complete.
   * 
   * @param data - ArrayBuffer containing the .lottie file data
   * @returns Promise that resolves when animation is ready to play
   * @throws Error if loading fails or data is invalid
   */
  loadLottie: (data: ArrayBuffer) => Promise<void>;

  /**
   * Start or resume animation playback from the current position.
   * Has no effect if animation is not loaded.
   */
  play: () => void;

  /**
   * Pause animation playback at the current frame.
   * The animation can be resumed from this position with play().
   */
  pause: () => void;

  /**
   * Stop animation playback and reset to the first frame.
   * Differs from pause() in that it resets the playhead.
   */
  stop: () => void;

  /**
   * Jump to a specific position in the animation.
   * 
   * @param progress - Normalized progress value in range [0, 1]
   *                   where 0 is the start and 1 is the end
   */
  seek: (progress: number) => void;

  /**
   * Enable or disable animation looping.
   * When enabled, animation will restart from beginning after completing.
   * 
   * @param loop - True to enable looping, false to play once
   */
  setLoop: (loop: boolean) => void;

  /**
   * Set the animation playback speed.
   * 
   * @param speed - Speed multiplier (1.0 = normal, 2.0 = double, 0.5 = half)
   */
  setSpeed: (speed: number) => void;

  /**
   * Get the current playback position in seconds.
   * Returns 0 if no animation is loaded.
   * 
   * @returns Current playback time in seconds
   */
  getCurrentTime: () => number;

  /**
   * Get the total duration of the loaded animation.
   * Returns 0 if no animation is loaded.
   * 
   * @returns Total duration in seconds
   */
  getDuration: () => number;

  /**
   * Clean up resources and remove the player from its container.
   * Should be called when the component unmounts to prevent memory leaks.
   */
  destroy: () => void;
}

/**
 * Configuration for a player instance.
 * Used when setting up the player grid to map IDs to their implementations.
 */
export interface PlayerConfig {
  /** Unique identifier for this player slot */
  id: PlayerId;

  /** Human-readable label displayed in the UI (e.g., "DotLottie Web") */
  label: string;

  /** 
   * Which underlying library implementation to use.
   * This determines which adapter factory function is called.
   */
  implementation: "dotlottie-web" | "skottie" | "lottie-web";
}

/**
 * Default player configurations for the 2x2 grid.
 * Each configuration maps to a specific player slot and implementation.
 */
export const PLAYER_CONFIGS: PlayerConfig[] = [
  { id: "dotlottie-web", label: "DotLottie Web", implementation: "dotlottie-web" },
  { id: "skottie", label: "Skottie", implementation: "skottie" },
  { id: "lottie-web-1", label: "Lottie Web 1", implementation: "lottie-web" },
  { id: "lottie-web-2", label: "Lottie Web 2", implementation: "lottie-web" },
];

