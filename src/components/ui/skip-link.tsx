"use client";

export function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        document.getElementById("main")?.focus();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-4 focus:py-2 focus:font-text focus:text-sm focus:font-bold focus:text-on-accent focus:shadow-lg"
    >
      Skip to content
    </a>
  );
}
