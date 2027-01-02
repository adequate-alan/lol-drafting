"use client";
// Reads where the recommendation rows are drawn before React reorders them, then glides the ones that moved
// (lib/list-glide.ts). A class component because getSnapshotBeforeUpdate is React's one hook that runs before the DOM
// changes: measuring in an effect would only see the new order. Renders nothing.
//   scope: everything the list depends on except the enemy's draft; cause: the enemy's draft the rows were ranked for.
// Only a commit where the cause changed and the scope did not can glide; every other change of the rows stops a glide.
import { Component, type RefObject } from "react";
import { glide, opponentDriven, snapshot, stopGlide, type Snapshot } from "@/lib/list-glide";
import { light, materialChange } from "@/lib/stage-light";

// onShift: told when that enemy pick materially changed the list (a new leader, or a row new to the top three), after
// those rows were lit (lib/stage-light.ts). The light needs no measurement, so it also runs under reduced motion.
type Shift = { first?: string; risen: string[] };
type Props = { box: RefObject<HTMLElement | null>; scope: string; cause: string; order: string; onShift?: (s: Shift) => void };
const changed = (a: Props, b: Props) => a.scope !== b.scope || a.cause !== b.cause || a.order !== b.order;

export class ListGlide extends Component<Props> {
  getSnapshotBeforeUpdate(prev: Props): Snapshot | null {
    return opponentDriven(prev, this.props) && prev.order !== this.props.order ? snapshot(this.props.box.current, prev.scope, prev.order) : null;
  }
  componentDidUpdate(prev: Props, _state: unknown, was: Snapshot | null) {
    if (!changed(prev, this.props)) return;
    if (was) glide(this.props.box.current, was, this.props.scope, this.props.order);
    else stopGlide(this.props.box.current);
    if (!opponentDriven(prev, this.props) || prev.order === this.props.order) return;
    const shift = materialChange(prev.order.split("|").filter(Boolean), this.props.order.split("|").filter(Boolean));
    const lit = [...(shift.first ? [shift.first] : []), ...shift.risen];
    if (!lit.length) return;
    const box = this.props.box.current;
    lit.forEach((k) => light(box?.querySelector(`[data-glide-key="${CSS.escape(k)}"]`), "gold"));
    this.props.onShift?.(shift);
  }
  componentWillUnmount() { stopGlide(this.props.box.current); }
  render() { return null; }
}
