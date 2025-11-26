/**
 * Skottie Player Adapter
 * 
 * Implementation of PlayerAdapter using Skia's Skottie via canvaskit-wasm.
 * Skottie is Skia's Lottie animation player, providing high-performance
 * rendering through WebGL/Canvas using the Skia graphics library.
 * 
 * Note: Skottie requires loading the CanvasKit WASM module, which adds
 * some initialization overhead but provides excellent rendering performance.
 * 
 * IMPORTANT: We load the FULL build of CanvasKit which includes Skottie support.
 * The default build does NOT include Skottie.
 */

import type { CanvasKit, SkottieAnimation, Surface } from "canvaskit-wasm";
import type { PlayerAdapter } from "../types";

// CanvasKit singleton - loaded once and shared across all Skottie players
let canvasKitPromise: Promise<CanvasKit> | null = null;
let canvasKitInstance: CanvasKit | null = null;

// Counter for generating unique canvas IDs
let canvasIdCounter = 0;

// CDN URL for the full CanvasKit build (includes Skottie)
const CANVASKIT_VERSION = "0.40.0";
const CANVASKIT_CDN_BASE = `https://unpkg.com/canvaskit-wasm@${CANVASKIT_VERSION}/bin/full`;

/**
 * Load CanvasKit WASM module using script tag approach.
 * This is more reliable than dynamic imports for WASM modules.
 */
async function loadCanvasKit(): Promise<CanvasKit> {
  if (canvasKitInstance) {
    return canvasKitInstance;
  }
  
  if (!canvasKitPromise) {
    canvasKitPromise = (async () => {
      console.log("[Skottie] Loading CanvasKit full build (with Skottie support)...");
      
      // Check if CanvasKitInit is already loaded globally
      const win = window as unknown as { CanvasKitInit?: (config: { locateFile: (file: string) => string }) => Promise<CanvasKit> };
      
      if (!win.CanvasKitInit) {
        // Load CanvasKit script dynamically
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = `${CANVASKIT_CDN_BASE}/canvaskit.js`;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load CanvasKit script"));
          document.head.appendChild(script);
        });
      }
      
      const CanvasKitInit = win.CanvasKitInit;
      
      if (!CanvasKitInit) {
        throw new Error("CanvasKitInit not available after script load");
      }
      
      // Initialize CanvasKit
      const ck = await CanvasKitInit({
        locateFile: (file: string) => `${CANVASKIT_CDN_BASE}/${file}`,
      });
      
      console.log("[Skottie] CanvasKit loaded successfully");
      
      // Check Skottie availability
      const ckAny = ck as unknown as { skottie?: boolean; managed_skottie?: boolean };
      console.log("[Skottie] Skottie available:", !!ckAny.skottie);
      console.log("[Skottie] Managed Skottie available:", !!ckAny.managed_skottie);
      
      if (!ckAny.skottie) {
        console.warn("[Skottie] Warning: Skottie not available in this build");
      }
      
      canvasKitInstance = ck;
      return ck;
    })();
  }
  return canvasKitPromise;
}

/**
 * Factory function to create a Skottie player adapter.
 * 
 * @returns A PlayerAdapter instance for Skottie
 */
