import { describe, expect, it } from "vitest";
import { createHoverIntent } from "@/lib/hover-intent";

// A hover opens a tooltip or card only when the mouse moved onto the element (alan, 2026-12-08). Content that moves
// under a still mouse waits for the next real movement.
const el = (name: string) => ({ name }) as unknown as Element;
const at = (clientX: number, clientY: number) => ({ clientX, clientY });

describe("hover intent", () => {
  it("starts at once when the mouse moved onto the element", () => {
    const h = createHoverIntent(); let n = 0;
    h.move(at(10, 10), () => true);
    h.enter(at(40, 10), el("a"), () => n++);
    expect(n).toBe(1);
  });
  it("does not start when the element arrived under a still mouse", () => {
    const h = createHoverIntent(); let n = 0;
    h.move(at(10, 10), () => true);
    h.enter(at(10, 10), el("a"), () => n++);
    h.enter(at(10.2, 10), el("b"), () => n++);
    h.move(at(10, 10), () => true);
    expect(n).toBe(0);
  });
  it("starts on the next movement if the mouse is still on it, and only once", () => {
    const h = createHoverIntent(); const a = el("a"); let n = 0;
    h.move(at(10, 10), () => true);
    h.enter(at(10, 10), a, () => n++);
    h.move(at(12, 10), (e) => e === a);
    h.move(at(14, 10), (e) => e === a);
    expect(n).toBe(1);
  });
  it("drops the wait when the mouse has left or the element is gone", () => {
    const h = createHoverIntent(); const a = el("a"), b = el("b"); let n = 0;
    h.move(at(10, 10), () => true);
    h.enter(at(10, 10), a, () => n++);
    h.leave(a);
    h.enter(at(10, 10), b, () => n++);
    h.move(at(30, 30), () => false);
    h.move(at(40, 40), () => true);
    expect(n).toBe(0);
  });
});
