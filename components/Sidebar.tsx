"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { SYNERGIES_ROLE_EVENT, sessionStore, storedSynergiesRole, synergiesNavHref } from "@/lib/synergy-nav";
import { BRAND_CREAM, BRAND_CROSS, BRAND_GOLD, BRAND_STAR } from "@/lib/brand-mark";
import { isStandalone } from "@/lib/install-prompt";
import { NAV_PROTO_KEY, type NavChoice, bottomNavOn, navQueryChoice, navStoreValue, storedNavChoice } from "@/lib/nav-mode";
import { GenRang } from "./GenRang";
import { ThemeToggle } from "./ThemeToggle";

const I = {
  draft: <path d="M2.5 3.5h11v9h-11zM5.5 3.5v9M8 3.5v9M10.5 3.5v9" />,
  synergy: <path d="M6 4.25a3.75 3.75 0 1 0 0 7.5a3.75 3.75 0 1 0 0-7.5M10 4.25a3.75 3.75 0 1 0 0 7.5a3.75 3.75 0 1 0 0-7.5" />,
  comps: <path d="M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z" />,
  pool: <path d="M8 2.5 13.5 5.5 8 8.5 2.5 5.5zM2.5 8.25 8 11.25l5.5-3M2.5 10.75 8 13.75l5.5-3" />,
  pro: <path d="M2.5 3.5h11M2.5 6.5h11M2.5 9.5h11M2.5 12.5h7" />,
  geng: <path d="M8 1.75 13.5 4.5v4c0 3-2.4 5.1-5.5 5.75C4.9 13.6 2.5 11.5 2.5 8.5v-4z" />,
  meta: <path d="M2.5 13.5h11M4 11V7.5M7 11V4M10 11V6M13 11V2.5" />,
  builds: <path d="M3 2.5h4.5v4.5H3zM8.5 2.5H13v4.5H8.5zM3 9h4.5v4.5H3zM10.75 9v4.5M8.5 11.25H13" />,
  patch: <path d="M4 1.75h5.5L12.5 4.75v9.5H4zM9.5 1.75v3h3M6 8h4.5M6 10.5h4.5" />,
  insights: <path d="M2.5 3.25c2-.75 3.75-.5 5.5.75v9c-1.75-1.25-3.5-1.5-5.5-.75zM13.5 3.25c-2-.75-3.75-.5-5.5.75v9c1.75-1.25 3.5-1.5 5.5-.75z" />,
};
const GROUPS = [
  ["Draft", [
    ["/", "Draft Room", I.draft],
    ["/synergies", "Synergies", I.synergy],
    ["/comps", "Comp Library", I.comps],
    ["/pool", "Champion Pool", I.pool],
    ["/insights", "Draft Insights", I.insights],
  ]],
  ["Pro evidence", [
    ["/pro-drafts", "Pro Drafts", I.pro],
    ["/pro-builds", "Pro Builds", I.builds],
    ["/geng", "Gen.G", I.geng],
    ["/meta", "Meta / Research", I.meta],
    ["/patch-notes", "Patch Notes", I.patch],
  ]],
] as const;
// Bottom navigation (alan, 2026-12-09; phones only): the four sections reached most while drafting, then More for the
// rest. On by default only in the app launched from the Home Screen (alan, 2026-12-14); the menu stays the default in a
// browser. ?nav=bottom and ?nav=menu switch it on or off in this browser and are remembered (lib/nav-mode.ts).
// "Pool" is the short label for Champion Pool.
const PRIMARY = [
  ["/", "Draft Room", "Draft Room", I.draft],
  ["/synergies", "Synergies", "Synergies", I.synergy],
  ["/pool", "Pool", "Champion Pool", I.pool],
  ["/pro-drafts", "Pro Drafts", "Pro Drafts", I.pro],
] as const;
const PRIMARY_SECTIONS: readonly string[] = PRIMARY.map(([s]) => s);
const MORE_ICON = <path d="M3.5 8h.01M8 8h.01M12.5 8h.01" strokeWidth="2.4" strokeLinecap="round" />;

// Draft Assistant mark: alan's hand-drawn Cross Stroke star (lib/brand-mark.ts), the same artwork as the favicon and the
// Home Screen icon, transparent here. The view box is cropped to the star; the geometry is untouched. The sidebar and
// phone header are dark in both themes, so the gold star and cream cross stroke read on either.
function BrandMark({ className = "brand-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="9 7 109 109" aria-hidden="true">
      <path d={BRAND_STAR} fill={BRAND_GOLD} />
      <path d={BRAND_CROSS} fill={BRAND_CREAM} />
    </svg>
  );
}

function Brand() {
  return (
    // Named by what it shows (WCAG 2.5.3): an aria-label that left the tagline out did not match the visible words.
    <Link href="/" className="brand">
      <BrandMark />
      <span className="brand-name">Draft Assistant{" "}<span className="brand-sub">League drafting tool</span></span>
    </Link>
  );
}

// The Synergies link opens the role being researched (Draft Room's highlighted role, or the last Synergies tab), never
// "I'm playing" (lib/synergy-nav.ts). Top before anything is stored, and on the server.
const subscribe = (cb: () => void) => {
  window.addEventListener(SYNERGIES_ROLE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(SYNERGIES_ROLE_EVENT, cb); window.removeEventListener("storage", cb); };
};
const useSynergiesHref = () => useSyncExternalStore(subscribe, () => synergiesNavHref(storedSynergiesRole(sessionStore())), () => synergiesNavHref(null));

