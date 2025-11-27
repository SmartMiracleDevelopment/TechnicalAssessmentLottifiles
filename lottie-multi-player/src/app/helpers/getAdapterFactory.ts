import type { PlayerAdapter } from "../types";
import { createLottieWebPlayerAdapter } from "../players/lottieWebPlayer";
import { createDotLottiePlayerAdapter } from "../players/dotLottiePlayer";
import { createSkottiePlayerAdapter } from "../players/skottiePlayer";

/**
 * Returns the appropriate player adapter factory based on implementation type
 * @param implementation - The player implementation identifier
 * @returns Factory function that creates a PlayerAdapter
 */
export function getAdapterFactory(implementation: string): () => PlayerAdapter {
  switch (implementation) {
    case "dotlottie-web":
      return createDotLottiePlayerAdapter;
    case "skottie":
      return createSkottiePlayerAdapter;
    case "lottie-web":
    default:
      return createLottieWebPlayerAdapter;
  }
}

