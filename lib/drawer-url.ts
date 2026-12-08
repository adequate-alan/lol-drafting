// The champion drawer in the address (alan, 2026-12-08): while the drawer is open the URL's hash names its champion,
// role and tab ("#champion=ahri&role=mid&tab=pro"), so a refresh or a shared link reopens the same view. A hash never
// reaches a page's own query handling (`useSearchParams`), so filters, the Draft Room's query and their history steps
// are untouched. Pure helpers; the drawer writes the hash and `useDrawerFromUrl` reads it once on load.
import { DRAWER_TABS, type DrawerTab } from "./drawer";
import { ROLES, type Role } from "./schema";

export interface DrawerLocation { id: string; role?: Role; tab: DrawerTab }

export const isDrawerHash = (hash: string) => hash.startsWith("#champion=");

/** "#champion=ahri&role=mid&tab=pro"; the Overview tab is the default and is left out. */
export function drawerHash({ id, role, tab }: DrawerLocation): string {
  return `#champion=${encodeURIComponent(id)}${role ? `&role=${role.toLowerCase()}` : ""}${tab !== "overview" ? `&tab=${tab}` : ""}`;
}

/** Reads a drawer hash; undefined for any other hash, an unknown champion, or a malformed value. Unknown role or tab fall back. */
export function parseDrawerHash(hash: string, known: (id: string) => boolean): DrawerLocation | undefined {
  if (!isDrawerHash(hash)) return undefined;
  const p = new URLSearchParams(hash.slice(1));
  const id = p.get("champion") ?? "";
  if (!id || !known(id)) return undefined;
  const role = ROLES.find((r) => r.toLowerCase() === p.get("role")?.toLowerCase());
  const tab = DRAWER_TABS.find(([t]) => t === p.get("tab"))?.[0] ?? "overview";
  return { id, role, tab };
}