export function Sidebar() {
  const raw = usePathname();
  const path = raw.length > 1 ? raw.replace(/\/$/, "") : raw;
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);
  // null until the browser is read: html.nav-bottom may already be set before paint (NAV_SCRIPT in app/layout.tsx), so
  // nothing touches the class until the choice is known.
  const [bottom, setBottom] = useState<boolean | null>(null);
  useEffect(() => {
    const query = navQueryChoice(window.location.search);
    let stored: NavChoice = null;
    try {
      if (query) localStorage.setItem(NAV_PROTO_KEY, navStoreValue(query));
      stored = storedNavChoice(localStorage.getItem(NAV_PROTO_KEY));
    } catch { /* storage blocked: an explicit switch lasts for this page only */ }
    setBottom(bottomNavOn({ query, stored, standalone: isStandalone(window) }));
  }, []);
  useEffect(() => {
    if (bottom === null) return;
    document.documentElement.classList.toggle("nav-bottom", bottom);
    return () => document.documentElement.classList.remove("nav-bottom");
  }, [bottom]);
  // The section clicked is shown as current at once (and the phone menu closes), before the next page has rendered;
  // the route takes over when it arrives (alan, 2026-10-16: immediate active-state feedback).
  const [pending, setPending] = useState<string>();
  useEffect(() => { setOpen(false); setPending(undefined); }, [raw]);
  // Phones: Escape closes the navigation like every other overlay and hands focus back to the menu button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); (moreBtn.current ?? menuBtn.current)?.focus(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const synergies = useSynergiesHref();
  const sectionOf = (href: string) => href.split("?")[0].split("/").slice(0, 2).join("/") || "/";
  const routeActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(sectionOf(href)));
  const active = (href: string) => (pending ? sectionOf(pending) === sectionOf(href) : routeActive(href));
  // The current-section marker slides from the old section to the new one (alan, 2026-12-07: it jumped). One marker
  // (.nav-marker: the item's surface and the gold bar) is placed on the active item; the first placement and a resize
  // don't animate. The active item itself keeps its colour; its own surface and bar are drawn by the marker instead.
  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  const place = (animate: boolean) => {
    const n = nav.current, m = marker.current;
    if (!n || !m) return;
    const it = n.querySelector<HTMLElement>(".nav-item.active");
    const nr = n.getBoundingClientRect(), r = it?.getBoundingClientRect();
    if (!it || !r || !r.height) { m.hidden = true; placed.current = false; return; }
    m.classList.toggle("moving", animate && placed.current && !m.hidden);
    m.hidden = false;
    m.style.width = `${r.width}px`;
    m.style.height = `${r.height}px`;
    m.style.transform = `translate(${r.left - nr.left}px, ${r.top - nr.top}px)`;
    placed.current = true;
  };
  useLayoutEffect(() => place(true));
  useEffect(() => {
    const n = nav.current;
    if (!n || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(n);
    return () => ro.disconnect();
  }, []);
  const go = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || routeActive(href)) return;
    setPending(href);
    setOpen(false);
  };
  // Bottom bar: a tap on the section already open returns to its top and leaves the URL (and the draft in it) alone.
  const goBottom = (e: React.MouseEvent, href: string) => {
    if (routeActive(href) && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) {
      e.preventDefault();
      setOpen(false);
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    go(e, href);
  };
  const moreActive = !PRIMARY_SECTIONS.some((s) => active(s === "/synergies" ? synergies : s));
  return (
    <>
      {/* The phone top bar is the page's banner landmark, so the brand and menu button are not outside every region.
          Desktop hides it (display: none), where the brand sits in the sidebar's complementary landmark. */}
      <header className="topbar">
        <Brand />
        <button ref={menuBtn} className="menu-btn" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} aria-controls="sidebar"
          onClick={() => setOpen((o) => !o)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            {/* three bars that fold into a × (globals.css, .menu-btn .bar) */}
            <path className="bar top" d="M2.5 4.5h11" /><path className="bar mid" d="M2.5 8h11" /><path className="bar bot" d="M2.5 11.5h11" />
          </svg>
        </button>
      </header>
      {open && <button className="scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside id="sidebar" className={`sidebar ${open ? "open" : ""}`}>
        <Brand />
        <nav className="nav marked" aria-label="Sections" ref={nav}>
          <span className="nav-marker" aria-hidden="true" ref={marker} hidden />
          {GROUPS.map(([group, links]) => (
            <div key={group} className="nav-group">
              <div className="nav-label">{group}</div>
              {links.map(([section, label, icon]) => { const href = section === "/synergies" ? synergies : section; return (
                <Link key={section} href={href} className={`nav-item ${PRIMARY_SECTIONS.includes(section) ? "primary" : ""} ${active(href) ? "active" : ""}`} aria-current={active(href) ? "page" : undefined} onClick={(e) => go(e, href)}>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
                  {label}
                </Link>
              ); })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <Link href="/geng" className="side-mascot" title="GenRang, Gen.G's mascot">
            <GenRang size={30} /><span>Gen.G<small>GenRang</small></span>
          </Link>
          <ThemeToggle />
        </div>
      </aside>
      {bottom && (
        <nav className="botnav" aria-label="Main sections">
          {PRIMARY.map(([section, label, name, icon]) => { const href = section === "/synergies" ? synergies : section; const on = !open && active(href); return (
            <Link key={section} href={href} className={`botnav-item ${on ? "active" : ""}`} aria-label={name === label ? undefined : name} aria-current={active(href) ? "page" : undefined} onClick={(e) => goBottom(e, href)}>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
              <span>{label}</span>
            </Link>
          ); })}
          <button ref={moreBtn} type="button" className={`botnav-item ${open || moreActive ? "active" : ""}`} aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen((o) => !o)}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">{MORE_ICON}</svg>
            <span>More</span>
          </button>
        </nav>
      )}
    </>
  );
}
