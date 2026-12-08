import { Poppins, Work_Sans } from "next/font/google";

// The club brand's typefaces, shared by every section that uses them
// (Couch to 5K, member cards). Each font is declared exactly once: two
// layouts loading the same family under the same CSS variable with
// different weights broke the Vercel build.
export const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});
