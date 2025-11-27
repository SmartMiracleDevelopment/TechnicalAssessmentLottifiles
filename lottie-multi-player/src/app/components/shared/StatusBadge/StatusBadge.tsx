import { memo } from "react";
import type { PlayerStatus } from "../../../types";
import { STATUS_STYLES } from "../../../consts";

interface StatusBadgeProps {
  status: PlayerStatus;
}

export const StatusBadge = memo(function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
});

export default StatusBadge;
