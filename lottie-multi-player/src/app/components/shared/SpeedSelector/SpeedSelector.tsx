import { memo } from "react";
import { SPEED_OPTIONS } from "../../../consts";

type SpeedSelectorSize = "sm" | "md";

interface SpeedSelectorProps {
  value: number;
  onChange: (speed: number) => void;
  disabled?: boolean;
  label?: string;
  showLabel?: boolean;
  size?: SpeedSelectorSize;
}

const SIZE_CLASSES: Record<SpeedSelectorSize, string> = {
  sm: "px-2 py-1.5 rounded-md text-xs",
  md: "px-3 py-2 rounded-lg text-sm min-w-[80px]",
};

export const SpeedSelector = memo(function SpeedSelector({
  value,
  onChange,
  disabled = false,
  label = "Speed",
  showLabel = true,
  size = "md",
}: SpeedSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      {showLabel && (
        <label className="text-xs font-medium text-slate-500">{label}</label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className={`
          ${SIZE_CLASSES[size]}
          border border-slate-200 bg-white text-slate-700
          cursor-pointer hover:border-indigo-400 
          disabled:opacity-50 disabled:cursor-not-allowed
        `}
        aria-label="Playback speed"
      >
        {SPEED_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
});

export default SpeedSelector;
