import { memo } from "react";

type SpinnerSize = "sm" | "md";

interface SpinnerProps {
  size?: SpinnerSize;
}

const SIZE_CLASSES: Record<SpinnerSize, string> = {
  sm: "w-4 h-4 border-2",
  md: "w-8 h-8 border-3",
};

export const Spinner = memo(function Spinner({ size = "md" }: SpinnerProps) {
  return (
    <div
      className={`${SIZE_CLASSES[size]} border-slate-200 border-t-indigo-500 rounded-full animate-spin`}
    />
  );
});

export default Spinner;

