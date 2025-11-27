import { memo } from "react";

interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

export const ErrorBanner = memo(function ErrorBanner({
  message,
  onDismiss,
}: ErrorBannerProps) {
  return (
    <div className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-red-600">
      <span className="text-base">⚠️</span>
      <span className="flex-1 text-sm">{message}</span>
      <button
        onClick={onDismiss}
        className="text-xl leading-none hover:text-red-800 px-1"
        aria-label="Dismiss error"
      >
        ×
      </button>
    </div>
  );
});

export default ErrorBanner;

