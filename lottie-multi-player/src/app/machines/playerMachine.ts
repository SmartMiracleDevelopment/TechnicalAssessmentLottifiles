/**
 * Per-Player XState Machine
 * 
 * This machine models the complete lifecycle of a single animation player.
 * Each player instance (DotLottie, Skottie, Lottie Web) has its own machine
 * that manages:
 * 
 * - Loading state and error handling
 * - Playback control (play, pause, stop, seek)
 * - Settings (loop, speed)
 * - Time tracking
 * 
 * The machine uses the PlayerAdapter interface to interact with the actual
 * player implementation, keeping the state logic separate from rendering.
 */

import { setup, assign, fromCallback } from "xstate";
import type { PlayerId, PlayerAdapter, PlayerStatus } from "../types";

/**
 * Context for the player machine.
 * Contains all state needed to control and display player status.
 */
export interface PlayerMachineContext {
  /** Unique identifier for this player */
  id: PlayerId;
  
  /** Reference to the player adapter for controlling playback */
  adapter: PlayerAdapter | null;
  
  /** Current status for display purposes */
  status: PlayerStatus;
  
  /** Total duration of the loaded animation in seconds */
  duration: number;
  
  /** Current playback position in seconds */
  currentTime: number;
  
  /** Whether looping is enabled */
  loop: boolean;
  
  /** Playback speed multiplier */
  speed: number;
  
  /** Error message if in error state */
  errorMessage?: string;
  
  /** Pending animation data - stored when LOAD arrives before adapter is ready */
  pendingData: ArrayBuffer | null;
}

/**
 * Events that can be sent to the player machine.
 */
export type PlayerEvent =
  | { type: "LOAD"; data: ArrayBuffer }
  | { type: "PLAY" }
  | { type: "PAUSE" }
  | { type: "STOP" }
  | { type: "SEEK"; progress: number }
  | { type: "SET_LOOP"; loop: boolean }
  | { type: "SET_SPEED"; speed: number }
  | { type: "TICK" }
  | { type: "SET_ADAPTER"; adapter: PlayerAdapter }
  | { type: "LOAD_SUCCESS" }
  | { type: "LOAD_ERROR"; message: string }
  | { type: "ERROR"; message: string }
  | { type: "ADAPTER_READY" };

/**
 * Input for creating a player machine instance.
 */
export interface PlayerMachineInput {
  id: PlayerId;
  loop?: boolean;
  speed?: number;
}

/**
 * Create the player state machine.
 * 
 * State diagram:
 * 
 * [idle] --(LOAD with adapter)--> [loading] --(success)--> [ready.paused]
 * [idle] --(LOAD without adapter)--> [waitingForAdapter] --(SET_ADAPTER)--> [loading]
 *                                                    \--(error)--> [error]
 * 
 * [ready]
 *   ├── [paused] --(PLAY)--> [playing]
 *   └── [playing] --(PAUSE)--> [paused]
 * 
 * [ready] --(LOAD)--> [loading] (allows reloading)
 * [error] --(LOAD)--> [loading] (allows retry)
 */
