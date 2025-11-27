import { memo } from "react";

type ControlButtonSize = "sm" | "md";

interface ControlButtonProps {
  icon: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  title: string;
  hoverColor: string;
  size?: ControlButtonSize;
}

const SIZE_CLASSES: Record<ControlButtonSize, string> = {
  sm: "w-9 h-9 rounded-lg",
  md: "w-11 h-11 rounded-xl",
};

export const ControlButton = memo(function ControlButton({
  icon,
  onClick,
  disabled,
  title,
  hoverColor,
  size = "md",
}: ControlButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`
        flex items-center justify-center
        ${SIZE_CLASSES[size]}
        bg-white text-slate-600 shadow-sm border border-slate-100
        transition-all cursor-pointer
        ${hoverColor} hover:text-white hover:-translate-y-0.5 hover:shadow-md
        disabled:opacity-50 disabled:cursor-not-allowed 
        disabled:hover:translate-y-0 disabled:hover:shadow-sm
        disabled:hover:bg-white disabled:hover:text-slate-600
      `}
    >
      {icon}
    </button>
  );
});

export default ControlButton;
