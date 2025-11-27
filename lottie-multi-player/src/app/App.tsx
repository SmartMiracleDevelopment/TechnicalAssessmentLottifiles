import { useCallback, useEffect, useState } from "react";
import { useMachine } from "@xstate/react";
import { globalPlaybackMachine } from "./machines/globalPlaybackMachine";
import { GlobalControls } from "./components/GlobalControls";
import { PlayerGrid } from "./components/PlayerGrid";
import { Header, Footer, DropZone } from "./components/shared";
import { getPlayerActors } from "./helpers";
import { PLAYER_CONFIGS, type PlayerId } from "./types";

export default function App() {
  const [state, send] = useMachine(globalPlaybackMachine);
  const playerActors = getPlayerActors();
  const [, setActorsRegistered] = useState(false);

  useEffect(() => {
    if (state.context.playerActors.size === PLAYER_CONFIGS.length) {
      setActorsRegistered(true);
      return;
    }
    playerActors.forEach((actor, id) => {
      send({ type: "REGISTER_PLAYER", id, actor });
    });
    setActorsRegistered(true);
  }, [playerActors, send, state.context.playerActors.size]);

  const handleFileSelect = useCallback(
    (data: ArrayBuffer) => send({ type: "FILE_SELECTED", data }),
    [send]
  );

  const handleError = useCallback(
    (id: PlayerId, message: string) => send({ type: "PLAYER_ERROR", id, message }),
    [send]
  );

  const isLoading = state.matches("loading");
  const isIdle = state.matches("idle");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header title="Multi Lottie Player" />

      <main className="flex-1 p-6 max-w-7xl mx-auto w-full space-y-6">
        <DropZone
          isIdle={isIdle}
          onFileSelect={handleFileSelect}
          onError={handleError}
        />

        <GlobalControls
          context={state.context}
          send={send}
          isLoading={isLoading}
        />

        <PlayerGrid playerActors={playerActors} />
      </main>

      <Footer text="Test assignment by Mikhail Butuzov" />
    </div>
  );
}
