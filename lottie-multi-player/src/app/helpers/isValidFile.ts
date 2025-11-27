import { SUPPORTED_EXTENSIONS } from "../consts";

/**
 * Validates if a file has a supported Lottie extension
 * @param file - The file to validate
 * @returns true if file extension is supported
 */
export function isValidFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

