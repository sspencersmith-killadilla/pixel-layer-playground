import { useRef, type ReactNode } from "react";

import { ACCEPT_ATTRIBUTE } from "@/lib/editor/imageFiles";
import { importImageFile, type ImportMode } from "@/lib/editor/importImage";

/** A button that opens the file picker for a local PNG, JPG or WebP image. */
export function ImagePickerButton({
  mode,
  className,
  label,
  children,
}: {
  mode: ImportMode;
  className?: string;
  /** Accessible name when the button shows only an icon */
  label?: string;
  children: ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        onClick={() => inputRef.current?.click()}
      >
        {children}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importImageFile(file, mode);
        }}
      />
    </>
  );
}
