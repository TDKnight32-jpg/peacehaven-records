import type { Metadata, Viewport } from "next";
import { Poppins, Work_Sans } from "next/font/google";
import "./membership.css";

// Every /membership route (membership.peacehavenrunclub.com is rewritten here
// by proxy.ts). Cards are personal, so keep them all out of search engines.
export const metadata: Metadata = {
  title: "Member Card | Peacehaven Run Club",
  description: "Peacehaven Run Club live member card.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#f7f3e8",
};

const poppins = Poppins({
  weight: ["500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-poppins",
});

const workSans = Work_Sans({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-work-sans",
});

export default function MembershipLayout({ children }: LayoutProps<"/membership">) {
  return <div className={`membership-page ${poppins.variable} ${workSans.variable}`}>{children}</div>;
}
