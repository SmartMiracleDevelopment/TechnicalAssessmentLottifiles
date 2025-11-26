/**
 * Player Machine Tests
 * 
 * Tests for the per-player XState machine that manages individual animation
 * player lifecycle and playback state.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createActor } from 'xstate';
import { playerMachine } from '../app/machines/playerMachine';
import type { PlayerAdapter } from '../app/types';

/**
 * Create a mock PlayerAdapter for testing.
 * All methods are mocked with vi.fn() for easy assertion.
 */
function createMockAdapter(): PlayerAdapter {
  return {
    mount: vi.fn(),
    loadLottie: vi.fn().mockResolvedValue(undefined),
    play: vi.fn(),
    pause: vi.fn(),
    stop: vi.fn(),
    seek: vi.fn(),
    setLoop: vi.fn(),
    setSpeed: vi.fn(),
    getCurrentTime: vi.fn().mockReturnValue(0),
    getDuration: vi.fn().mockReturnValue(10),
    destroy: vi.fn(),
  };
}

describe('playerMachine', () => {
  let mockAdapter: PlayerAdapter;
  let mockAnimationData: ArrayBuffer;

  beforeEach(() => {
    mockAdapter = createMockAdapter();
    mockAnimationData = new ArrayBuffer(100);
    vi.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should start in idle state', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      expect(actor.getSnapshot().value).toBe('idle');
      expect(actor.getSnapshot().context.status).toBe('idle');

      actor.stop();
    });

    it('should initialize with default context values', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      const context = actor.getSnapshot().context;
      expect(context.id).toBe('lottie-web-1');
      expect(context.adapter).toBeNull();
      expect(context.duration).toBe(0);
      expect(context.currentTime).toBe(0);
      expect(context.loop).toBe(true);
      expect(context.speed).toBe(1);

      actor.stop();
    });

    it('should respect custom initial values', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'skottie', loop: false, speed: 2 },
      });
      actor.start();

      const context = actor.getSnapshot().context;
      expect(context.id).toBe('skottie');
      expect(context.loop).toBe(false);
      expect(context.speed).toBe(2);

      actor.stop();
    });
  });

  describe('SET_ADAPTER Event', () => {
    it('should store adapter in context', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });

      expect(actor.getSnapshot().context.adapter).toBe(mockAdapter);

      actor.stop();
    });
  });

  describe('LOAD Transition', () => {
    it('should transition from idle to loading on LOAD', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      // Set adapter first
      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      
      // Send LOAD event
      actor.send({ type: 'LOAD', data: mockAnimationData });

      expect(actor.getSnapshot().value).toBe('loading');
      expect(actor.getSnapshot().context.status).toBe('loading');

      actor.stop();
    });

    it('should call adapter.loadLottie during loading', async () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      // Wait for async load
      await vi.waitFor(() => {
        expect(mockAdapter.loadLottie).toHaveBeenCalledWith(mockAnimationData);
      });

      actor.stop();
    });

    it('should transition to ready.paused on successful load', async () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      // Wait for transition to ready
      await vi.waitFor(() => {
        expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      });

      expect(actor.getSnapshot().context.status).toBe('paused');

      actor.stop();
    });

    it('should transition to error on load failure', async () => {
      const failingAdapter = createMockAdapter();
      failingAdapter.loadLottie = vi.fn().mockRejectedValue(new Error('Load failed'));

      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: failingAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      // Wait for transition to error
      await vi.waitFor(() => {
        expect(actor.getSnapshot().value).toBe('error');
      });

      expect(actor.getSnapshot().context.status).toBe('error');
      expect(actor.getSnapshot().context.errorMessage).toContain('Load failed');

      actor.stop();
    });
  });

  describe('PLAY and PAUSE Transitions', () => {
    async function getReadyActor() {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      await vi.waitFor(() => {
        expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      });

      return actor;
    }

    it('should transition from paused to playing on PLAY', async () => {
      const actor = await getReadyActor();

      actor.send({ type: 'PLAY' });

      expect(actor.getSnapshot().matches({ ready: 'playing' })).toBe(true);
      expect(actor.getSnapshot().context.status).toBe('playing');
      expect(mockAdapter.play).toHaveBeenCalled();

      actor.stop();
    });

    it('should transition from playing to paused on PAUSE', async () => {
      const actor = await getReadyActor();

      actor.send({ type: 'PLAY' });
      actor.send({ type: 'PAUSE' });

      expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      expect(actor.getSnapshot().context.status).toBe('paused');
      expect(mockAdapter.pause).toHaveBeenCalled();

      actor.stop();
    });

    it('should call adapter.stop and reset time on STOP', async () => {
      const actor = await getReadyActor();

      actor.send({ type: 'PLAY' });
      actor.send({ type: 'STOP' });

      expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      expect(actor.getSnapshot().context.currentTime).toBe(0);
      expect(mockAdapter.stop).toHaveBeenCalled();

      actor.stop();
    });
  });

  describe('SEEK Event', () => {
    it('should update currentTime and call adapter.seek', async () => {
      (mockAdapter.getDuration as ReturnType<typeof vi.fn>).mockReturnValue(10);

      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      await vi.waitFor(() => {
        expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      });

      actor.send({ type: 'SEEK', progress: 0.5 });

      expect(mockAdapter.seek).toHaveBeenCalledWith(0.5);
      // currentTime should be progress * duration = 0.5 * 10 = 5
      expect(actor.getSnapshot().context.currentTime).toBe(5);

      actor.stop();
    });
  });

  describe('SET_LOOP and SET_SPEED Events', () => {
    it('should update loop setting', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1', loop: true },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'SET_LOOP', loop: false });

      expect(actor.getSnapshot().context.loop).toBe(false);
      expect(mockAdapter.setLoop).toHaveBeenCalledWith(false);

      actor.stop();
    });

    it('should update speed setting', () => {
      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1', speed: 1 },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'SET_SPEED', speed: 2 });

      expect(actor.getSnapshot().context.speed).toBe(2);
      expect(mockAdapter.setSpeed).toHaveBeenCalledWith(2);

      actor.stop();
    });
  });

  describe('TICK Event', () => {
    it('should update currentTime from adapter while playing', async () => {
      (mockAdapter.getCurrentTime as ReturnType<typeof vi.fn>).mockReturnValue(3.5);

      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: mockAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      await vi.waitFor(() => {
        expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      });

      actor.send({ type: 'PLAY' });
      actor.send({ type: 'TICK' });

      expect(mockAdapter.getCurrentTime).toHaveBeenCalled();
      expect(actor.getSnapshot().context.currentTime).toBe(3.5);

      actor.stop();
    });
  });

  describe('Error Recovery', () => {
    it('should allow LOAD from error state', async () => {
      const failingAdapter = createMockAdapter();
      let loadCount = 0;
      failingAdapter.loadLottie = vi.fn().mockImplementation(() => {
        loadCount++;
        if (loadCount === 1) {
          return Promise.reject(new Error('First load failed'));
        }
        return Promise.resolve();
      });

      const actor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      actor.start();

      actor.send({ type: 'SET_ADAPTER', adapter: failingAdapter });
      actor.send({ type: 'LOAD', data: mockAnimationData });

      // Wait for error state
      await vi.waitFor(() => {
        expect(actor.getSnapshot().value).toBe('error');
      });

      // Try loading again
      actor.send({ type: 'LOAD', data: mockAnimationData });

      // Should be in loading state
      expect(actor.getSnapshot().value).toBe('loading');

      // Wait for success
      await vi.waitFor(() => {
        expect(actor.getSnapshot().matches({ ready: 'paused' })).toBe(true);
      });

      actor.stop();
    });
  });
});

