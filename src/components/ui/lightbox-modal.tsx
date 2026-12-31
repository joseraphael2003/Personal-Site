"use client";

import { useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { GalleryItem } from "@/data/portfolio";

// Shared by Close, Previous and Next. The focus ring is inset: outside the button it
// would sit on the dark stage, too faint in the light theme.
const CONTROL_CLASS =
  "cursor-pointer inline-flex size-11 items-center justify-center rounded-sm border border-edge-control bg-chip/90 text-muted hover:text-on-scrim light:hover:text-ink hover:border-muted transition-colors focus-visible:!outline-offset-[-2px]";

interface LightboxModalProps {
  items: GalleryItem[];
  index: number;
  originRect: DOMRect | null;
  onStep: (delta: -1 | 1) => void;
  onOpenChange: (open: boolean) => void;
}

/** Rendered only while open. */
export function LightboxModal({
  items,
  index,
  originRect,
  onStep,
  onOpenChange,
}: LightboxModalProps) {
  const [loaded, setLoaded] = useState(false);
  // The position is announced after a move only: on opening, the dialog title
  // already names the image.
  const [hasMoved, setHasMoved] = useState(false);
  const image = items[index];
  const name = image.caption;
  const hasMany = items.length > 1;

  const step = (delta: -1 | 1) => {
    setLoaded(false);
    setHasMoved(true);
    onStep(delta);
  };

  // Calculate click origin offset if rect is present
  const originX = originRect && typeof window !== "undefined"
    ? originRect.left + originRect.width / 2 - window.innerWidth / 2
    : 0;
  const originY = originRect && typeof window !== "undefined"
    ? originRect.top + originRect.height / 2 - window.innerHeight / 2
    : 0;

  return (
    <Dialog.Root open onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-scrim/85 backdrop-blur-md transition-opacity duration-200 animate-in fade-in motion-reduce:animate-none" />
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 md:p-10 pointer-events-none">
          {/* A gallery keeps one width, so Previous and Next do not move under
              the pointer as the image shape changes. */}
          <Dialog.Popup
            aria-label={name || "Image preview"}
            onKeyDown={(event) => {
              // Base UI stops arrow keys here, so a window listener never
              // sees them. Modified arrows stay with the browser.
              if (!hasMany || event.altKey || event.ctrlKey || event.metaKey) return;
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              step(event.key === "ArrowLeft" ? -1 : 1);
            }}
            className={`pointer-events-auto relative max-h-[88dvh] max-w-[94vw] sm:max-w-5xl overflow-hidden flex flex-col items-center rounded-sm border border-edge bg-raised p-2.5 sm:p-4 shadow-2xl focus:outline-none ${
              hasMany ? "w-full" : "w-auto"
            }`}
          >
            <motion.div
              initial={{
                opacity: 0,
                scale: 0.55,
                x: originX,
                y: originY,
              }}
              animate={{
                opacity: 1,
                scale: 1,
                x: 0,
                y: 0,
              }}
              transition={{
                type: "spring",
                stiffness: 380,
                damping: 30,
                mass: 0.7,
              }}
              className="relative w-full flex flex-col items-center"
            >
              <Dialog.Title className="sr-only">
                {name || "Image preview"}
              </Dialog.Title>
              {/* Close Button */}
              <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-20">
                <Dialog.Close className={CONTROL_CLASS}>
                  <X className="h-4 w-4" />
                  <span className="sr-only">Close modal</span>
                </Dialog.Close>
              </div>

              {/* Dynamic Natural Ratio Stage Viewer with Strict Containment */}
              <div
                className={`relative overflow-hidden rounded-sm bg-scrim/80 flex items-center justify-center max-w-full max-h-[80dvh] ${
                  hasMany ? "w-full" : ""
                } ${
                  !loaded
                    ? "min-h-[220px] min-w-[min(280px,100%)]"
                    : // Keeps a very wide image tall enough that Previous and
                      // Next stay clear of Close on narrow screens.
                      hasMany
                      ? "min-h-40"
                      : ""
                }`}
              >
                {/* Subtle pulse skeleton before decode */}
                {!loaded && (
                  <div className="absolute inset-0 bg-on-scrim/[0.06] animate-pulse rounded-sm" />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  // A fresh element per image: a late load event from the
                  // previous one cannot mark this one as loaded.
                  key={image.src}
                  src={image.src}
                  alt={name || "Lightbox image"}
                  onLoad={() => setLoaded(true)}
                  className={`w-auto h-auto max-w-full max-h-[78dvh] object-contain select-none rounded-sm transition-opacity duration-300 ${
                    loaded ? "opacity-100" : "opacity-0"
                  }`}
                  loading="eager"
                />
                {hasMany && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous image"
                      onClick={() => step(-1)}
                      className={`${CONTROL_CLASS} absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-10`}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next image"
                      onClick={() => step(1)}
                      className={`${CONTROL_CLASS} absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-10`}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
              {hasMany && (
                <p aria-live="polite" className="sr-only">
                  {hasMoved &&
                    `Image ${index + 1} of ${items.length}${name ? `: ${name}` : ""}`}
                </p>
              )}
            </motion.div>
          </Dialog.Popup>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