export const createSkottiePlayerAdapter = (): PlayerAdapter => {
  // Internal state
  let canvasKit: CanvasKit | null = null;
  let animation: SkottieAnimation | null = null;
  let surface: Surface | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let container: HTMLElement | null = null;
  let currentLoop = true;
  let currentSpeed = 1;
  let isDestroyed = false;
  let isPlaying = false;
  let currentFrame = 0;
  let totalFrames = 0;
  let frameRate = 30;
  let animationFrameId: number | null = null;
  let lastTime = 0;
  let isMounted = false;
  let canvasId = "";

  /**
   * Internal render loop for Skottie.
   * Skottie doesn't have built-in playback, so we implement our own.
   */
  function renderLoop(timestamp: number) {
    if (isDestroyed || !isPlaying || !animation || !surface || !canvasKit) {
      animationFrameId = null;
      return;
    }

    // Calculate delta time
    if (lastTime === 0) lastTime = timestamp;
    const deltaMs = timestamp - lastTime;
    lastTime = timestamp;

    // Advance frame based on speed
    const frameDelta = (deltaMs / 1000) * frameRate * currentSpeed;
    currentFrame += frameDelta;

    // Handle looping
    if (currentFrame >= totalFrames) {
      if (currentLoop) {
        currentFrame = currentFrame % totalFrames;
      } else {
        currentFrame = totalFrames - 1;
        isPlaying = false;
      }
    }

    // Render the frame
    renderFrame();

    if (isPlaying) {
      animationFrameId = requestAnimationFrame(renderLoop);
    }
  }

  /**
   * Render a single frame at the current position.
   */
  function renderFrame() {
    if (!animation || !surface || !canvasKit || !canvas) return;

    const skCanvas = surface.getCanvas();
    
    // Clear canvas with transparent background
    skCanvas.clear(canvasKit.TRANSPARENT);

    // Seek to normalized time (0 to 1)
    const progress = totalFrames > 0 ? currentFrame / totalFrames : 0;
    animation.seek(progress);

    // Get animation's native size
    const animSize = animation.size();
    
    // Extract width and height from animation
    let animWidth = 512; // default
    let animHeight = 512; // default
    
    if (animSize) {
      // size() returns Float32Array-like [width, height]
      if (typeof animSize[0] === 'number' && typeof animSize[1] === 'number') {
        animWidth = animSize[0] || 512;
        animHeight = animSize[1] || 512;
      }
    }
    
    // Canvas pixel dimensions
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    // Calculate scale to fit animation in canvas while maintaining aspect ratio
    const scaleX = canvasWidth / animWidth;
    const scaleY = canvasHeight / animHeight;
    const scale = Math.min(scaleX, scaleY);

    // Calculate the scaled dimensions
    const scaledWidth = animWidth * scale;
    const scaledHeight = animHeight * scale;

    // Center the animation in the canvas
    const offsetX = (canvasWidth - scaledWidth) / 2;
    const offsetY = (canvasHeight - scaledHeight) / 2;

    // Define the destination rectangle where the animation will be rendered
    // LTRBRect takes (left, top, right, bottom)
    const destRect = canvasKit.LTRBRect(
      offsetX,
      offsetY,
      offsetX + scaledWidth,
      offsetY + scaledHeight
    );
    
    // Render the animation to the destination rectangle
    animation.render(skCanvas, destRect);
    
    surface.flush();
  }

  /**
   * Initialize CanvasKit and create the rendering surface.
   * Called during loadLottie to ensure proper async handling.
   */
  async function initializeCanvasKit(): Promise<void> {
    if (!canvas || !container) {
      throw new Error("Canvas not created. Call mount() first.");
    }

    // Ensure canvas has proper dimensions
    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      canvas.width = Math.floor(rect.width * window.devicePixelRatio);
      canvas.height = Math.floor(rect.height * window.devicePixelRatio);
    }

    // Load CanvasKit if not already loaded
    if (!canvasKit) {
      try {
        canvasKit = await loadCanvasKit();
      } catch (err) {
        throw new Error(`Failed to load CanvasKit: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }

    // Check if Skottie is available
    const ckAny = canvasKit as unknown as { skottie?: boolean; MakeAnimation?: unknown };
    if (!ckAny.skottie && !ckAny.MakeAnimation) {
      throw new Error(
        "Skottie is not available in this CanvasKit build. " +
        "The animation will not be rendered. Please use DotLottie or Lottie Web instead."
      );
    }

    // Create surface if not already created
    if (!surface && canvasKit) {
      try {
        // Ensure the canvas is in the document before creating surface
        if (!document.body.contains(canvas)) {
          await new Promise(resolve => requestAnimationFrame(resolve));
        }

        // Try to create WebGL surface
        surface = canvasKit.MakeWebGLCanvasSurface(canvas);
        
        if (!surface) {
          console.warn("[Skottie] WebGL surface creation failed, trying software rendering");
          
          // For software rendering, create a raster surface
          surface = canvasKit.MakeSurface(canvas.width, canvas.height);
        }
        
        if (!surface) {
          throw new Error("Failed to create any rendering surface");
        }
        
        console.log("[Skottie] Surface created successfully");
      } catch (err) {
        console.error("[Skottie] Failed to create surface:", err);
        throw new Error(`Failed to initialize CanvasKit surface: ${err instanceof Error ? err.message : 'Unknown error'}`);
      }
    }
  }

  return {
    /**
     * Mount the player to a DOM container.
     * Creates a canvas element. CanvasKit initialization is deferred to loadLottie.
     */
    mount(containerEl, options) {
      if (isDestroyed) return;
      
      container = containerEl;
      currentLoop = options.loop;
      currentSpeed = options.speed;

      // Generate a unique ID for this canvas
      canvasId = `skottie-canvas-${++canvasIdCounter}-${Date.now()}`;

      // Create canvas element with explicit ID
      canvas = document.createElement("canvas");
      canvas.id = canvasId;
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.display = "block";
      
      // Append to container
      container.appendChild(canvas);

      // Set initial canvas resolution
      setTimeout(() => {
        if (canvas && container && !isDestroyed) {
          const rect = container.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            canvas.width = Math.floor(rect.width * window.devicePixelRatio);
            canvas.height = Math.floor(rect.height * window.devicePixelRatio);
          } else {
            canvas.width = 400;
            canvas.height = 300;
          }
        }
      }, 0);

      isMounted = true;
    },

    /**
     * Load a .lottie or .json file from ArrayBuffer.
     * Also initializes CanvasKit if not already done.
     */
    async loadLottie(data) {
      if (isDestroyed) {
        throw new Error("Player has been destroyed");
      }
      
      if (!isMounted || !canvas) {
        throw new Error("Player not mounted. Call mount() first.");
      }

      // Wait a frame to ensure canvas is properly in the DOM
      await new Promise(resolve => requestAnimationFrame(resolve));

      // Initialize CanvasKit and surface
      await initializeCanvasKit();

      if (!canvasKit) {
        throw new Error("CanvasKit failed to initialize");
      }

      // Clean up existing animation
      if (animation) {
        animation.delete();
        animation = null;
      }

      try {
        // Check if it's a ZIP file
        const view = new Uint8Array(data);
        const isZip = view[0] === 0x50 && view[1] === 0x4B;

        if (isZip) {
          throw new Error(
            "Skottie does not natively support .lottie (ZIP) files. " +
            "Please use a plain .json Lottie animation or use DotLottie Web for .lottie files."
          );
        }

        // Parse JSON
        const textDecoder = new TextDecoder();
        const jsonString = textDecoder.decode(data);

        // Validate JSON
        try {
          JSON.parse(jsonString);
        } catch {
          throw new Error("Invalid JSON animation data");
        }

        // Try to create Skottie animation
        const ckAny = canvasKit as unknown as {
          MakeAnimation?: (json: string) => SkottieAnimation | null;
          MakeManagedAnimation?: (json: string) => SkottieAnimation | null;
        };

        if (typeof ckAny.MakeAnimation === 'function') {
          console.log("[Skottie] Using MakeAnimation");
          animation = ckAny.MakeAnimation(jsonString);
        } else if (typeof ckAny.MakeManagedAnimation === 'function') {
          console.log("[Skottie] Using MakeManagedAnimation");
          animation = ckAny.MakeManagedAnimation(jsonString);
        } else {
          throw new Error(
            "Skottie animation functions are not available. " +
            "This CanvasKit build may not include Skottie support."
          );
        }

        if (!animation) {
          throw new Error("Failed to create Skottie animation. The animation may use unsupported features.");
        }

        // Get animation metadata
        frameRate = animation.fps() || 30;
        const duration = animation.duration() || 0;
        totalFrames = duration * frameRate;
        currentFrame = 0;

        console.log(`[Skottie] Animation loaded: ${duration.toFixed(2)}s, ${frameRate}fps, ${Math.round(totalFrames)} frames`);

        // Render first frame
        renderFrame();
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
      
      if (!isPlaying) {
        isPlaying = true;
        lastTime = 0;
        animationFrameId = requestAnimationFrame(renderLoop);
      }
    },

    /**
     * Pause playback at current frame.
     */
    pause() {
      if (isDestroyed) return;
      
      isPlaying = false;
      
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
    },

    /**
     * Stop playback and reset to first frame.
     */
    stop() {
      if (isDestroyed) return;
      
      isPlaying = false;
      currentFrame = 0;
      
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      
      renderFrame();
    },

    /**
     * Seek to a specific position.
     * @param progress - Value from 0 to 1
     */
    seek(progress) {
      if (isDestroyed || !animation) return;
      
      const clampedProgress = Math.max(0, Math.min(1, progress));
      currentFrame = clampedProgress * totalFrames;
      
      renderFrame();
    },

    /**
     * Enable or disable looping.
     */
    setLoop(loop) {
      if (isDestroyed) return;
      currentLoop = loop;
    },

    /**
     * Set playback speed.
     */
    setSpeed(speed) {
      if (isDestroyed) return;
      currentSpeed = speed;
    },

    /**
     * Get current playback time in seconds.
     */
    getCurrentTime() {
      if (isDestroyed || !animation) return 0;
      return currentFrame / frameRate;
    },

    /**
     * Get total animation duration in seconds.
     */
    getDuration() {
      if (isDestroyed || !animation) return 0;
      return animation.duration();
    },

    /**
     * Clean up and release resources.
     */
    destroy() {
      if (isDestroyed) return;
      
      isDestroyed = true;
      isPlaying = false;
      isMounted = false;
      
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      
      if (animation) {
        animation.delete();
        animation = null;
      }
      
      if (surface) {
        surface.delete();
        surface = null;
      }
      
      if (canvas && container && container.contains(canvas)) {
        container.removeChild(canvas);
      }
      
      canvas = null;
      container = null;
      // Don't null out canvasKit as it's shared
    },
  };
};
