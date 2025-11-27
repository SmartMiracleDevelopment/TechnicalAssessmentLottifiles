import { memo } from "react";
import type { GlobalPlaybackContext, GlobalPlaybackEvent } from "../machines/globalPlaybackMachine";
import { PlayIcon, PauseIcon, StopIcon } from "../icons";
import {
  ControlButton,
  ErrorBanner,
  SeekSlider,
  SpeedSelector,
  LoopToggle,
  Loader,
} from "./shared";

interface GlobalControlsProps {
  context: GlobalPlaybackContext;
  send: (event: GlobalPlaybackEvent) => void;
  isLoading: boolean;
}

/**
 * Global Controls Component
 * Unified controls for all players: play/pause/stop, seek, speed, loop.
 */
export const GlobalControls = memo(function GlobalControls({
  context,
  send,
  isLoading,
}: GlobalControlsProps) {
  const { isFileLoaded, isGlobalLoop, globalSpeed, errorMessage } = context;
  const isDisabled = !isFileLoaded || isLoading;

  return (
    <div className="space-y-3">
      {errorMessage && (
        <ErrorBanner
          message={errorMessage}
          onDismiss={() => send({ type: "CLEAR_ERROR" })}
        />
      )}

      <div className="flex items-center gap-6 flex-wrap">
        {/* Playback Buttons */}
        <div className="flex gap-2">
          <ControlButton
            icon={<PlayIcon className="w-5 h-5" />}
            onClick={() => send({ type: "PLAY_ALL" })}
            disabled={isDisabled}
            title="Play All"
            hoverColor="hover:bg-green-500 hover:text-white"
          />
          <ControlButton
            icon={<PauseIcon className="w-5 h-5" />}
            onClick={() => send({ type: "PAUSE_ALL" })}
            disabled={isDisabled}
            title="Pause All"
            hoverColor="hover:bg-amber-500 hover:text-white"
          />
          <ControlButton
            icon={<StopIcon className="w-5 h-5" />}
            onClick={() => send({ type: "STOP_ALL" })}
            disabled={isDisabled}
            title="Stop All"
            hoverColor="hover:bg-red-500 hover:text-white"
          />
        </div>

        <SeekSlider
          onChange={(progress) => send({ type: "SEEK_ALL", progress })}
          disabled={isDisabled}
        />

        <SpeedSelector
          value={globalSpeed}
          onChange={(speed) => send({ type: "SET_GLOBAL_SPEED", speed })}
          disabled={isDisabled}
        />

        <LoopToggle
          checked={isGlobalLoop}
          onChange={(loop) => send({ type: "SET_GLOBAL_LOOP", loop })}
          disabled={isDisabled}
        />
      </div>

      {isLoading && <Loader />}
    </div>
  );
});
