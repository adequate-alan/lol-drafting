"use client";
// Opens the champion drawer named in the address on load (alan, 2026-12-08; lib/drawer-url.ts): a refresh or a shared
// link such as "#champion=ahri&role=mid&tab=pro" reopens the same champion on the same tab. Read once, after mount.
import { useEffect, useRef } from "react";
import { parseDrawerHash } from "@/lib/drawer-url";
import { primeDrawerTab, type DrawerTarget } from "./ChampionDrawer";

export function useDrawerFromUrl(open: (t: DrawerTarget) => void, known: (id: string) => boolean) {
  const args = useRef({ open, known });
  args.current = { open, known };
  useEffect(() => {
    const at = parseDrawerHash(window.location.hash, args.current.known);
    if (!at) return;
    primeDrawerTab(at.tab);
    args.current.open({ id: at.id, role: at.role });
  }, []);
}
