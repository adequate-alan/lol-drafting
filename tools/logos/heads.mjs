// Throwaway: Last-Modified of each LoL Esports logo file, to date the files whose names carry no upload time.
import { readFileSync } from "node:fs";
for (const u of JSON.parse(readFileSync("tools/logos/urls.json", "utf8"))) {
  const r = await fetch(u, { method: "HEAD" });
  console.log(`::notice title=${u.split("/").pop().slice(0, 60)}::${r.status} last-modified ${r.headers.get("last-modified")}`);
}
