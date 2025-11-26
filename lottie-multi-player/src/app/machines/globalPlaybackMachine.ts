/**
 * Global Playback XState Machine
 * 
 * This machine coordinates playback across all player instances.
 * It acts as a central controller that:
 * 
 * - Manages file loading and distribution to all players
 * - Synchronizes play/pause/stop/seek across all players
 * - Maintains global settings (loop, speed) that apply to all players
 * - Aggregates error states from individual players
 * 
 * The global machine spawns one playerMachine for each player type
 * and broadcasts commands to them as needed.
 */

import { setup, assign, type ActorRefFrom } from "xstate";
import { playerMachine, type PlayerEvent } from "./playerMachine";
import type { PlayerId } from "../types";
import { PLAYER_CONFIGS } from "../types";

/**
 * Context for the global playback machine.
 */
export interface GlobalPlaybackContext {
  /** List of player IDs being managed */
  playerIds: PlayerId[];
  
  /** Global loop setting applied to all players */
  isGlobalLoop: boolean;
  
  /** Global speed setting applied to all players */
  globalSpeed: number;
  
  /** Whether a .lottie file has been loaded */
  isFileLoaded: boolean;
  
  /** Animation data from the loaded file */
  animationData: ArrayBuffer | null;
  
  /** Global error message if any */
  errorMessage?: string;
  
  /** References to spawned player actors */
  playerActors: Map<PlayerId, ActorRefFrom<typeof playerMachine>>;
}

/**
 * Events that can be sent to the global playback machine.
 */
export type GlobalPlaybackEvent =
  | { type: "FILE_SELECTED"; data: ArrayBuffer }
  | { type: "PLAY_ALL" }
  | { type: "PAUSE_ALL" }
  | { type: "STOP_ALL" }
  | { type: "SEEK_ALL"; progress: number }
  | { type: "SET_GLOBAL_LOOP"; loop: boolean }
  | { type: "SET_GLOBAL_SPEED"; speed: number }
  | { type: "PLAYER_ERROR"; id: PlayerId; message: string }
  | { type: "REGISTER_PLAYER"; id: PlayerId; actor: ActorRefFrom<typeof playerMachine> }
  | { type: "CLEAR_ERROR" }
  | { type: "LOAD_COMPLETE" };

/**
 * Create the global playback state machine.
 * 
 * State diagram:
 * 
 * [idle] --(FILE_SELECTED)--> [loading] --(LOAD_COMPLETE)--> [ready]
 * 
 * [ready]:
 *   - PLAY_ALL: broadcasts PLAY to all players
 *   - PAUSE_ALL: broadcasts PAUSE to all players  
 *   - STOP_ALL: broadcasts STOP to all players
 *   - SEEK_ALL: broadcasts SEEK to all players
 *   - FILE_SELECTED: go back to loading
 * 
 * [error]: can retry with FILE_SELECTED
 */
