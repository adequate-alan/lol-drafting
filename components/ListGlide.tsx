"use client";
// Reads where the recommendation rows are drawn before React reorders them, then glides the ones that moved
// (lib/list-glide.ts). A class component because getSnapshotBeforeUpdate is React's one hook that runs before the DOM
// changes: measuring in an effect would only see the new order. Renders nothing.
//   scope: everything the list depends on except the enemy's draft; cause: the enemy's draft the rows were ranked for.
// Only a commit where the cause changed and the scope did not can glide; every other change of the rows stops a glide.
import { Component, type RefObject } from "react";
import { glide, opponentDriven, snapshot, stopGlide, type Snapshot } from "@/lib/list-glide";

type Props = { box: RefObject<HTMLElement | null>; scope: string; cause: string; order: string };
const changed = (a: Props, b: Props) => a.scope !== b.scope || a.cause !== b.cause || a.order !== b.order;

export class ListGlide extends Component<Props> {
  getSnapshotBeforeUpdate(prev: Props): Snapshot | null {
    return opponentDriven(prev, this.props) && prev.order !== this.props.order ? snapshot(this.props.box.current, prev.scope, prev.order) : null;
  }
  componentDidUpdate(prev: Props, _state: unknown, was: Snapshot | null) {
    if (!changed(prev, this.props)) return;
    if (was) glide(this.props.box.current, was, this.props.scope, this.props.order);
    else stopGlide(this.props.box.current);
  }
  componentWillUnmount() { stopGlide(this.props.box.current); }
  render() { return null; }
}
