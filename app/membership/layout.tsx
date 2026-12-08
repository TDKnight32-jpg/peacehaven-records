import type { Metadata, Viewport } from "next";
import { poppins, workSans } from "@/lib/brand-fonts";
import "./membership.css";

// Every /membership route (membership.peacehavenrunclub.com is rewritten here
// by proxy.ts). Cards are personal, so keep them all out of search engines.
export const metadata: Metadata = {
  title: "Member Card | Peacehaven Run Club",
  description: "Peacehaven Run Club live member card.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  // Name under the icon when a member taps Share → Add to Home Screen. The
  // icon itself comes from apple-icon.png / icon.png in this folder.
  appleWebApp: { title: "PRC Card" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#f7f3e8",
};

export default function MembershipLayout({ children }: LayoutProps<"/membership">) {
  return <div className={`membership-page ${poppins.variable} ${workSans.variable}`}>{children}</div>;
}
