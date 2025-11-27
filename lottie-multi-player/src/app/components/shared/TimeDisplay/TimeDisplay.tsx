import { memo } from "react";
import { formatTime } from "../../../helpers";

interface TimeDisplayProps {
  currentTime: number;
  duration: number;
}

export const TimeDisplay = memo(function TimeDisplay({
  currentTime,
  duration,
}: TimeDisplayProps) {
  return (
    <div className="flex items-center justify-center gap-1 py-2 font-mono text-xs">
      <span className="text-slate-700 font-semibold">{formatTime(currentTime)}</span>
      <span className="text-slate-400">/</span>
      <span className="text-slate-400">{formatTime(duration)}</span>
    </div>
  );
});

export default TimeDisplay;
