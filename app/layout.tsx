import type { Metadata } from "next";
import Preloader from "@/components/Preloader";
import Header from "@/components/Header";
import MobileMenu from "@/components/MobileMenu";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import ScrollUp from "@/components/ScrollUp";
import ScriptLoader from "@/components/ScriptLoader";

export const metadata: Metadata = {
  title: "travelik – Hotel Booking & Travel Resort",
  icons: {
    icon: "/assets/images/fav-icon.png",
  },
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
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {cssFiles.map((href, index) => (
          <link key={index} rel="stylesheet" href={href} type="text/css" media="all" />
        ))}
      </head>
      <body>
        <Preloader />
        <Header />
        <MobileMenu />
        <Sidebar />
        {children}
        <Footer />
        <ScrollUp />
        <ScriptLoader />
      </body>
    </html>
  );
}
