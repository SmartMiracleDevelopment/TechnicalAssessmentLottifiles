/**
 * DotLottie Web Player Adapter
 * 
 * Implementation of PlayerAdapter using the @lottiefiles/dotlottie-web library.
 * DotLottie is a modern Lottie player that natively supports the .lottie format
 * and provides optimized playback through WebGL/Canvas rendering.
 */

import { DotLottie } from "@lottiefiles/dotlottie-web";
import type { PlayerAdapter } from "../types";

/**
 * Factory function to create a DotLottie Web player adapter.
 * 
 * @returns A PlayerAdapter instance for DotLottie Web
 */
export const createDotLottiePlayerAdapter = (): PlayerAdapter => {
  // Internal state
  let dotLottie: DotLottie | null = null;
  let container: HTMLElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let currentLoop = true;
  let currentSpeed = 1;
  let isDestroyed = false;

  return {
    /**
     * Mount the player to a DOM container.
     * Creates a canvas element for DotLottie to render into.
     */
    mount(containerEl, options) {
      if (isDestroyed) return;
      
      container = containerEl;
      currentLoop = options.loop;
      currentSpeed = options.speed;

      // Create canvas for DotLottie
      canvas = document.createElement("canvas");
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      container.appendChild(canvas);
    },

    /**
     * Load a .lottie file from ArrayBuffer.
     * DotLottie natively supports the .lottie (ZIP) format.
     */
    async loadLottie(data) {
      if (isDestroyed || !canvas) {
        throw new Error("Player not mounted or has been destroyed");
      }

      // Destroy existing instance if any
      if (dotLottie) {
        dotLottie.destroy();
        dotLottie = null;
      }

      try {

        // Check if it's a JSON file or .lottie (ZIP) file
        const view = new Uint8Array(data);
        const isZip = view[0] === 0x50 && view[1] === 0x4B;

        if (isZip) {
          // Create DotLottie instance with .lottie data
          dotLottie = new DotLottie({
            canvas,
            data,
            loop: currentLoop,
            speed: currentSpeed,
            autoplay: false,
          });
        } else {
          // Parse as JSON for plain .json Lottie files
          const textDecoder = new TextDecoder();
          const jsonString = textDecoder.decode(data);
          const animData = JSON.parse(jsonString);

          dotLottie = new DotLottie({
            canvas,
            data: animData,
            loop: currentLoop,
            speed: currentSpeed,
            autoplay: false,
          });
        }

        // Wait for load to complete
        await new Promise<void>((resolve, reject) => {
          if (!dotLottie) {
            reject(new Error("DotLottie instance was destroyed during load"));
            return;
          }

          const handleLoad = () => {
            dotLottie?.removeEventListener("load", handleLoad);
            resolve();
          };

          const handleError = () => {
            dotLottie?.removeEventListener("loadError", handleError);
            reject(new Error("Failed to load animation"));
          };

          dotLottie.addEventListener("load", handleLoad);
          dotLottie.addEventListener("loadError", handleError);

          // Timeout fallback
          setTimeout(() => resolve(), 2000);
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
      if (isDestroyed || !dotLottie) return;
      dotLottie.play();
    },

    /**
     * Pause playback at current frame.
     */
    pause() {
      if (isDestroyed || !dotLottie) return;
      dotLottie.pause();
    },

    /**
     * Stop playback and reset to first frame.
     */
    stop() {
      if (isDestroyed || !dotLottie) return;
      dotLottie.stop();
    },

    /**
     * Seek to a specific position.
     * @param progress - Value from 0 to 1
     */
    seek(progress) {
      if (isDestroyed || !dotLottie) return;
      
      const clampedProgress = Math.max(0, Math.min(1, progress));
      const totalFrames = dotLottie.totalFrames || 0;
      const targetFrame = clampedProgress * totalFrames;
      
      dotLottie.setFrame(targetFrame);
    },

    /**
     * Enable or disable looping.
     */
    setLoop(loop) {
      if (isDestroyed) return;
      currentLoop = loop;
      
      if (dotLottie) {
        dotLottie.setLoop(loop);
      }
    },

    /**
     * Set playback speed.
     */
    setSpeed(speed) {
      if (isDestroyed) return;
      currentSpeed = speed;
      
      if (dotLottie) {
        dotLottie.setSpeed(speed);
      }
    },

    /**
     * Get current playback time in seconds.
     */
    getCurrentTime() {
      if (isDestroyed || !dotLottie) return 0;
      
      const currentFrame = dotLottie.currentFrame || 0;
      const duration = dotLottie.duration || 0;
      const totalFrames = dotLottie.totalFrames || 1;
      
      return (currentFrame / totalFrames) * duration;
    },

    /**
     * Get total animation duration in seconds.
     */
    getDuration() {
      if (isDestroyed || !dotLottie) return 0;
      return dotLottie.duration || 0;
    },

    /**
     * Clean up and release resources.
     */
    destroy() {
      if (isDestroyed) return;
      
      isDestroyed = true;
      
      if (dotLottie) {
        dotLottie.destroy();
        dotLottie = null;
      }
      
      if (canvas && container && container.contains(canvas)) {
        container.removeChild(canvas);
      }
      
      canvas = null;
      container = null;
    },
  };
};

