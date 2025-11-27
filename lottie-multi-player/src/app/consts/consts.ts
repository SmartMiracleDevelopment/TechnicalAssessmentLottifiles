import type { PlayerStatus } from "../types";

/**
 * Supported file extensions for Lottie animations
 */
export const SUPPORTED_EXTENSIONS = [".lottie", ".json"] as const;

/**
 * Available playback speed options
 */
export const SPEED_OPTIONS = [
  { value: 0.25, label: "0.25x" },
  { value: 0.5, label: "0.5x" },
  { value: 0.75, label: "0.75x" },
  { value: 1, label: "1x" },
  { value: 1.5, label: "1.5x" },
  { value: 2, label: "2x" },
  { value: 3, label: "3x" },
] as const;

/**
 * CSS class mappings for player status badges
 */
export const STATUS_STYLES: Record<PlayerStatus, string> = {
  idle: "bg-slate-100 text-slate-500",
  loading: "bg-blue-100 text-blue-600",
  ready: "bg-amber-100 text-amber-600",
  playing: "bg-green-100 text-green-600",
  paused: "bg-amber-100 text-amber-600",
  error: "bg-red-100 text-red-600",
};