export const globalPlaybackMachine = setup({
  types: {
    context: {} as GlobalPlaybackContext,
    events: {} as GlobalPlaybackEvent,
  },

  actions: {
    /**
     * Register a player actor in the context.
     */
    registerPlayer: assign({
      playerActors: ({ context, event }) => {
        if (event.type === "REGISTER_PLAYER") {
          const newMap = new Map(context.playerActors);
          newMap.set(event.id, event.actor);
          return newMap;
        }
        return context.playerActors;
      },
    }),

    /**
     * Store animation data and start loading.
     */
    storeAnimationData: assign({
      animationData: ({ event }) => {
        if (event.type === "FILE_SELECTED") {
          return event.data;
        }
        return null;
      },
      errorMessage: () => undefined,
    }),

    /**
     * Broadcast LOAD event to all registered players.
     */
    broadcastLoad: ({ context }) => {
      if (!context.animationData) {
        console.warn("[GlobalMachine] No animation data to broadcast");
        return;
      }
      
      console.log(`[GlobalMachine] Broadcasting LOAD to ${context.playerActors.size} players`);
      
      const loadEvent: PlayerEvent = { 
        type: "LOAD", 
        data: context.animationData 
      };
      
      context.playerActors.forEach((actor, id) => {
        console.log(`[GlobalMachine] Sending LOAD to ${id}`);
        actor.send(loadEvent);
      });
    },

    /**
     * Mark file as loaded.
     */
    markFileLoaded: assign({
      isFileLoaded: () => true,
    }),

    /**
     * Broadcast PLAY event to all players.
     */
    broadcastPlay: ({ context }) => {
      context.playerActors.forEach((actor) => {
        actor.send({ type: "PLAY" });
      });
    },

    /**
     * Broadcast PAUSE event to all players.
     */
    broadcastPause: ({ context }) => {
      context.playerActors.forEach((actor) => {
        actor.send({ type: "PAUSE" });
      });
    },

    /**
     * Broadcast STOP event to all players.
     */
    broadcastStop: ({ context }) => {
      context.playerActors.forEach((actor) => {
        actor.send({ type: "STOP" });
      });
    },

    /**
     * Broadcast SEEK event to all players.
     */
    broadcastSeek: ({ context, event }) => {
      if (event.type === "SEEK_ALL") {
        context.playerActors.forEach((actor) => {
          actor.send({ type: "SEEK", progress: event.progress });
        });
      }
    },

    /**
     * Update global loop setting and broadcast to all players.
     */
    setGlobalLoop: assign({
      isGlobalLoop: ({ event }) => {
        if (event.type === "SET_GLOBAL_LOOP") {
          return event.loop;
        }
        return true;
      },
    }),

    /**
     * Broadcast loop setting to all players.
     */
    broadcastLoop: ({ context, event }) => {
      if (event.type === "SET_GLOBAL_LOOP") {
        context.playerActors.forEach((actor) => {
          actor.send({ type: "SET_LOOP", loop: event.loop });
        });
      }
    },

    /**
     * Update global speed setting and broadcast to all players.
     */
    setGlobalSpeed: assign({
      globalSpeed: ({ event }) => {
        if (event.type === "SET_GLOBAL_SPEED") {
          return event.speed;
        }
        return 1;
      },
    }),

    /**
     * Broadcast speed setting to all players.
     */
    broadcastSpeed: ({ context, event }) => {
      if (event.type === "SET_GLOBAL_SPEED") {
        context.playerActors.forEach((actor) => {
          actor.send({ type: "SET_SPEED", speed: event.speed });
        });
      }
    },

    /**
     * Handle player error.
     */
    handlePlayerError: assign({
      errorMessage: ({ event }) => {
        if (event.type === "PLAYER_ERROR") {
          return `${event.id}: ${event.message}`;
        }
        return undefined;
      },
    }),

    /**
     * Clear error message.
     */
    clearError: assign({
      errorMessage: () => undefined,
    }),
  },
}).createMachine({
  id: "globalPlayback",

  context: {
    playerIds: PLAYER_CONFIGS.map((config) => config.id),
    isGlobalLoop: true,
    globalSpeed: 1,
    isFileLoaded: false,
    animationData: null,
    errorMessage: undefined,
    playerActors: new Map(),
  },

  initial: "idle",

  on: {
    // Player registration can happen at any time
    REGISTER_PLAYER: {
      actions: "registerPlayer",
    },
    
    // Global settings can be changed at any time
    SET_GLOBAL_LOOP: {
      actions: ["setGlobalLoop", "broadcastLoop"],
    },
    SET_GLOBAL_SPEED: {
      actions: ["setGlobalSpeed", "broadcastSpeed"],
    },
    
    // Player errors can occur at any time
    PLAYER_ERROR: {
      actions: "handlePlayerError",
    },
    
    // Clear error
    CLEAR_ERROR: {
      actions: "clearError",
    },
  },

  states: {
    /**
     * Idle state - waiting for a file to be selected.
     * No animation is loaded.
     */
    idle: {
      on: {
        FILE_SELECTED: {
          target: "loading",
          actions: "storeAnimationData",
        },
      },
    },

    /**
     * Loading state - file has been selected and is being distributed.
     * Broadcasts LOAD to all player actors.
     */
    loading: {
      entry: "broadcastLoad",

      // Auto-transition to ready after a short delay
      // In a real implementation, we'd wait for all players to load
      after: {
        500: {
          target: "ready",
          actions: "markFileLoaded",
        },
      },

      on: {
        // Allow immediate transition if load completes quickly
        LOAD_COMPLETE: {
          target: "ready",
          actions: "markFileLoaded",
        },
      },
    },

    /**
     * Ready state - file is loaded and playback can be controlled.
     * All global controls are available.
     */
    ready: {
      on: {
        FILE_SELECTED: {
          target: "loading",
          actions: "storeAnimationData",
        },
        PLAY_ALL: {
          actions: "broadcastPlay",
        },
        PAUSE_ALL: {
          actions: "broadcastPause",
        },
        STOP_ALL: {
          actions: "broadcastStop",
        },
        SEEK_ALL: {
          actions: "broadcastSeek",
        },
      },
    },

    /**
     * Error state - a critical error occurred.
     * Can retry by selecting a new file.
     */
    error: {
      on: {
        FILE_SELECTED: {
          target: "loading",
          actions: ["storeAnimationData", "clearError"],
        },
      },
    },
  },
});

/**
 * Type for the global playback actor reference.
 */
export type GlobalPlaybackActor = ActorRefFrom<typeof globalPlaybackMachine>;

