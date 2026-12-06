import { useEffect, useState } from "react";

import { getCachedImageElement, loadImageElement } from "@/lib/editor/imageFiles";

/** The decoded image for a source URL, or null while it loads. */
export function useImageElement(src: string): HTMLImageElement | null {
  const [element, setElement] = useState<HTMLImageElement | null>(() =>
    getCachedImageElement(src),
  );

  useEffect(() => {
    let cancelled = false;
    setElement(getCachedImageElement(src));
    loadImageElement(src)
      .then((loaded) => {
        if (!cancelled) setElement(loaded);
      })
      .catch(() => {
        if (!cancelled) setElement(null);
      });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return element;
}
