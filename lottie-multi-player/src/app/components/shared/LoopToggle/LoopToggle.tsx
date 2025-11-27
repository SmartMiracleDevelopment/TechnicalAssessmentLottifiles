import { memo } from "react";

type LoopToggleSize = "sm" | "md";

interface LoopToggleProps {
  checked: boolean;
  onChange: (loop: boolean) => void;
  disabled?: boolean;
  label?: string;
  size?: LoopToggleSize;
}

const SIZE_CLASSES: Record<LoopToggleSize, { checkbox: string; text: string }> = {
  sm: { checkbox: "w-3.5 h-3.5", text: "text-xs" },
  md: { checkbox: "w-4 h-4", text: "text-sm" },
};

export const LoopToggle = memo(function LoopToggle({
  checked,
  onChange,
  disabled = false,
  label = "Loop",
  size = "md",
}: LoopToggleProps) {
  const sizeClasses = SIZE_CLASSES[size];
  
  return (
    <label className={`flex items-center gap-1.5 cursor-pointer ${sizeClasses.text} text-slate-700`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className={`${sizeClasses.checkbox} accent-indigo-500 cursor-pointer`}
      />
      {label}
    </label>
  );
});

export default LoopToggle;
