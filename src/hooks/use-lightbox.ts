"use client";

import { useCallback, useState } from "react";
import { GalleryItem } from "@/data/portfolio";

interface LightboxView {
  items: GalleryItem[];
  index: number;
  originRect: DOMRect | null;
}

export function useLightbox() {
  const [view, setView] = useState<LightboxView | null>(null);

  const open = useCallback(
    (items: GalleryItem[], index: number, originRect: DOMRect | null) => {
      setView({ items, index, originRect });
    },
    []
  );

  // Previous (-1) or next (1), wrapping at the ends.
  const step = useCallback((delta: -1 | 1) => {
    setView(
      (current) =>
        current && {
          ...current,
          index:
            (current.index + delta + current.items.length) %
            current.items.length,
        }
    );
  }, []);

  const onOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) setView(null);
  }, []);

  return { view, open, step, onOpenChange };
}
