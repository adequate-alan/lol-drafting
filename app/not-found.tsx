import type { Metadata } from "next";
import Link from "next/link";
import AppLayout from "./(app)/layout";
import { PageHeader } from "@/components/ui";

// GitHub Pages serves this for any address the site does not have (out/404.html). It keeps the site's own shell, so the
// menu, the theme and a way back are there (alan, 2026-12-22, UI audit F4).
export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AppLayout>
      <PageHeader title="Page not found" desc="This address does not match a page here. It may have moved, or the link may be incomplete." />
      <p><Link className="btn primary" href="/">Draft Room</Link></p>
    </AppLayout>
  );
}
