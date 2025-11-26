/**
 * Main Application Component
 * 
 * Entry point for the Multi Lottie Player application.
 * 
 * Responsibilities:
 * - Initializes the global playback XState machine
 * - Creates and manages player machine actors for each player type
 * - Handles file selection and validation
 * - Renders the main layout with GlobalControls and PlayerGrid
 */

import { useCallback, useEffect, useState } from "react";
import { useMachine } from "@xstate/react";
import { createActor } from "xstate";
import { globalPlaybackMachine } from "./machines/globalPlaybackMachine";
import { playerMachine } from "./machines/playerMachine";
import { GlobalControls } from "./components/GlobalControls";
import { PlayerGrid } from "./components/PlayerGrid";
import { PLAYER_CONFIGS, type PlayerId } from "./types";
import type { ActorRefFrom } from "xstate";
import styles from "./App.module.css";

/**
 * Supported file extensions for validation.
 */
const SUPPORTED_EXTENSIONS = [".lottie", ".json"];

/**
 * Validate that the file has a supported extension.
 */
function isValidFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * Create player actors once at module level to survive React StrictMode remounts.
 * This ensures actors aren't recreated or stopped during development hot reloads.
 */
function createPlayerActorsOnce(): Map<PlayerId, ActorRefFrom<typeof playerMachine>> {
  const actors = new Map<PlayerId, ActorRefFrom<typeof playerMachine>>();
  
  PLAYER_CONFIGS.forEach((config) => {
    console.log(`[App] Creating actor for ${config.id}`);
    const actor = createActor(playerMachine, {
      input: {
        id: config.id,
        loop: true,
        speed: 1,
      },
    });
    actor.start();
    actors.set(config.id, actor);
  });
  
  return actors;
}

// Create actors once at module level
let globalPlayerActors: Map<PlayerId, ActorRefFrom<typeof playerMachine>> | null = null;

function getPlayerActors(): Map<PlayerId, ActorRefFrom<typeof playerMachine>> {
  if (!globalPlayerActors) {
    globalPlayerActors = createPlayerActorsOnce();
  }
  return globalPlayerActors;
}

const App: React.FC = () => {
  // Global playback machine
  const [state, send] = useMachine(globalPlaybackMachine);
  
  // Get the singleton player actors
  const playerActors = getPlayerActors();
  
  // Track if player actors have been registered with global machine
  const [, setActorsRegistered] = useState(false);

  /**
   * Register player actors with the global machine on mount.
   * Only runs once even with StrictMode double-mounting.
   */
  useEffect(() => {
    // Check if actors are already registered in the global machine
    if (state.context.playerActors.size === PLAYER_CONFIGS.length) {
      console.log("[App] Actors already registered in global machine");
      setActorsRegistered(true);
      return;
    }

    console.log("[App] Registering actors with global machine");
    playerActors.forEach((actor, id) => {
      send({ type: "REGISTER_PLAYER", id, actor });
    });
    setActorsRegistered(true);

    // No cleanup - actors are managed at module level
  }, [playerActors, send, state.context.playerActors.size]);

  /**
   * Handle file selection from the file input.
   * Validates the file and dispatches FILE_SELECTED to the global machine.
   */
  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      // Validate file extension
      if (!isValidFile(file)) {
        send({
          type: "PLAYER_ERROR",
          id: "dotlottie-web" as PlayerId,
          message: `Invalid file type. Please select a ${SUPPORTED_EXTENSIONS.join(" or ")} file.`,
        });
        // Reset the input
        event.target.value = "";
        return;
      }

      try {
        console.log(`[App] Loading file: ${file.name}`);
        // Read file as ArrayBuffer
        const data = await file.arrayBuffer();
        console.log(`[App] File read, size: ${data.byteLength} bytes`);
        send({ type: "FILE_SELECTED", data });
      } catch (error) {
        send({
          type: "PLAYER_ERROR",
          id: "dotlottie-web" as PlayerId,
          message: `Failed to read file: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }

      // Reset the input so the same file can be selected again
      event.target.value = "";
    },
    [send]
  );

  /**
   * Handle drag and drop file upload.
   */
  const handleDrop = useCallback(
    async (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();

      const file = event.dataTransfer.files[0];
      if (!file) return;

      if (!isValidFile(file)) {
        send({
          type: "PLAYER_ERROR",
          id: "dotlottie-web" as PlayerId,
          message: `Invalid file type. Please select a ${SUPPORTED_EXTENSIONS.join(" or ")} file.`,
        });
        return;
      }

      try {
        console.log(`[App] Loading dropped file: ${file.name}`);
        const data = await file.arrayBuffer();
        console.log(`[App] File read, size: ${data.byteLength} bytes`);
        send({ type: "FILE_SELECTED", data });
      } catch (error) {
        send({
          type: "PLAYER_ERROR",
          id: "dotlottie-web" as PlayerId,
          message: `Failed to read file: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    },
    [send]
  );

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  }, []);

  // Derived state
  const isLoading = state.matches("loading");
  const isIdle = state.matches("idle");

  return (
    <div className={styles.app}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>Multi Lottie Player</h1>
          <p className={styles.subtitle}>
            Compare animations across DotLottie, Skottie, and Lottie Web renderers
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className={styles.main}>
        {/* File Loader Section */}
        <section className={styles.section}>
          <div 
            className={`${styles.dropZone} ${isIdle ? styles.dropZoneActive : ""}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
          >
            <div className={styles.dropZoneContent}>
              <svg 
                className={styles.uploadIcon} 
                viewBox="0 0 24 24" 
                fill="none" 
                stroke="currentColor" 
                strokeWidth="2"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17,8 12,3 7,8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <p className={styles.dropZoneText}>
                {isIdle 
                  ? "Drop a .lottie or .json file here, or click to browse"
                  : "Drop a new file to replace the current animation"
                }
              </p>
              <label className={styles.fileInputLabel}>
                <input
                  type="file"
                  accept=".lottie,.json"
                  onChange={handleFileChange}
                  className={styles.fileInput}
                />
                <span className={styles.browseButton}>Browse Files</span>
              </label>
            </div>
          </div>
        </section>

        {/* Global Controls Section */}
        <section className={styles.section}>
          <GlobalControls
            context={state.context}
            send={send}
            isLoading={isLoading}
          />
        </section>

        {/* Player Grid Section */}
        <section className={styles.gridSection}>
          <PlayerGrid playerActors={playerActors} />
        </section>
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <p>Built with React, XState, and multiple Lottie renderers</p>
      </footer>
    </div>
  );
};

export default App;
