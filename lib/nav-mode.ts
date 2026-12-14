// Phone navigation mode: the bottom bar or the menu (components/Sidebar.tsx, the "Bottom navigation" block of
// globals.css). The bar only ever shows at 960px and under; this decides whether it is switched on.
//
// - ?nav=bottom and ?nav=menu are explicit choices and are remembered in this browser (localStorage da_nav_proto).
// - With no stored choice, the app launched from the Home Screen (standalone display mode, or iOS's
//   navigator.standalone) gets the bottom bar (alan, 2026-12-14: the installed app showed the menu while his Safari
//   tab showed the bar, because iOS keeps a separate localStorage for the Home Screen app). Everywhere else, Safari and
//   desktop included, the menu stays the default.
//
// Stored values: "1" = bottom bar, "0" = menu (explicit). A missing key means "no choice": follow the launch.
export const NAV_PROTO_KEY = "da_nav_proto";
export type NavChoice = "bottom" | "menu" | null;

export function navQueryChoice(search: string): NavChoice {
  const q = new URLSearchParams(search).get("nav");
  return q === "bottom" || q === "menu" ? q : null;
}

export function storedNavChoice(value: string | null): NavChoice {
  return value === "1" ? "bottom" : value === "0" ? "menu" : null;
}

export function navStoreValue(choice: Exclude<NavChoice, null>): string {
  return choice === "bottom" ? "1" : "0";
}

/** The explicit choice wins (the query over the stored one); with neither, an installed launch gets the bar. */
export function bottomNavOn({ query, stored, standalone }: { query: NavChoice; stored: NavChoice; standalone: boolean }): boolean {
  const choice = query ?? stored;
  return choice ? choice === "bottom" : standalone;
}

// Runs before first paint (app/layout.tsx), so an installed launch never shows the menu button and then swaps it for
// the bar. It mirrors bottomNavOn and isStandalone (lib/install-prompt.ts); tests/nav-mode.test.ts runs it against
// the same cases. The separate iOS Home Screen marker adds space for the system gesture, not a navigation choice.
// This script stores nothing (Sidebar stores an explicit ?nav= choice).
export const NAV_SCRIPT = `try{var q=new URLSearchParams(location.search).get("nav"),s=null;try{s=localStorage.getItem("${NAV_PROTO_KEY}")}catch(e){}var c=q==="bottom"||q==="menu"?q:s==="1"?"bottom":s==="0"?"menu":null;var i=navigator.standalone===true;if(i)document.documentElement.classList.add("nav-ios-home");var a=i||["standalone","fullscreen","minimal-ui","window-controls-overlay"].some(function(m){return matchMedia("(display-mode: "+m+")").matches});if(c?c==="bottom":a)document.documentElement.classList.add("nav-bottom")}catch(e){}`;
