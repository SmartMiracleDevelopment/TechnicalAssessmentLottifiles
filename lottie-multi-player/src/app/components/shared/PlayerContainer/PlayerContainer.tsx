import { memo, forwardRef } from "react";
import { WarningIcon } from "../../../icons";
import { Spinner } from "../Spinner";

interface PlayerContainerProps {
  isError: boolean;
  isLoading: boolean;
  errorMessage?: string | null;
}

export const PlayerContainer = memo(
  forwardRef<HTMLDivElement, PlayerContainerProps>(function PlayerContainer(
    { isError, isLoading, errorMessage },
    ref
  ) {
    return (
      <div className="relative aspect-video bg-[repeating-conic-gradient(#e2e8f0_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] bg-slate-50">
        {isError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 bg-red-50 text-center">
            <WarningIcon className="w-8 h-8 text-red-400 mb-3" />
            <p className="text-red-600 text-xs leading-relaxed max-w-[200px]">
              {errorMessage || "An error occurred"}
            </p>
          </div>
        ) : (
          <>
            <div ref={ref} className="absolute inset-0 flex items-center justify-center" />
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/90">
                <Spinner />
              </div>
            )}
          </>
        )}
      </div>
    );
  })
);

export default PlayerContainer;
