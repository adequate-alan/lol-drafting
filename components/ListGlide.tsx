"use client";
// Reads where the recommendation rows are drawn before React reorders them, then glides the ones that moved
// (lib/list-glide.ts). A class component because getSnapshotBeforeUpdate is React's one hook that runs before the DOM
// changes: measuring in an effect would only see the new order. Renders nothing.
import { Component, type RefObject } from "react";
import { glide, snapshot, stopGlide, type Snapshot } from "@/lib/list-glide";

type Props = { box: RefObject<HTMLElement | null>; scope: string; order: string };

export class ListGlide extends Component<Props> {
  getSnapshotBeforeUpdate(prev: Props): Snapshot | null {
    return prev.scope === this.props.scope && prev.order === this.props.order ? null : snapshot(this.props.box.current, prev.scope, prev.order);
  }
  componentDidUpdate(prev: Props, _state: unknown, was: Snapshot | null) {
    if (prev.scope !== this.props.scope || prev.order !== this.props.order) glide(this.props.box.current, was, this.props.scope, this.props.order);
  }
  componentWillUnmount() { stopGlide(this.props.box.current); }
  render() { return null; }
}
