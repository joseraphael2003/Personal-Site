// Browser behaviour that blood-web cannot express yet. Each block stands alone,
// and the site stays usable without any of it.

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Marquee: drift, mouse drag and pause on top of a native scroll strip.
for (const strip of document.querySelectorAll("[data-marquee]")) {
  const track = strip.firstElementChild;
  const originals = [...track.children];
  if (originals.length < 2) continue;
  const pause = document.querySelector(`[data-marquee-pause="${strip.id}"]`);
  const SPEED = 0.35; // px per 60 Hz frame
  let setWidth = 0;
  let position = 0; // kept within [setWidth, 2 * setWidth), so both directions have room
  let velocity = 0;
  let written = 0;
  let frame = 0;
  let last = 0;
  let paused = false;
  let hovered = false;
  let touched = false;
  let settle = 0;
  let visible = false;
  let drag = null;
  let suppressClick = false;

  const wrap = (x) => setWidth + ((x % setWidth) + setWidth) % setWidth;
  // Browsers round scrollLeft to whole pixels, which makes a slow drift stutter,
  // so a transform carries the remainder.
  const write = () => {
    const whole = Math.floor(position);
    strip.scrollLeft = whole;
    track.style.transform = `translateX(${whole - position}px)`;
    written = strip.scrollLeft;
  };

  const layout = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    setWidth = originals.reduce((sum, el) => sum + el.getBoundingClientRect().width + gap, 0);
    if (!setWidth) return;
    const sets = Math.ceil((strip.clientWidth + gap) / setWidth) + 2;
    const cloneSet = () => originals.map((el) => {
      const clone = el.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      clone.tabIndex = -1;
      return clone;
    });
    // One set goes in front, so the strip rests on the originals.
    if (track.children.length === originals.length) track.prepend(...cloneSet());
    while (track.children.length < sets * originals.length) track.append(...cloneSet());
    while (track.children.length > sets * originals.length) track.lastElementChild.remove();
    position = wrap(position);
    write();
  };

  const drifting = () =>
    !paused && !hovered && !touched && !reducedMotion.matches && !strip.matches(":focus-visible, :has(:focus-visible)");

  const step = (now) => {
    frame = 0;
    if (!visible || document.hidden || drag) return;
    const frames = Math.min((now - last) / (1000 / 60), 4);
    last = now;
    const drift = drifting() ? SPEED : 0;
    if (reducedMotion.matches) velocity = 0;
    if (!drift && !velocity) return;
    position = wrap(position + (drift + velocity) * frames);
    velocity *= 0.975 ** frames;
    if (Math.abs(velocity) < 0.01) velocity = 0;
    write();
    frame = requestAnimationFrame(step);
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  strip.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hovered = true; });
  strip.addEventListener("pointerleave", () => { hovered = false; wake(); });
  strip.addEventListener("focusout", () => setTimeout(wake));
  // Native touch momentum outlives the finger: resume once scrolling has settled.
  const settleSoon = () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      settle = 0;
      touched = false;
      position = wrap(position);
      write();
      wake();
    }, 150);
  };
  strip.addEventListener("touchstart", () => { clearTimeout(settle); settle = 0; touched = true; velocity = 0; }, { passive: true });
  for (const type of ["touchend", "touchcancel"]) strip.addEventListener(type, settleSoon, { passive: true });

  // Wheel and touch scroll natively; pick up from wherever they land.
  strip.addEventListener("scroll", () => {
    if (drag || Math.abs(strip.scrollLeft - written) <= 1) return;
    position = written = strip.scrollLeft;
    if (touched && settle) settleSoon();
    // Wrapping here would scroll a keyboard-focused thumbnail out of sight.
    if (strip.matches(":has(:focus-visible)")) return;
    if (position < 1 || position >= strip.scrollWidth - strip.clientWidth - 1) {
      position = wrap(position);
      write();
    }
  }, { passive: true });
  strip.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    velocity = 0;
    const focused = originals.indexOf(document.activeElement);
    if (focused >= 0) {
      const next = focused + (e.key === "ArrowLeft" ? -1 : 1);
      originals[(next + originals.length) % originals.length].focus();
      return;
    }
    position = wrap(position + (e.key === "ArrowLeft" ? -1 : 1) * strip.clientWidth * 0.35);
    write();
  });

  strip.addEventListener("focusin", (e) => {
    if (e.target.matches(":focus-visible")) {
      e.target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
  });

  strip.addEventListener("dragstart", (e) => e.preventDefault());
  strip.addEventListener("pointerdown", (e) => {
    suppressClick = false;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    velocity = 0;
    drag = { id: e.pointerId, startX: e.clientX, from: position, x: e.clientX, time: e.timeStamp, moved: false };
  });
  addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.startX) <= 5) return;
      drag.moved = true;
      strip.setPointerCapture(e.pointerId);
      strip.classList.add("dragging");
    }
    const elapsed = e.timeStamp - drag.time;
    if (elapsed > 0) {
      const sample = ((drag.x - e.clientX) / elapsed) * (1000 / 60);
      velocity = Math.abs(sample) > 2 ? Math.max(-25, Math.min(25, sample * 0.8)) : 0;
    }
    drag.x = e.clientX;
    drag.time = e.timeStamp;
    position = wrap(drag.from - (e.clientX - drag.startX));
    write();
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    suppressClick = drag.moved && e.type === "pointerup";
    // The click, if any, fires before this; a keyboard press later must get through.
    setTimeout(() => { suppressClick = false; });
    // Holding still before letting go is a placement, not a flick.
    if (e.timeStamp - drag.time > 80) velocity = 0;
    drag = null;
    strip.classList.remove("dragging");
    wake();
  };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  strip.addEventListener("click", (e) => {
    if (!suppressClick) return;
    suppressClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  const syncPause = () => { if (pause) pause.hidden = reducedMotion.matches; };
  pause?.addEventListener("click", () => {
    paused = !paused;
    pause.setAttribute("aria-pressed", String(paused));
    wake();
  });
  reducedMotion.addEventListener("change", () => { syncPause(); wake(); });
  document.addEventListener("visibilitychange", wake);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(strip);
  new ResizeObserver(layout).observe(strip);
  syncPause();
  strip.classList.add("marquee-live");
}

// Email dialog: the contact island cannot see the dialog close.
const emailDialog = document.getElementById("email-modal");
emailDialog?.addEventListener("close", () => {
  emailDialog.querySelector("[data-contact-reset]")?.click();
  // Opened from the drawer, the browser has nothing to return focus to. It stays
  // inside the dialog until the closing fade ends.
  const active = document.activeElement;
  if (active === document.body || emailDialog.contains(active)) document.getElementById("menu-toggle")?.focus();
});

// Firefox and Safari close a dialog on touchend, then send the click to whatever was behind it.
let dismissedAt = -Infinity;
document.addEventListener("touchend", (e) => {
  if (e.target instanceof HTMLDialogElement) dismissedAt = e.timeStamp;
}, { capture: true, passive: true });
// A new touch means the next click is deliberate.
document.addEventListener("touchstart", () => { dismissedAt = -Infinity; }, { capture: true, passive: true });
document.addEventListener("click", (e) => {
  if (e.timeStamp - dismissedAt > 500 || e.target.closest("dialog")) return;
  e.preventDefault();
  e.stopPropagation();
}, true);

// Nav highlight: marks the section crossing the upper part of the viewport.
const navLinks = [...document.querySelectorAll('.site-header a[href^="#"]')];
if (navLinks.length) {
  const ids = [...new Set(navLinks.map((a) => a.hash.slice(1)))];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  let current = "";
  let shown = "";
  const render = () => {
    const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 90;
    const id = atBottom ? ids.at(-1) : current;
    if (id === shown) return;
    shown = id;
    for (const a of navLinks) {
      if (a.hash === `#${id}`) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  };
  // Fires whenever a section crosses the line 40% down the viewport. Above the
  // first section nothing matches: the hero has no nav link.
  const observer = new IntersectionObserver(() => {
    current = sections.findLast((s) => s.getBoundingClientRect().top < innerHeight * 0.4)?.id ?? "";
    render();
  }, { rootMargin: "0px 0px -60% 0px" });
  for (const section of sections) observer.observe(section);
  addEventListener("scroll", render, { passive: true });
}

// Return link: go back when the visitor came from home, which restores their scroll position.
const returnLink = document.querySelector("[data-return]");
returnLink?.addEventListener("click", (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const from = document.referrer && new URL(document.referrer);
  if (!from || from.origin !== location.origin || from.pathname !== "/" || history.length < 2) return;
  e.preventDefault();
  // If the browser had nowhere to go back to, follow the link instead of doing nothing.
  const fallback = setTimeout(() => { location.href = returnLink.href; }, 300);
  addEventListener("pagehide", () => clearTimeout(fallback), { once: true });
  history.back();
});
