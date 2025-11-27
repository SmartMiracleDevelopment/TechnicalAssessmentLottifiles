import { createActor } from "xstate";
import type { ActorRefFrom } from "xstate";
import { playerMachine } from "../machines/playerMachine";
import { PLAYER_CONFIGS, type PlayerId } from "../types";

type PlayerActorsMap = Map<PlayerId, ActorRefFrom<typeof playerMachine>>;

let globalPlayerActors: PlayerActorsMap | null = null;

/**
 * Creates player actors for all configured players
 * @returns Map of player actors keyed by player ID
 */
function createPlayerActorsOnce(): PlayerActorsMap {
  const actors = new Map<PlayerId, ActorRefFrom<typeof playerMachine>>();
  PLAYER_CONFIGS.forEach((config) => {
    const actor = createActor(playerMachine, {
      input: { id: config.id, loop: true, speed: 1 },
    });
    actor.start();
    actors.set(config.id, actor);
  });
  return actors;
}

/**
 * Gets or creates singleton player actors map
 * @returns Map of player actors
 */
export function getPlayerActors(): PlayerActorsMap {
  if (!globalPlayerActors) {
    globalPlayerActors = createPlayerActorsOnce();
  }
  return globalPlayerActors;
}

