import { memo } from "react";
import type { PlayerStatus } from "../../../types";
import { StatusBadge } from "../StatusBadge";

interface CardHeaderProps {
  label: string;
  status: PlayerStatus;
}

export const CardHeader = memo(function CardHeader({ label, status }: CardHeaderProps) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
      <h3 className="text-sm font-semibold text-slate-700">{label}</h3>
      <StatusBadge status={status} />
    </div>
  );
});

export default CardHeader;
