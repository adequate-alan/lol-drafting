// The table row a champion drawer belongs to (alan, 2026-12-08, audit T1). A champion table marks its rows with
// data-row-champ (and data-row-role where one champion has a row per role); while that champion's drawer is open the
// row keeps the selected surface and the 1px gold rule an expanded row already has, so the place in the table is not
// lost when the pointer moves to the drawer. One style rule from the provider: no row re-renders, no table state.
import type { Role } from "@/lib/schema";

const SAFE = /^[a-z0-9-]+$/;

/** CSS for the open drawer's row, or "" when the id is not a plain champion slug. Outranks the zebra stripe and hover. */
export function drawerRowCss(t: { id: string; role?: Role }): string {
  if (!SAFE.test(t.id)) return "";
  const row = `tbody tr[data-row-champ="${t.id}"][data-row-champ]${t.role ? `:is(:not([data-row-role]), [data-row-role="${t.role}"])` : ""}:is(.click-row, .pool-row)`;
  return `${row} > td { background: var(--accent-subtle); }\n${row} > td:first-child { box-shadow: inset 1px 0 0 var(--accent); }`;
}
