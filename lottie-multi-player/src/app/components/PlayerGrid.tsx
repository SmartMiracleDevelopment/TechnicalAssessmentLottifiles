/**
 * Player Grid Component
 * 
 * Renders a responsive 2x2 grid of PlayerCard components.
 * Each card displays one animation player implementation.
 * 
 * This component is responsible for:
 * - Creating player machine actors for each player type
 * - Mapping player configs to PlayerCard components
 * - Managing the tick loop for time updates during playback
 */

import { memo, useEffect, useRef, useCallback } from "react";
import type { ActorRefFrom } from "xstate";
import type { playerMachine } from "../machines/playerMachine";
import { PlayerCard } from "./PlayerCard";
import { PLAYER_CONFIGS, type PlayerId, type PlayerAdapter } from "../types";
import { createLottieWebPlayerAdapter } from "../players/lottieWebPlayer";
import { createDotLottiePlayerAdapter } from "../players/dotLottiePlayer";
import { createSkottiePlayerAdapter } from "../players/skottiePlayer";
import styles from "./PlayerGrid.module.css";

interface PlayerGridProps {
  /** Map of player actors keyed by player ID */
  playerActors: Map<PlayerId, ActorRefFrom<typeof playerMachine>>;
}

/**
 * Factory function mapping for creating adapters based on implementation type.
 */
function getAdapterFactory(implementation: string): () => PlayerAdapter {
  switch (implementation) {
    case "dotlottie-web":
      return createDotLottiePlayerAdapter;
    case "skottie":
      return createSkottiePlayerAdapter;
    case "lottie-web":
    default:
      return createLottieWebPlayerAdapter;
  }
}

export const PlayerGrid = memo(function PlayerGrid({
  playerActors,
}: PlayerGridProps) {
  // Ref for the animation frame ID
  const tickFrameRef = useRef<number | null>(null);

  /**
   * Tick loop that sends TICK events to all playing actors.
   * Uses requestAnimationFrame for smooth time updates.
   * 
   * Performance optimization: Only sends TICK to actors that are
   * in the "playing" state, as determined by checking their state.
   */
  const tick = useCallback(() => {
    playerActors.forEach((actor) => {
      // Check if the actor is in playing state before sending TICK
      const snapshot = actor.getSnapshot();
      if (snapshot.matches({ ready: "playing" })) {
        actor.send({ type: "TICK" });
      }
    });

    tickFrameRef.current = requestAnimationFrame(tick);
  }, [playerActors]);

  /**
   * Start the tick loop when component mounts.
   * Stop when component unmounts.
   */
  useEffect(() => {
    tickFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (tickFrameRef.current !== null) {
        cancelAnimationFrame(tickFrameRef.current);
        tickFrameRef.current = null;
      }
    };
  }, [tick]);

  return (
    <div className={styles.grid}>
      {PLAYER_CONFIGS.map((config) => {
        const actor = playerActors.get(config.id);
        
        if (!actor) {
          // Render placeholder if actor not ready yet
          return (
            <div key={config.id} className={styles.placeholder}>
              <span>Initializing {config.label}...</span>
            </div>
          );
        }

        return (
          <PlayerCard
            key={config.id}
            config={config}
            actor={actor}
            createAdapter={getAdapterFactory(config.implementation)}
          />
        );
      })}
    </div>
  );
});

