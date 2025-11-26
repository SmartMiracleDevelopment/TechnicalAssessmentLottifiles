/**
 * Vitest Setup File
 * 
 * This file runs before all tests and sets up the testing environment.
 */

import '@testing-library/dom'

// Mock for requestAnimationFrame (using globalThis for cross-environment compatibility)
globalThis.requestAnimationFrame = (callback: FrameRequestCallback): number => {
  return setTimeout(() => callback(Date.now()), 16) as unknown as number;
};

globalThis.cancelAnimationFrame = (id: number): void => {
  clearTimeout(id);
};
