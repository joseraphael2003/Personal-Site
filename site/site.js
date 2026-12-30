// Browser behaviour that blood-web cannot express yet. Each block stands alone,
// and the site stays usable without any of it.

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// Marquee: drift, mouse drag and pause on top of a native scroll strip.
for (const strip of document.querySelectorAll("[data-marquee]")) {
  const track = strip.firstElementChild;
  const originals = [...track.children];
  const pause = document.querySelector(`[data-marquee-pause="${strip.id}"]`);
  const SPEED = 0.35; // px per 60 Hz frame
  let setWidth = 0;
  let position = 0;
  let velocity = 0;
  let written = 0;
  let frame = 0;
  let last = 0;
  let paused = false;
  let hovered = false;
  let touched = false;
  let visible = false;
  let drag = null;
  let suppressClick = false;

  const wrap = (x) => ((x % setWidth) + setWidth) % setWidth;
  const write = () => {
    strip.scrollLeft = position;
    written = strip.scrollLeft;
  };

  const layout = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    setWidth = originals.reduce((sum, el) => sum + el.getBoundingClientRect().width + gap, 0);
    if (!setWidth) return;
    const sets = Math.ceil(strip.clientWidth / setWidth) + 1;
    while (track.children.length < sets * originals.length) {
      for (const el of originals) {
        const clone = el.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.tabIndex = -1;
        track.append(clone);
      }
    }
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
  strip.addEventListener("touchstart", () => { touched = true; velocity = 0; }, { passive: true });
  for (const type of ["touchend", "touchcancel"]) {
    strip.addEventListener(type, () => { touched = false; wake(); }, { passive: true });
  }

  // Wheel, touch and keyboard scroll natively; pick up from wherever they land.
  strip.addEventListener("scroll", () => {
    if (drag || Math.abs(strip.scrollLeft - written) <= 1) return;
    position = strip.scrollLeft;
    if (position < 1 || position > setWidth) {
      position = position < 1 ? setWidth : wrap(position);
      write();
    }
  }, { passive: true });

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
    suppressClick = drag.moved;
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
