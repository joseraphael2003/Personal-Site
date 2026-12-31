"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import Draggable from "gsap/Draggable";
import { GalleryItem } from "@/data/portfolio";

if (typeof window !== "undefined") {
  gsap.registerPlugin(Draggable);
}

interface DraggableMarqueeProps {
  items: GalleryItem[];
  speed?: number;
  className?: string;
  itemClassName?: string;
  pauseOnHover?: boolean;
  onItemClick?: (index: number, item?: GalleryItem, rect?: DOMRect) => void;
  selectedIndex?: number;
  /** Names the region and its Pause button, e.g. "VITRO photos". */
  label: string;
}

export function DraggableMarquee({
  items = [],
  speed = 0.6,
  className = "",
  itemClassName = "",
  pauseOnHover = true,
  onItemClick,
  selectedIndex,
  label,
}: DraggableMarqueeProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Draggable | null>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  // Read inside the GSAP ticker so a preference/visibility change never
  // re-creates the Draggable + ticker setup below.
  const prefersReducedMotionRef = useRef(false);
  const isVisibleRef = useRef(true);
  const pausedRef = useRef(false);
  // The control keyboard focus is on (the region or a thumbnail), if any.
  const keyboardFocusRef = useRef<HTMLElement | null>(null);
  const [paused, setPaused] = useState(false);
  // How many sets of `items` are rendered; follows the measured width.
  const [copies, setCopies] = useState(3);
  const canMove = items.length > 1;

  // Duplicate items to enable continuous wrapping
  const duplicatedItems = useMemo(() => {
    if (items.length <= 1) return items;
    return Array.from({ length: copies }).flatMap(() => items);
  }, [items, copies]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => {
      prefersReducedMotionRef.current = query.matches;
    };

    syncPreference();
    query.addEventListener("change", syncPreference);

    return () => query.removeEventListener("change", syncPreference);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry) isVisibleRef.current = entry.isIntersecting;
    });
    observer.observe(root);

    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    if (!rootRef.current || !trackRef.current || items.length <= 1) return;

    const root = rootRef.current;
    const track = trackRef.current;

    let singleSetWidth = 0;
    let x = 0;
    let throwVelocity = 0;
    let isPointerOver = false;
    let isDragging = false;
    let lastDragX = 0;
    let lastDragTime = 0;
    let resizeRaf: number | null = null;

    let wrapValue = (val: number) => val;
    const setX = gsap.quickSetter(track, "x", "px");

    const getGap = () => {
      const styles = window.getComputedStyle(track);
      return parseFloat(styles.columnGap || styles.gap || "0");
    };

    const buildWrap = () => {
      const min = -singleSetWidth;
      const max = 0;
      const wrap = gsap.utils.wrap(min, max);
      // wrap(0) is `min`, which looks the same but shows the hidden copies; rest
      // on the originals instead, so focus can return to a real thumbnail.
      wrapValue = (val) => {
        const wrapped = wrap(val);
        return wrapped === min ? max : wrapped;
      };
    };

    const getProgressInLoop = () => {
      if (!singleSetWidth) return 0;
      const min = -singleSetWidth;
      const max = 0;
      const range = max - min;
      if (!range) return 0;

      let wrapped = x;
      while (wrapped < min) wrapped += range;
      while (wrapped > max) wrapped -= range;
      return (wrapped - min) / range;
    };

    // Shows a focused thumbnail fully, moving the track as little as possible.
    // `x` is not wrapped meanwhile, or a thumbnail near the seam would jump away.
    const reveal = () => {
      // Browsers scroll even clipped parents to show a focused element.
      root.scrollLeft = 0;
      const target = keyboardFocusRef.current;
      if (!target || target === root) return;

      const rootRect = root.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const offset = targetRect.left - track.getBoundingClientRect().left;
      // Keep clear of the Pause control painted over the right-hand corner
      // (an empty rect when it is hidden for reduced motion).
      const control = pauseRef.current?.firstElementChild?.getBoundingClientRect();
      const covered = control?.width ? rootRect.right - control.left : 0;
      const min = -offset;
      const max = Math.min(0, rootRect.width - covered - targetRect.width - offset);

      // `x` and `x - singleSetWidth` look the same: start from the nearer one.
      const near = gsap.utils.clamp(min, max, x);
      const far = gsap.utils.clamp(min, max, x - singleSetWidth);
      x =
        Math.abs(far - (x - singleSetWidth)) < Math.abs(near - x) ? far : near;
      setX(x);
    };

    const hold = (element: HTMLElement) => {
      keyboardFocusRef.current = element;
      throwVelocity = 0;
      reveal();
    };

    const setProgressInLoop = (progress: number) => {
      if (!singleSetWidth) return;
      const min = -singleSetWidth;
      const max = 0;
      const range = max - min;
      x = min + range * progress;
      x = wrapValue(x);
      setX(x);
      if (dragRef.current) {
        dragRef.current.update();
      }
    };

    const measure = () => {
      const children = Array.from(track.children) as HTMLElement[];
      const firstSetChildren = children.slice(0, items.length);
      const gap = getGap();

      if (!firstSetChildren.length) return;

      const prevProgress = getProgressInLoop();
      const widths = firstSetChildren.reduce(
        (sum, child) => sum + child.getBoundingClientRect().width,
        0
      );

      singleSetWidth = widths + gap * firstSetChildren.length;
      buildWrap();

      const held = keyboardFocusRef.current;
      if (held && held !== root) {
        reveal();
      } else if (!Number.isFinite(prevProgress)) {
        x = wrapValue(0);
        setX(x);
      } else {
        setProgressInLoop(prevProgress);
      }
    };

    const scheduleMeasure = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        measure();
        if (singleSetWidth > 0) {
          // Enough sets to fill the root while one of them scrolls past.
          setCopies(
            Math.max(3, Math.ceil(root.clientWidth / singleSetWidth) + 1)
          );
        }
      });
    };

    const update = () => {
      const prefersReducedMotion = prefersReducedMotionRef.current;
      // A shrinking clone count can remove the focused node without a focusout.
      if (keyboardFocusRef.current && !keyboardFocusRef.current.isConnected) {
        keyboardFocusRef.current = null;
      }
      const isHeld = keyboardFocusRef.current !== null;
      const isStopped = pausedRef.current || isHeld;
      if (isStopped) throwVelocity = 0;

      if (!isDragging) {
        // Auto-advance only while visible and only when motion is welcome.
        if (
          !isStopped &&
          !prefersReducedMotion &&
          isVisibleRef.current &&
          !(pauseOnHover && isPointerOver)
        ) {
          x -= speed;
        }
        if (!prefersReducedMotion) {
          x += throwVelocity;
        }
        throwVelocity *= 0.975;
        if (Math.abs(throwVelocity) < 0.01) {
          throwVelocity = 0;
        }
      }
      if (!isHeld) x = wrapValue(x);
      setX(x);
    };

    measure();

    const draggables = Draggable.create(track, {
      type: "x",
      allowContextMenu: true,
      dragClickables: true,
      onPress() {
        isDragging = true;
        throwVelocity = 0;
        this.x = x;
        lastDragX = this.x;
        lastDragTime = performance.now();
      },
      onDrag() {
        const now = performance.now();
        const dx = this.x - lastDragX;
        const dt = now - lastDragTime;
        x = wrapValue(this.x);
        setX(x);
        this.x = x;

        if (dt > 0) {
          const sampledVelocity = (dx / dt) * 16.67;
          // Apply minimal momentum only on high-speed intentional flicks
          if (!prefersReducedMotionRef.current && Math.abs(sampledVelocity) > 2) {
            throwVelocity = gsap.utils.clamp(-25, 25, sampledVelocity * 0.8);
          } else {
            throwVelocity = 0;
          }
        }
        lastDragX = this.x;
        lastDragTime = now;
      },
      onRelease() {
        isDragging = false;
      },
    });

    dragRef.current = draggables[0] || null;

    const handleMouseEnter = () => {
      isPointerOver = true;
    };
    const handleMouseLeave = () => {
      isPointerOver = false;
    };

    if (pauseOnHover) {
      root.addEventListener("mouseenter", handleMouseEnter);
      root.addEventListener("mouseleave", handleMouseLeave);
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const target = event.target as HTMLElement;

      if (target === root) {
        hold(root);
        x = wrapValue(x - direction * root.clientWidth * 0.35);
        setX(x);
        return;
      }

      // On a thumbnail: step through the originals, stopping at the ends.
      const children = Array.from(track.children) as HTMLElement[];
      const current = children.indexOf(target) % items.length;
      const next =
        children[gsap.utils.clamp(0, items.length - 1, current + direction)];
      next.focus({ preventScroll: true });
      // A thumbnail focused by mouse may not count as focus-visible yet.
      hold(next);
    };

    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      if (target.matches(":focus-visible")) hold(target);
    };
    const handleFocusOut = () => {
      keyboardFocusRef.current = null;
    };
    // The focus scroll can land after `focusin`; the root never scrolls.
    const handleScroll = () => {
      root.scrollLeft = 0;
    };

    root.addEventListener("keydown", handleKeyDown);
    root.addEventListener("focusin", handleFocusIn);
    root.addEventListener("focusout", handleFocusOut);
    root.addEventListener("scroll", handleScroll);
    window.addEventListener("resize", scheduleMeasure);

    const sizeObserver = new ResizeObserver(() => {
      scheduleMeasure();
    });
    sizeObserver.observe(root);
    sizeObserver.observe(track);

    gsap.ticker.add(update);

    return () => {
      root.removeEventListener("keydown", handleKeyDown);
      root.removeEventListener("focusin", handleFocusIn);
      root.removeEventListener("focusout", handleFocusOut);
      root.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", scheduleMeasure);
      if (pauseOnHover) {
        root.removeEventListener("mouseenter", handleMouseEnter);
        root.removeEventListener("mouseleave", handleMouseLeave);
      }
      gsap.ticker.remove(update);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      sizeObserver.disconnect();
      if (dragRef.current) {
        dragRef.current.kill();
        dragRef.current = null;
      }
    };
  }, [items, speed, pauseOnHover]);

  if (!items.length) return null;

  const togglePaused = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  return (
    <div className="relative">
      <div
        ref={rootRef}
        tabIndex={canMove ? 0 : undefined}
        role="region"
        aria-label={label}
        className={`marquee-region relative w-full overflow-hidden cursor-grab active:cursor-grabbing select-none ${className}`}
      >
        <div
          ref={trackRef}
          className="flex w-max items-center gap-3 py-1 will-change-transform"
        >
          {duplicatedItems.map((item, index) => {
            const originalIndex = index % items.length;
            const isSelected = selectedIndex === originalIndex;

            return (
              <button
                type="button"
                key={`${item.src}-${index}`}
                onClick={(e) => onItemClick?.(originalIndex, item, e.currentTarget.getBoundingClientRect())}
                className={`marquee-thumb shrink-0 text-left transition-all rounded-sm overflow-hidden border cursor-pointer ${
                  isSelected
                    ? "border-accent-hover ring-1 ring-accent-hover"
                    : "border-edge hover:border-edge-strong"
                } ${itemClassName}`}
                aria-label={item.caption || `Image ${originalIndex + 1}`}
                aria-hidden={index >= items.length ? "true" : undefined}
                tabIndex={index >= items.length ? -1 : 0}
              >
                <div className="relative aspect-video w-32 sm:w-40 lg:w-44 bg-chip">
                  <Image
                    src={item.src}
                    alt={item.caption || "Thumbnail"}
                    fill
                    sizes="180px"
                    className="object-cover"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Outside the region: a 44px target around a 24px painted control. */}
      {canMove && (
        <button
          ref={pauseRef}
          type="button"
          onClick={togglePaused}
          aria-label={`Pause ${label}`}
          aria-pressed={paused}
          className="group absolute right-0 bottom-0 inline-flex size-11 cursor-pointer items-end justify-end p-1.5 text-body hover:text-ink aria-pressed:text-accent-hover motion-reduce:hidden"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-6 items-center justify-center gap-[3px] rounded-sm border border-edge-control bg-raised/90 transition-colors group-hover:border-muted group-hover:bg-chip-hover group-aria-pressed:border-accent"
          >
            <span className="h-2.5 w-[3px] bg-current" />
            <span className="h-2.5 w-[3px] bg-current" />
          </span>
        </button>
      )}
    </div>
  );
}
