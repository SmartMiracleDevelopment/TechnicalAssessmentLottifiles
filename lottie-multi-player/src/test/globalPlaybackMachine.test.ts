/**
 * Global Playback Machine Tests
 * 
 * Tests for the global XState machine that coordinates playback
 * across all player instances.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createActor } from 'xstate';
import { globalPlaybackMachine } from '../app/machines/globalPlaybackMachine';
import { playerMachine } from '../app/machines/playerMachine';
import type { PlayerId } from '../app/types';

describe('globalPlaybackMachine', () => {
  let mockAnimationData: ArrayBuffer;

  beforeEach(() => {
    mockAnimationData = new ArrayBuffer(100);
    vi.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should start in idle state', () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      expect(actor.getSnapshot().value).toBe('idle');
      expect(actor.getSnapshot().context.isFileLoaded).toBe(false);

      actor.stop();
    });

    it('should have default context values', () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      const context = actor.getSnapshot().context;
      expect(context.isGlobalLoop).toBe(true);
      expect(context.globalSpeed).toBe(1);
      expect(context.animationData).toBeNull();
      expect(context.errorMessage).toBeUndefined();
      expect(context.playerActors.size).toBe(0);

      actor.stop();
    });

    it('should have all player IDs in config', () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      const context = actor.getSnapshot().context;
      expect(context.playerIds).toContain('dotlottie-web');
      expect(context.playerIds).toContain('skottie');
      expect(context.playerIds).toContain('lottie-web-1');
      expect(context.playerIds).toContain('lottie-web-2');

      actor.stop();
    });
  });

  describe('REGISTER_PLAYER Event', () => {
    it('should register player actors', () => {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const playerActor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      playerActor.start();

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: playerActor,
      });

      const context = globalActor.getSnapshot().context;
      expect(context.playerActors.get('lottie-web-1')).toBe(playerActor);

      playerActor.stop();
      globalActor.stop();
    });

    it('should register multiple players', () => {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const player1 = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      player1.start();

      const player2 = createActor(playerMachine, {
        input: { id: 'dotlottie-web' },
      });
      player2.start();

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: player1,
      });

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'dotlottie-web' as PlayerId,
        actor: player2,
      });

      const context = globalActor.getSnapshot().context;
      expect(context.playerActors.size).toBe(2);

      player1.stop();
      player2.stop();
      globalActor.stop();
    });
  });

  describe('FILE_SELECTED Transition', () => {
    it('should transition from idle to loading on FILE_SELECTED', () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      actor.send({ type: 'FILE_SELECTED', data: mockAnimationData });

      expect(actor.getSnapshot().value).toBe('loading');
      expect(actor.getSnapshot().context.animationData).toBe(mockAnimationData);

      actor.stop();
    });

    it('should transition to ready after loading delay', async () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      actor.send({ type: 'FILE_SELECTED', data: mockAnimationData });

      // Wait for auto-transition to ready (500ms delay)
      await vi.waitFor(
        () => {
          expect(actor.getSnapshot().value).toBe('ready');
        },
        { timeout: 1000 }
      );

      expect(actor.getSnapshot().context.isFileLoaded).toBe(true);

      actor.stop();
    });

    it('should broadcast LOAD to all registered players', () => {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const playerActor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      playerActor.start();

      // Spy on player actor's send
      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: playerActor,
      });

      globalActor.send({ type: 'FILE_SELECTED', data: mockAnimationData });

      expect(sendSpy).toHaveBeenCalledWith({
        type: 'LOAD',
        data: mockAnimationData,
      });

      playerActor.stop();
      globalActor.stop();
    });
  });

  describe('PLAY_ALL and PAUSE_ALL Events', () => {
    async function setupReadyActor() {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const playerActor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      playerActor.start();

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: playerActor,
      });

      globalActor.send({ type: 'FILE_SELECTED', data: mockAnimationData });

      await vi.waitFor(
        () => {
          expect(globalActor.getSnapshot().value).toBe('ready');
        },
        { timeout: 1000 }
      );

      return { globalActor, playerActor };
    }

    it('should broadcast PLAY to all players on PLAY_ALL', async () => {
      const { globalActor, playerActor } = await setupReadyActor();
      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({ type: 'PLAY_ALL' });

      expect(sendSpy).toHaveBeenCalledWith({ type: 'PLAY' });

      playerActor.stop();
      globalActor.stop();
    });

    it('should broadcast PAUSE to all players on PAUSE_ALL', async () => {
      const { globalActor, playerActor } = await setupReadyActor();
      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({ type: 'PAUSE_ALL' });

      expect(sendSpy).toHaveBeenCalledWith({ type: 'PAUSE' });

      playerActor.stop();
      globalActor.stop();
    });

    it('should broadcast STOP to all players on STOP_ALL', async () => {
      const { globalActor, playerActor } = await setupReadyActor();
      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({ type: 'STOP_ALL' });

      expect(sendSpy).toHaveBeenCalledWith({ type: 'STOP' });

      playerActor.stop();
      globalActor.stop();
    });
  });

  describe('SEEK_ALL Event', () => {
    it('should broadcast SEEK with progress to all players', async () => {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const playerActor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      playerActor.start();

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: playerActor,
      });

      globalActor.send({ type: 'FILE_SELECTED', data: mockAnimationData });

      await vi.waitFor(
        () => {
          expect(globalActor.getSnapshot().value).toBe('ready');
        },
        { timeout: 1000 }
      );

      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({ type: 'SEEK_ALL', progress: 0.75 });

      expect(sendSpy).toHaveBeenCalledWith({ type: 'SEEK', progress: 0.75 });

      playerActor.stop();
      globalActor.stop();
    });
  });

  describe('SET_GLOBAL_LOOP and SET_GLOBAL_SPEED Events', () => {
    it('should update global loop and broadcast to players', () => {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const playerActor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      playerActor.start();

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: playerActor,
      });

      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({ type: 'SET_GLOBAL_LOOP', loop: false });

      expect(globalActor.getSnapshot().context.isGlobalLoop).toBe(false);
      expect(sendSpy).toHaveBeenCalledWith({ type: 'SET_LOOP', loop: false });

      playerActor.stop();
      globalActor.stop();
    });

    it('should update global speed and broadcast to players', () => {
      const globalActor = createActor(globalPlaybackMachine);
      globalActor.start();

      const playerActor = createActor(playerMachine, {
        input: { id: 'lottie-web-1' },
      });
      playerActor.start();

      globalActor.send({
        type: 'REGISTER_PLAYER',
        id: 'lottie-web-1' as PlayerId,
        actor: playerActor,
      });

      const sendSpy = vi.spyOn(playerActor, 'send');

      globalActor.send({ type: 'SET_GLOBAL_SPEED', speed: 2 });

      expect(globalActor.getSnapshot().context.globalSpeed).toBe(2);
      expect(sendSpy).toHaveBeenCalledWith({ type: 'SET_SPEED', speed: 2 });

      playerActor.stop();
      globalActor.stop();
    });
  });

  describe('PLAYER_ERROR Event', () => {
    it('should store error message in context', () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      actor.send({
        type: 'PLAYER_ERROR',
        id: 'lottie-web-1' as PlayerId,
        message: 'Failed to load animation',
      });

      expect(actor.getSnapshot().context.errorMessage).toBe(
        'lottie-web-1: Failed to load animation'
      );

      actor.stop();
    });

    it('should clear error on CLEAR_ERROR', () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      actor.send({
        type: 'PLAYER_ERROR',
        id: 'lottie-web-1' as PlayerId,
        message: 'Error',
      });

      expect(actor.getSnapshot().context.errorMessage).toBeDefined();

      actor.send({ type: 'CLEAR_ERROR' });

      expect(actor.getSnapshot().context.errorMessage).toBeUndefined();

      actor.stop();
    });
  });

  describe('Reload Animation', () => {
    it('should allow loading new file from ready state', async () => {
      const actor = createActor(globalPlaybackMachine);
      actor.start();

      // Load first file
      actor.send({ type: 'FILE_SELECTED', data: mockAnimationData });

      await vi.waitFor(
        () => {
          expect(actor.getSnapshot().value).toBe('ready');
        },
        { timeout: 1000 }
      );

      // Load new file
      const newData = new ArrayBuffer(200);
      actor.send({ type: 'FILE_SELECTED', data: newData });

      expect(actor.getSnapshot().value).toBe('loading');
      expect(actor.getSnapshot().context.animationData).toBe(newData);

      actor.stop();
    });
  });
});

