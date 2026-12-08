// A control that is off still says why (alan, 2026-12-08; DESIGN.md "Disabled controls say why"). `disabled` takes a
// button out of the tab order and swallows taps, so its reason could only be read by hovering with a mouse. These props
// keep it focusable and tappable instead: `aria-disabled` announces the state, the click does nothing, and its `title`
// (the reason) shows through TipLayer on hover, keyboard focus and tap. Styles pair `[aria-disabled="true"]` with
// `:disabled`. Use it for action buttons whose reason is not obvious; option grids and zero-count filters keep `disabled`.
export function whyOff<T>(off: boolean, onClick: T): { "aria-disabled"?: true; onClick?: T } {
  return off ? { "aria-disabled": true } : { onClick };
}
