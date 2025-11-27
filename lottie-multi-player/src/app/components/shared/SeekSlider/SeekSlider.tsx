import { memo } from "react";

type SeekSliderSize = "sm" | "md";

interface SeekSliderProps {
  label?: string;
  value?: number;
  defaultValue?: number;
  onChange: (progress: number) => void;
  disabled?: boolean;
  showLabel?: boolean;
  size?: SeekSliderSize;
}

const SIZE_CLASSES: Record<SeekSliderSize, { track: string; thumb: string }> = {
  sm: {
    track: "h-1",
    thumb: "[&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5",
  },
  md: {
    track: "h-1.5",
    thumb: "[&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4",
  },
};

export const SeekSlider = memo(function SeekSlider({
  label = "Seek",
  value,
  defaultValue = 0,
  onChange,
  disabled = false,
  showLabel = true,
  size = "md",
}: SeekSliderProps) {
  const sizeClasses = SIZE_CLASSES[size];
  const displayValue = value !== undefined ? value : undefined;
  const displayDefaultValue = value === undefined ? defaultValue : undefined;

  return (
    <div className={`flex items-center gap-3 flex-1 ${showLabel ? "min-w-[200px]" : ""}`}>
      {showLabel && (
        <label className="text-xs font-medium text-slate-500 whitespace-nowrap">
          {label}
        </label>
      )}
      <input
        type="range"
        min="0"
        max="100"
        value={displayValue}
        defaultValue={displayDefaultValue}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        disabled={disabled}
        className={`
          flex-1 ${sizeClasses.track} bg-slate-200 rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          ${sizeClasses.thumb}
          [&::-webkit-slider-thumb]:bg-indigo-500 [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:transition-transform
          [&::-webkit-slider-thumb]:hover:scale-110
          disabled:opacity-50 disabled:cursor-not-allowed
        `}
        aria-label={`${label} position`}
      />
    </div>
  );
});

export default SeekSlider;