export const playerMachine = setup({
  types: {
    context: {} as PlayerMachineContext,
    events: {} as PlayerEvent,
    input: {} as PlayerMachineInput,
  },
  
  guards: {
    hasAdapter: ({ context }) => context.adapter !== null,
    hasPendingData: ({ context }) => context.pendingData !== null,
  },
  
  actions: {
    /**
     * Set adapter reference in context and log.
     */
    setAdapter: assign({
      adapter: ({ context, event }) => {
        if (event.type === "SET_ADAPTER") {
          console.log(`[PlayerMachine ${context.id}] Adapter set`);
          return event.adapter;
        }
        return context.adapter;
      },
    }),

    /**
     * Store animation data for later loading.
     */
    storePendingData: assign({
      pendingData: ({ context, event }) => {
        if (event.type === "LOAD") {
          console.log(`[PlayerMachine ${context.id}] Storing pending data (adapter not ready)`);
          return event.data;
        }
        return context.pendingData;
      },
    }),

    /**
     * Clear pending data after loading.
     */
    clearPendingData: assign({
      pendingData: () => null,
    }),

    /**
     * Start loading animation data.
     */
    startLoading: assign({
      status: () => "loading" as PlayerStatus,
      errorMessage: () => undefined,
    }),

    /**
     * Log loading start
     */
    logLoadStart: ({ context }) => {
      console.log(`[PlayerMachine ${context.id}] Starting to load animation`);
    },

    /**
     * Handle successful load.
     */
    onLoadSuccess: assign({
      status: () => "paused" as PlayerStatus,
      duration: ({ context }) => {
        const duration = context.adapter?.getDuration() ?? 0;
        console.log(`[PlayerMachine ${context.id}] Load success, duration: ${duration}s`);
        return duration;
      },
      currentTime: () => 0,
    }),

    /**
     * Handle load error.
     */
    onLoadError: assign({
      status: () => "error" as PlayerStatus,
      errorMessage: ({ context, event }) => {
        const message = (event.type === "LOAD_ERROR" || event.type === "ERROR") 
          ? event.message 
          : "Unknown error";
        console.error(`[PlayerMachine ${context.id}] Load error: ${message}`);
        return message;
      },
    }),

    /**
     * Call adapter.play() and update status.
     */
    playAnimation: assign({
      status: () => "playing" as PlayerStatus,
    }),

    /**
     * Execute play on the adapter.
     */
    executePlay: ({ context }) => {
      console.log(`[PlayerMachine ${context.id}] Play`);
      context.adapter?.play();
    },

    /**
     * Call adapter.pause() and update status.
     */
    pauseAnimation: assign({
      status: () => "paused" as PlayerStatus,
    }),

    /**
     * Execute pause on the adapter.
     */
    executePause: ({ context }) => {
      context.adapter?.pause();
    },

    /**
     * Call adapter.stop() and reset time.
     */
    stopAnimation: assign({
      status: () => "paused" as PlayerStatus,
      currentTime: () => 0,
    }),

    /**
     * Execute stop on the adapter.
     */
    executeStop: ({ context }) => {
      context.adapter?.stop();
    },

    /**
     * Seek to position and update time.
     */
    seekAnimation: assign({
      currentTime: ({ context, event }) => {
        if (event.type === "SEEK") {
          return event.progress * context.duration;
        }
        return context.currentTime;
      },
    }),

    /**
     * Execute seek on the adapter.
     */
    executeSeek: ({ context, event }) => {
      if (event.type === "SEEK") {
        context.adapter?.seek(event.progress);
      }
    },

    /**
     * Update loop setting.
     */
    setLoop: assign({
      loop: ({ event }) => {
        if (event.type === "SET_LOOP") {
          return event.loop;
        }
        return true;
      },
    }),

    /**
     * Execute setLoop on the adapter.
     */
    executeSetLoop: ({ context, event }) => {
      if (event.type === "SET_LOOP") {
        context.adapter?.setLoop(event.loop);
      }
    },

    /**
     * Update speed setting.
     */
    setSpeed: assign({
      speed: ({ event }) => {
        if (event.type === "SET_SPEED") {
          return event.speed;
        }
        return 1;
      },
    }),

    /**
     * Execute setSpeed on the adapter.
     */
    executeSetSpeed: ({ context, event }) => {
      if (event.type === "SET_SPEED") {
        context.adapter?.setSpeed(event.speed);
      }
    },

    /**
     * Update current time from adapter.
     */
    updateTime: assign({
      currentTime: ({ context }) => context.adapter?.getCurrentTime() ?? 0,
      duration: ({ context }) => context.adapter?.getDuration() ?? context.duration,
    }),
  },

  actors: {
    /**
     * Actor that loads animation data asynchronously.
     */
    loadAnimation: fromCallback<PlayerEvent, { adapter: PlayerAdapter | null; data: ArrayBuffer; id: PlayerId }>(
      ({ input, sendBack }) => {
        const { adapter, data, id } = input;
        
        console.log(`[LoadAnimation ${id}] Starting load, adapter:`, adapter ? 'present' : 'null');
        
        if (!adapter) {
          console.error(`[LoadAnimation ${id}] No adapter available`);
          sendBack({ type: "LOAD_ERROR", message: "No adapter available - player not mounted yet" });
          return;
        }

        adapter
          .loadLottie(data)
          .then(() => {
            console.log(`[LoadAnimation ${id}] Load successful`);
            sendBack({ type: "LOAD_SUCCESS" });
          })
          .catch((error: Error) => {
            console.error(`[LoadAnimation ${id}] Load failed:`, error.message);
            sendBack({ type: "LOAD_ERROR", message: error.message });
          });
      }
    ),
  },
}).createMachine({
  id: "player",
  
  context: ({ input }) => ({
    id: input.id,
    adapter: null,
    status: "idle",
    duration: 0,
    currentTime: 0,
    loop: input.loop ?? true,
    speed: input.speed ?? 1,
    errorMessage: undefined,
    pendingData: null,
  }),

  initial: "idle",

  on: {
    // Loop and speed can be changed at any time
    SET_LOOP: {
      actions: ["setLoop", "executeSetLoop"],
    },
    SET_SPEED: {
      actions: ["setSpeed", "executeSetSpeed"],
    },
  },

  states: {
    /**
     * Initial state - no animation loaded.
     * Can receive LOAD (stores data if no adapter) or SET_ADAPTER.
     */
    idle: {
      entry: assign({ status: () => "idle" as PlayerStatus }),
      
      on: {
        SET_ADAPTER: {
          actions: "setAdapter",
          target: "idle", // Stay in idle but check for pending data
        },
        LOAD: [
          {
            // If adapter is ready, go directly to loading
            guard: "hasAdapter",
            target: "loading",
            actions: ["storePendingData", "startLoading", "logLoadStart"],
          },
          {
            // If no adapter yet, store data and wait
            target: "waitingForAdapter",
            actions: "storePendingData",
          },
        ],
      },
    },

    /**
     * Waiting for adapter to be set after LOAD was received.
     */
    waitingForAdapter: {
      entry: assign({ status: () => "loading" as PlayerStatus }),
      
      on: {
        SET_ADAPTER: {
          actions: "setAdapter",
          target: "loading",
        },
        LOAD: {
          // Update pending data with new data
          actions: "storePendingData",
        },
      },
    },

    /**
     * Loading state - animation is being loaded.
     * Spawns loadAnimation actor to handle async loading.
     */
    loading: {
      entry: [
        assign({ status: () => "loading" as PlayerStatus }),
        "logLoadStart",
      ],
      
      invoke: {
        src: "loadAnimation",
        input: ({ context }) => ({
          adapter: context.adapter,
          data: context.pendingData!,
          id: context.id,
        }),
      },

      on: {
        LOAD_SUCCESS: {
          target: "ready",
          actions: ["onLoadSuccess", "clearPendingData"],
        },
        LOAD_ERROR: {
          target: "error",
          actions: ["onLoadError", "clearPendingData"],
        },
        // Allow new adapter to be set even during loading
        SET_ADAPTER: {
          actions: "setAdapter",
        },
      },
    },

    /**
     * Ready state - animation is loaded and can be controlled.
     * Has two sub-states: paused and playing.
     */
    ready: {
      initial: "paused",

      on: {
        // Allow reloading from ready state
        LOAD: {
          target: "loading",
          actions: ["storePendingData", "startLoading"],
        },
        SET_ADAPTER: {
          actions: "setAdapter",
        },
      },

      states: {
        /**
         * Paused sub-state - animation is loaded but not playing.
         */
        paused: {
          entry: ["pauseAnimation", "executePause"],

          on: {
            PLAY: {
              target: "playing",
              actions: ["playAnimation", "executePlay"],
            },
            SEEK: {
              actions: ["seekAnimation", "executeSeek"],
            },
            STOP: {
              actions: ["stopAnimation", "executeStop"],
            },
          },
        },

        /**
         * Playing sub-state - animation is actively playing.
         * TICK events update the current time display.
         */
        playing: {
          entry: ["playAnimation", "executePlay"],

          on: {
            PAUSE: {
              target: "paused",
              actions: ["pauseAnimation", "executePause"],
            },
            STOP: {
              target: "paused",
              actions: ["stopAnimation", "executeStop"],
            },
            SEEK: {
              actions: ["seekAnimation", "executeSeek"],
            },
            TICK: {
              actions: "updateTime",
            },
          },
        },
      },
    },

    /**
     * Error state - loading failed or runtime error occurred.
     * Can attempt to reload by sending LOAD event.
     */
    error: {
      entry: assign({ status: () => "error" as PlayerStatus }),

      on: {
        LOAD: [
          {
            guard: "hasAdapter",
            target: "loading",
            actions: ["storePendingData", "startLoading"],
          },
          {
            target: "waitingForAdapter",
            actions: "storePendingData",
          },
        ],
        SET_ADAPTER: {
          actions: "setAdapter",
        },
      },
    },
  },
});

/**
 * Helper to create a player machine with specific configuration.
 * This is the main entry point for creating player machine instances.
 * 
 * Usage:
 *   const actor = createActor(playerMachine, { input: { id: "lottie-web-1" } });
 *   actor.start();
 * 
 * @param _config - Configuration input (passed to createActor instead)
 */
export function createPlayerMachine(_config: PlayerMachineInput) {
  // In XState v5, we return the machine definition which can be used with createActor
  // The input will be passed to context factory function
  return playerMachine;
}
