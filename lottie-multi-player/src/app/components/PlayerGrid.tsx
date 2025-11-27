import { memo, useEffect, useRef, useCallback } from "react";
import type { ActorRefFrom } from "xstate";
import type { playerMachine } from "../machines/playerMachine";
import { PlayerCard } from "./PlayerCard";
import { PLAYER_CONFIGS, type PlayerId } from "../types";
import { getAdapterFactory } from "../helpers";

interface PlayerGridProps {
  playerActors: Map<PlayerId, ActorRefFrom<typeof playerMachine>>;
}

/**
 * Player Grid Component
 * Renders a 2x2 responsive grid of PlayerCard components.
 */
export const PlayerGrid = memo(function PlayerGrid({ playerActors }: PlayerGridProps) {
  const tickFrameRef = useRef<number | null>(null);

  //synhronize the playback of all players
  const tick = useCallback(() => {
    playerActors.forEach((actor) => {
      const snapshot = actor.getSnapshot();
      if (snapshot.matches({ ready: "playing" })) {
        actor.send({ type: "TICK" });
      }
    });
    tickFrameRef.current = requestAnimationFrame(tick);
  }, [playerActors]);

  //start the playback of all players
  useEffect(() => {
    tickFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (tickFrameRef.current !== null) {
        cancelAnimationFrame(tickFrameRef.current);
        tickFrameRef.current = null;
      }
    };
  }, [tick]);

  //render the player cards
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {PLAYER_CONFIGS.map((config) => {
        const actor = playerActors.get(config.id);

        if (!actor) {
          return (
            <div
              key={config.id}
              className="bg-white border border-dashed border-slate-300 rounded-2xl aspect-video flex items-center justify-center text-slate-400 text-sm"
            >
              Initializing {config.label}...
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
