import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import type { ReactNode } from "react";
import "./cms-tokens.css";
import styles from "./shell.module.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--rc-font-sans-loaded",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--rc-font-display-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Royal Castellane Holidays | CMS",
  robots: { index: false },
};

export default function CmsRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-US" className={`${dmSans.variable} ${manrope.variable}`}>
      <body className={`rc-cms-root ${styles.body}`}>{children}</body>
    </html>
  );
}
