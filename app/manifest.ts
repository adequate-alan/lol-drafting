import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/site";

// Home Screen identity (alan, 2026-12-14). Another site shares the adequate-alan.github.io origin, so the id, launch
// URL and scope all sit under this app's base path: the two install as separate apps and neither one's window can
// wander into the other. The launch URL is the bare Draft Room, which restores the saved board (lib/draft-persist.ts).
// No service worker and no offline cache: installing only adds the icon and the standalone window.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${BASE_PATH}/`,
    name: "Draft Assistant",
    short_name: "Draft Assistant",
    description: "League of Legends drafting tool. Fan project, not endorsed by Riot Games.",
    start_url: `${BASE_PATH}/`,
    scope: `${BASE_PATH}/`,
    display: "standalone",
    orientation: "any",
    background_color: "#0C0C0F",
    theme_color: "#0C0C0F",
    icons: [
      { src: `${BASE_PATH}/app-icon/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${BASE_PATH}/app-icon/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${BASE_PATH}/app-icon/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
