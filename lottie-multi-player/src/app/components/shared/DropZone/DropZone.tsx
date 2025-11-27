import { memo, useCallback } from "react";
import { UploadIcon } from "../../../icons";
import { isValidFile } from "../../../helpers";
import { SUPPORTED_EXTENSIONS } from "../../../consts";
import type { PlayerId } from "../../../types";

interface DropZoneProps {
  isIdle: boolean;
  onFileSelect: (data: ArrayBuffer) => void;
  onError: (id: PlayerId, message: string) => void;
}

export const DropZone = memo(function DropZone({
  isIdle,
  onFileSelect,
  onError,
}: DropZoneProps) {
  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      if (!isValidFile(file)) {
        onError(
          "dotlottie-web" as PlayerId,
          `Invalid file type. Please select a ${SUPPORTED_EXTENSIONS.join(" or ")} file.`
        );
        event.target.value = "";
        return;
      }

      try {
        const data = await file.arrayBuffer();
        onFileSelect(data);
      } catch (error) {
        onError(
          "dotlottie-web" as PlayerId,
          `Failed to read file: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
      event.target.value = "";
    },
    [onFileSelect, onError]
  );

  const handleDrop = useCallback(
    async (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();

      const file = event.dataTransfer.files[0];
      if (!file) return;

      if (!isValidFile(file)) {
        onError(
          "dotlottie-web" as PlayerId,
          `Invalid file type. Please select a ${SUPPORTED_EXTENSIONS.join(" or ")} file.`
        );
        return;
      }

      try {
        const data = await file.arrayBuffer();
        onFileSelect(data);
      } catch (error) {
        onError(
          "dotlottie-web" as PlayerId,
          `Failed to read file: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    },
    [onFileSelect, onError]
  );

  const handleDragOver = useCallback((event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
  }, []);

  return (
    <section
      className={`
        bg-white border-2 border-dashed rounded-xl px-4 py-3
        transition-all cursor-pointer
        ${isIdle ? "border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/30" : "border-slate-200"}
      `}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <div className="flex items-center justify-center gap-4">
        <UploadIcon className="w-6 h-6 text-slate-400" />
        <p className="text-slate-500 text-sm">
          {isIdle ? "Drop .lottie or .json file here" : "Drop a new file to replace"}
        </p>
        <label className="relative inline-block">
          <input
            type="file"
            accept=".lottie,.json"
            onChange={handleFileChange}
            className="absolute inset-0 w-px h-px opacity-0"
          />
          <span className="inline-block px-4 py-1.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-sm font-medium rounded-lg cursor-pointer shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
            Browse
          </span>
        </label>
      </div>
    </section>
  );
});

export default DropZone;
