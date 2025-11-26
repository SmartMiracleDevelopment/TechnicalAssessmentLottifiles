/**
 * Lottie Web Player Adapter
 * 
 * Implementation of PlayerAdapter using the lottie-web library.
 * This is the reference implementation that other adapters follow.
 * 
 * lottie-web is the original Airbnb Lottie library for web, providing
 * SVG, Canvas, and HTML rendering of Lottie animations.
 */

import lottie, { type AnimationItem } from "lottie-web";
import type { PlayerAdapter } from "../types";

/**
 * Factory function to create a Lottie Web player adapter.
 * 
 * Each call creates a new isolated adapter instance with its own
 * animation state. The adapter manages the lottie-web AnimationItem
 * lifecycle and translates our unified API to lottie-web calls.
 * 
 * @returns A PlayerAdapter instance for Lottie Web
 */
export const createLottieWebPlayerAdapter = (): PlayerAdapter => {
  // Internal state
  let animation: AnimationItem | null = null;
  let container: HTMLElement | null = null;
  let currentLoop = true;
  let currentSpeed = 1;
  let isDestroyed = false;

  return {
    /**
     * Mount the player to a DOM container.
     * Note: lottie-web requires an animation to be loaded to create the instance,
     * so we just store the container and options for later use in loadLottie.
     */
    mount(containerEl, options) {
      if (isDestroyed) return;
      
      container = containerEl;
      currentLoop = options.loop;
      currentSpeed = options.speed;
    },

    /**
     * Load a .lottie file from ArrayBuffer.
     * 
     * .lottie files can be:
     * 1. JSON animations (plain JSON text)
     * 2. ZIP archives containing animation.json and assets
     * 
     * For lottie-web, we need to handle the JSON case.
     * For ZIP (.lottie) files, we need to extract the JSON first.
     */
    async loadLottie(data) {
      if (isDestroyed || !container) {
        throw new Error("Player not mounted or has been destroyed");
      }

      // Destroy existing animation if any
      if (animation) {
        animation.destroy();
        animation = null;
      }

      try {
        // Try to parse as JSON first (for plain .json Lottie files)
        let animationData: object;
        
        const textDecoder = new TextDecoder();
        const jsonString = textDecoder.decode(data);
        
        // Check if it's a ZIP file (starts with PK)
        const view = new Uint8Array(data);
        if (view[0] === 0x50 && view[1] === 0x4B) {
          // This is a ZIP (.lottie) file - lottie-web doesn't natively support it
          // We need to extract the animation.json from the archive
          // For now, throw a helpful error
          throw new Error(
            "Lottie Web does not natively support .lottie (ZIP) files. " +
            "Please use a plain .json Lottie animation or use DotLottie Web for .lottie files."
          );
        }
        
        animationData = JSON.parse(jsonString);

        // Create the animation
        animation = lottie.loadAnimation({
          container,
          renderer: "svg",
          loop: currentLoop,
          autoplay: false,
          animationData,
        });

        animation.setSpeed(currentSpeed);

        // Wait for animation to be ready
        await new Promise<void>((resolve, reject) => {
          if (!animation) {
            reject(new Error("Animation was destroyed during load"));
            return;
          }
          
          animation.addEventListener("DOMLoaded", () => resolve());
          animation.addEventListener("error", () => 
            reject(new Error("Failed to load animation"))
          );
          
          // Timeout fallback
          setTimeout(() => resolve(), 1000);
        });
      } catch (error) {
        throw new Error(
          `Failed to load animation: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    },

    /**
     * Start playback from current position.
     */
    play() {
      if (isDestroyed || !animation) return;
      animation.play();
    },

    /**
     * Pause playback at current frame.
     */
    pause() {
      if (isDestroyed || !animation) return;
      animation.pause();
    },

    /**
     * Stop playback and reset to first frame.
     */
    stop() {
      if (isDestroyed || !animation) return;
      animation.stop();
    },

    /**
     * Seek to a specific position.
     * @param progress - Value from 0 to 1
     */
    seek(progress) {
      if (isDestroyed || !animation) return;
      
      // Clamp progress to valid range
      const clampedProgress = Math.max(0, Math.min(1, progress));
      
      // lottie-web uses frames, so we need to calculate the target frame
      const totalFrames = animation.totalFrames;
      const targetFrame = clampedProgress * totalFrames;
      
      animation.goToAndStop(targetFrame, true);
    },

    /**
     * Enable or disable looping.
     */
    setLoop(loop) {
      if (isDestroyed) return;
      currentLoop = loop;
      
      if (animation) {
        animation.loop = loop;
      }
    },

    /**
     * Set playback speed.
     */
    setSpeed(speed) {
      if (isDestroyed) return;
      currentSpeed = speed;
      
      if (animation) {
        animation.setSpeed(speed);
      }
    },

    /**
     * Get current playback time in seconds.
     */
    getCurrentTime() {
      if (isDestroyed || !animation) return 0;
      
      // lottie-web provides currentFrame and frameRate
      const currentFrame = animation.currentFrame;
      const frameRate = animation.frameRate || 30;
      
      return currentFrame / frameRate;
    },

    /**
     * Get total animation duration in seconds.
     */
    getDuration() {
      if (isDestroyed || !animation) return 0;
      
      const totalFrames = animation.totalFrames;
      const frameRate = animation.frameRate || 30;
      
      return totalFrames / frameRate;
    },

    /**
     * Clean up and release resources.
     */
    destroy() {
      if (isDestroyed) return;
      
      isDestroyed = true;
      
      if (animation) {
        animation.destroy();
        animation = null;
      }
      
      container = null;
    },
  };
};

