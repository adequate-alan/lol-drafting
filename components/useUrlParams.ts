"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

// A view's filters live in the URL so the view can be shared; window.location keeps the GitHub Pages base path.
// A link to the page while it is open (the sidebar included), Back and Forward replace what is shown, so the view
// never keeps filters the URL no longer names. `update` replaces the history entry unless `push` asks for a new one
// (a step Back should return to, such as choosing a champion).
export function useUrlParams() {
  const initial = useSearchParams();
  const [params, setParams] = useState(() => new URLSearchParams(initial.toString()));
  const urlQuery = initial.toString();
  useEffect(() => { setParams((p) => (p.toString() === urlQuery ? p : new URLSearchParams(urlQuery))); }, [urlQuery]);
  const get = (k: string) => params.get(k) || undefined;
  const update = (changes: Record<string, string | undefined>, push = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) if (v) next.set(k, v); else next.delete(k);
    setParams(next);
    window.history[push ? "pushState" : "replaceState"](null, "", `${window.location.pathname}${next.size ? `?${next}` : ""}`);
  };
  return { params, get, update };
}
