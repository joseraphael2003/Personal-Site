"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { profile } from "@/data/portfolio";
import { useEmailModal } from "@/components/providers/email-modal-provider";
import { AccentCycle } from "@/components/ui/accent-cycle";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { pressableMotion } from "@/lib/motion";
import { Menu, X, Mail } from "lucide-react";
import { motion, useMotionValue, useSpring } from "framer-motion";

const NAV_LINKS = [
  { label: "Work", id: "work" },
  { label: "Projects", id: "projects" },
  { label: "Skills", id: "skills" },
  { label: "Education", id: "education" },
  { label: "Certs", id: "certifications" },
  { label: "Involvement", id: "involvement" },
  { label: "Contact", id: "contact" },
];

const MotionLink = motion.create(Link);

const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

/** Scrolls and moves focus to a section; the <Link> (`scroll={false}`) only updates the
 *  URL. Smooth scrolling stays out of the global CSS, where it would also animate the
 *  scroll restoration on Back. */
function goToSection(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ behavior: scrollBehavior() });
}

function MagneticNavLink({
  label,
  id,
  isActive,
}: {
  label: string;
  id: string;
  isActive: boolean;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const springX = useSpring(x, { stiffness: 420, damping: 25, mass: 0.3 });
  const springY = useSpring(y, { stiffness: 420, damping: 25, mass: 0.3 });

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches) {
      const rect = e.currentTarget.getBoundingClientRect();
      const offsetX = e.clientX - (rect.left + rect.width / 2);
      const offsetY = e.clientY - (rect.top + rect.height / 2);
      x.set(offsetX * 0.18);
      y.set(offsetY * 0.18);
    }
  };

  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <MotionLink
      href={`#${id}`}
      scroll={false}
      onClick={(e) => goToSection(e, id)}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
      style={{ x: springX, y: springY }}
      aria-current={isActive ? "location" : undefined}
      className={`relative cursor-pointer transition-colors px-2.5 py-1 text-sm ${
        isActive ? "text-accent-hover font-bold" : "text-muted hover:text-ink"
      }`}
    >
      {isActive && (
        <motion.span
          layoutId="active-nav-pill"
          className="absolute inset-0 rounded-sm bg-accent/15 border border-accent/30"
          transition={{ type: "spring", stiffness: 450, damping: 32 }}
        />
      )}
      <span className="relative z-10">{label}</span>
    </MotionLink>
  );
}

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const { openEmailModal } = useEmailModal();

  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  // Highlight the last section whose top has passed 40% of the viewport; Contact is
  // too short to get there, so the page bottom counts as Contact.
  useEffect(() => {
    const syncActiveSection = () => {
      const { innerHeight, scrollY } = window;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 90) {
        setActiveSection("contact");
        return;
      }
      const passed = NAV_LINKS.findLast(({ id }) => {
        const section = document.getElementById(id);
        return section !== null && section.getBoundingClientRect().top < innerHeight * 0.4;
      });
      setActiveSection(passed?.id ?? "");
    };

    const frame = requestAnimationFrame(syncActiveSection);
    window.addEventListener("scroll", syncActiveSection, { passive: true });
    window.addEventListener("resize", syncActiveSection);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", syncActiveSection);
      window.removeEventListener("resize", syncActiveSection);
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      toggleRef.current?.focus();
      setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  // Focus moved to something outside the open menu (a null target is a tap or a
  // window switch, which the backdrop handles).
  const handleMenuBlur = (e: React.FocusEvent) => {
    const next = e.relatedTarget;
    if (!next || drawerRef.current?.contains(next) || toggleRef.current?.contains(next)) return;
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Outside the header: its backdrop-filter would contain a fixed child. */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-scrim/50 lg:hidden"
        />
      )}
      <header className="sticky top-0 z-40 w-full border-b border-edge bg-page/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-8">
          {/* Left: Identity */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={(e) => {
                if (window.location.pathname === "/") {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: scrollBehavior() });
                  window.history.replaceState(null, "", "/");
                }
              }}
              className="group flex min-h-11 lg:min-h-0 items-center lg:items-baseline gap-2 cursor-pointer"
            >
              <span className="font-display text-lg sm:text-xl text-ink tracking-wide group-hover:text-accent-hover transition-colors">
                {profile.name}
              </span>
            </Link>
          </div>

          {/* Center: Desktop Navigation with Magnet Tabs & Sliding LayoutId Pill */}
          <nav aria-label="Main" className="hidden lg:flex items-center gap-1 font-text text-muted">
            {NAV_LINKS.map((link) => (
              <MagneticNavLink
                key={link.id}
                id={link.id}
                label={link.label}
                isActive={activeSection === link.id}
              />
            ))}
            <ThemeToggle className="ml-1" />
            <AccentCycle />
          </nav>

          {/* Right: Availability & Action */}
          <div className="hidden lg:flex items-center gap-4">
            <motion.button
              type="button"
              onClick={openEmailModal}
              {...pressableMotion}
              className="cursor-pointer rounded-sm bg-accent px-3.5 py-1.5 text-sm font-text font-bold text-on-accent hover:bg-accent-hover btn-accent transition-colors inline-flex items-center gap-1.5 shadow-sm"
            >
              <Mail className="h-3.5 w-3.5 text-on-accent" />
              <span>Quick Email</span>
            </motion.button>
          </div>
          {/* Mobile / Tablet menu button */}
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            onBlur={handleMenuBlur}
            className="lg:hidden inline-flex size-11 items-center justify-center cursor-pointer rounded-sm border border-edge-control hover:border-muted text-muted hover:text-ink transition-colors"
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile drawer */}
        {mobileMenuOpen && (
          <nav
            ref={drawerRef}
            id="mobile-nav-drawer"
            aria-label="Main"
            onBlur={handleMenuBlur}
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] overflow-y-auto lg:hidden border-b border-edge bg-raised px-4 py-4 font-text text-sm space-y-3"
          >
            <div className="flex flex-col gap-0 pt-1">
              {NAV_LINKS.map((link) => {
                const isActive = activeSection === link.id;
                return (
                  <div key={link.id} className="flex items-center justify-between gap-3">
                    <Link
                      href={`#${link.id}`}
                      scroll={false}
                      onClick={(e) => {
                        goToSection(e, link.id);
                        setMobileMenuOpen(false);
                      }}
                      aria-current={isActive ? "location" : undefined}
                      className={`inline-flex min-h-11 min-w-11 items-center py-1 transition-colors cursor-pointer ${
                        isActive ? "text-accent-hover font-bold" : "text-copy hover:text-accent-hover"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </div>
                );
              })}
            </div>

            {/* Theme and accent controls (Mobile) */}
            <div className="flex items-center gap-2 pt-2 border-t border-edge">
              <ThemeToggle />
              <AccentCycle />
            </div>

            <div className="pt-2 border-t border-edge flex justify-end items-center text-sm">
              <button
                type="button"
                onClick={() => {
                  // This button unmounts with the drawer; the dialog returns focus to
                  // whatever had it on opening, so hand it to the toggle first.
                  toggleRef.current?.focus();
                  setMobileMenuOpen(false);
                  openEmailModal();
                }}
                className="text-accent-hover inline-flex min-h-11 items-center gap-1.5 font-bold cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Quick Email</span>
              </button>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
