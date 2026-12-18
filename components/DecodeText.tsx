"use client";
// Text that resolves from scrambled characters once, when `run` changes (lib/text-decode.ts, alan's motion brief
// pattern 3). The real text is always in the page; during the run it is drawn transparent under an aria-hidden copy.
import { useLayoutEffect, useRef, useState } from "react";
import { decodeFrame, protectedMask } from "@/lib/text-decode";
import { tokenMs } from "@/lib/panel-motion";

export function DecodeText({ text, run, keep = [] }: { text: string; run: number; keep?: string[] }) {
  const [frame, setFrame] = useState<string>();
  const seen = useRef(run);
  const raf = useRef(0);
  const stop = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The run always draws the current words: a headline that settles a frame after the lock is the one that resolves.
  const latest = useRef({ text, keep });
  latest.current = { text, keep };
  useLayoutEffect(() => {
    if (run === seen.current) return;
    seen.current = run;
    cancelAnimationFrame(raf.current);
    clearTimeout(stop.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setFrame(undefined); return; }
    const dur = tokenMs("--dur-decode", 360), t0 = performance.now(), seed = (run * 97) % 1000 + 3;
    const draw = (p: number) => { const { text: t, keep: k } = latest.current; return decodeFrame(t, p, protectedMask(t, k), seed); };
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      setFrame(p >= 1 ? undefined : draw(p));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    setFrame(draw(0));
    raf.current = requestAnimationFrame(tick);
    // Frames can stall (a hidden tab, a busy or headless engine): the real words return on time regardless.
    stop.current = setTimeout(() => { cancelAnimationFrame(raf.current); setFrame(undefined); }, dur + 60);
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => () => { cancelAnimationFrame(raf.current); clearTimeout(stop.current); }, []);
  return (
    <span className={frame === undefined ? "decode" : "decode running"}>
      <span className="decode-text">{text}</span>
      {frame !== undefined && <span className="decode-mask" aria-hidden="true">{frame}</span>}
    </span>
  );
}
