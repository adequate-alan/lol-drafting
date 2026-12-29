"use client";
// A panel that opens under the control that owns it (alan, 2026-12-29: reveal in place, never jump). The control keeps its
// place and focus; only what is below moves. A CSS transition, so a fast second tap turns it around from where it is, and
// the state (aria-expanded, what can be focused) changes with the tap, not when the motion ends. Styles: `.fold`.
export function Fold({ id, open, children, className = "" }: { id: string; open: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div id={id} className={`fold ${open ? "open" : ""} ${className}`.replace(/\s+/g, " ").trim()} inert={!open}>
      <div className="fold-in">{children}</div>
    </div>
  );
}
