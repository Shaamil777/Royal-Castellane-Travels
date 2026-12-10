import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./cms-tokens.css";
import styles from "./shell.module.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--rc-font-sans-loaded",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Admin | Royal Castellane Holidays",
  robots: { index: false },
};

export default function CmsRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-US" className={inter.variable}>
      <body className={`rc-cms-root ${styles.body}`}>{children}</body>
    </html>
  );
}
