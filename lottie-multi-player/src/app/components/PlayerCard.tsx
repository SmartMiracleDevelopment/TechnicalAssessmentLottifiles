import { memo, useRef, useEffect, useCallback } from "react";
import { useSelector } from "@xstate/react";
import type { ActorRefFrom } from "xstate";
import type { playerMachine } from "../machines/playerMachine";
import type { PlayerAdapter, PlayerConfig } from "../types";
import { PlayIcon, PauseIcon, StopIcon } from "../icons";
import {
  ControlButton,
  CardHeader,
  PlayerContainer,
  TimeDisplay,
  SeekSlider,
  SpeedSelector,
  LoopToggle,
} from "./shared";

interface PlayerCardProps {
  config: PlayerConfig;
  actor: ActorRefFrom<typeof playerMachine>;
  createAdapter: () => PlayerAdapter;
}

/**
 * Player Card Component
 * Displays a single animation player with controls and status.
 */
export const PlayerCard = memo(function PlayerCard({
  config,
  actor,
  createAdapter,
}: PlayerCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const adapterRef = useRef<PlayerAdapter | null>(null);
  const hasMountedRef = useRef(false);

  const status = useSelector(actor, (s) => s.context.status);
  const currentTime = useSelector(actor, (s) => s.context.currentTime);
  const duration = useSelector(actor, (s) => s.context.duration);
  const loop = useSelector(actor, (s) => s.context.loop);
  const speed = useSelector(actor, (s) => s.context.speed);
  const errorMessage = useSelector(actor, (s) => s.context.errorMessage);

  const isPlaying = status === "playing";
  const isReady = status === "ready" || status === "playing" || status === "paused";
  const isLoading = status === "loading";
  const isError = status === "error";
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  useEffect(() => {
    if (!containerRef.current) return;
    if (adapterRef.current && hasMountedRef.current) return;

    const adapter = createAdapter();
    adapterRef.current = adapter;
    hasMountedRef.current = true;

    adapter.mount(containerRef.current, { loop: true, speed: 1 });
    actor.send({ type: "SET_ADAPTER", adapter });

    return () => {
      const snapshot = actor.getSnapshot();
      if (snapshot.status === "stopped") {
        adapterRef.current?.destroy();
        adapterRef.current = null;
        hasMountedRef.current = false;
      }
    };
  }, [createAdapter, actor]);

  const handlePlay = useCallback(() => actor.send({ type: "PLAY" }), [actor]);
  const handlePause = useCallback(() => actor.send({ type: "PAUSE" }), [actor]);
  const handleStop = useCallback(() => actor.send({ type: "STOP" }), [actor]);
  const handleSeek = useCallback(
    (progress: number) => actor.send({ type: "SEEK", progress }),
    [actor]
  );
  const handleSpeedChange = useCallback(
    (speed: number) => actor.send({ type: "SET_SPEED", speed }),
    [actor]
  );
  const handleLoopToggle = useCallback(
    (loop: boolean) => actor.send({ type: "SET_LOOP", loop }),
    [actor]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow">
      <CardHeader label={config.label} status={status} />

      <PlayerContainer
        ref={containerRef}
        isError={isError}
        isLoading={isLoading}
        errorMessage={errorMessage}
      />

      <TimeDisplay currentTime={currentTime} duration={duration} />

      <div className="px-4 pb-2">
        <SeekSlider
          value={progress}
          onChange={handleSeek}
          disabled={!isReady}
          showLabel={false}
          size="sm"
        />
      </div>

      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50">
        <div className="flex gap-1.5">
          {isPlaying ? (
            <ControlButton
              icon={<PauseIcon className="w-4 h-4" />}
              onClick={handlePause}
              disabled={!isReady}
              title="Pause"
              hoverColor="hover:bg-amber-500"
              size="sm"
            />
          ) : (
            <ControlButton
              icon={<PlayIcon className="w-4 h-4" />}
              onClick={handlePlay}
              disabled={!isReady}
              title="Play"
              hoverColor="hover:bg-green-500"
              size="sm"
            />
          )}
          <ControlButton
            icon={<StopIcon className="w-4 h-4" />}
            onClick={handleStop}
            disabled={!isReady}
            title="Stop"
            hoverColor="hover:bg-red-500"
            size="sm"
          />
        </div>

        <div className="flex items-center gap-3">
          <SpeedSelector
            value={speed}
            onChange={handleSpeedChange}
            disabled={!isReady}
            showLabel={false}
            size="sm"
          />
          <LoopToggle
            checked={loop}
            onChange={handleLoopToggle}
            disabled={!isReady}
            size="sm"
          />
        </div>
      </div>
    </div>
  );
});
