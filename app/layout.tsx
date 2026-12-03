import type { Metadata } from "next";
import { agency, agencyAssets } from "@/content/agency";
import Preloader from "@/components/Preloader";
import Header from "@/components/Header";
import MobileMenu from "@/components/MobileMenu";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import ScrollUp from "@/components/ScrollUp";
import WhatsAppButton from "@/components/WhatsAppButton";
import ScriptLoader from "@/components/ScriptLoader";
import ScrollRestorer from "@/components/ScrollRestorer";
import { SiteMenuProvider } from "@/components/SiteMenu";

export const metadata: Metadata = {
  title: agency.name,
  description: `${agency.tagline}. ${agency.category} in ${agency.location}.`,
  icons: { icon: { url: agencyAssets.favicon, sizes: "64x64", type: "image/png" } },
};

const cssFiles = [
  "/assets/css/bootstrap.min.css",
  "/assets/css/all.min.css",
  "/assets/css/swiper-bundle.min.css",
  "/assets/css/animation-text.css",
  "/assets/css/animate.css",
  "/assets/css/magnific-popup.css",
  "/assets/css/meanmenu.min.css",
  "/assets/css/odometer-theme.css",
  "/assets/css/custom.css",
  "/assets/css/style.css",
  "/assets/css/responsive.css",
  "/assets/css/coustom-animation.css",
  "/assets/css/scroll-up.css",
  "/assets/css/agency-brand.css",
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-US">
      <head>
        <meta charSet="UTF-8" />
        <meta httpEquiv="x-ua-compatible" content="ie=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {cssFiles.map((href, index) => (
          <link key={index} rel="stylesheet" href={href} type="text/css" media="all" />
        ))}
      </head>
      <body>
        <ScrollRestorer />
        <Preloader />
        <SiteMenuProvider>
          <Header />
          <MobileMenu />
          <Sidebar />
        </SiteMenuProvider>
        {children}
        <Footer />
        <ScrollUp />
        <WhatsAppButton />
        <ScriptLoader />
      </body>
    </html>
  );
}
