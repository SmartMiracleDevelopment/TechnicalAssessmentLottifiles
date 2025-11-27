import { memo } from "react";
import { Spinner } from "../Spinner";

interface LoaderProps {
  message?: string;
}

export const Loader = memo(function Loader({
  message = "Loading animation...",
}: LoaderProps) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-600 text-sm">
      <Spinner size="sm" />
      <span>{message}</span>
    </div>
  );
});

export default Loader;
