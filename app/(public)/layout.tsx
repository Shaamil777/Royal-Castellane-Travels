import type { Metadata } from "next";
import { agency, agencyAssets } from "@/content/agency";
import { getPublicSiteLayoutView } from "@/lib/cms/public-content";
import DraftPreviewBanner from "@/components/DraftPreviewBanner";
import Preloader from "@/components/Preloader";
import Header from "@/components/Header";
import MobileMenu from "@/components/MobileMenu";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import ScriptLoader from "@/components/ScriptLoader";
import ScrollRestorer from "@/components/ScrollRestorer";
import { SiteMenuProvider } from "@/components/SiteMenu";

export async function generateMetadata(): Promise<Metadata> {
  const layout = await getPublicSiteLayoutView();
  return {
    title: layout.seoTitle,
    description: layout.seoDescription,
    icons: { icon: { url: agencyAssets.favicon, sizes: "64x64", type: "image/png" } },
    ...(layout.socialImage
      ? {
          openGraph: {
            images: [
              {
                url: layout.socialImage.src,
                width: layout.socialImage.width,
                height: layout.socialImage.height,
                alt: layout.socialImage.alt,
              },
            ],
          },
        }
      : {}),
  };
}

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
  "/assets/css/agency-brand.css",
];

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const layoutView = await getPublicSiteLayoutView();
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
        {layoutView.isPreview && <DraftPreviewBanner />}
        <ScrollRestorer />
        <Preloader />
        <SiteMenuProvider>
          <Header navItems={layoutView.mainNav} cta={layoutView.headerCta} />
          <MobileMenu navItems={layoutView.mainNav} agencyName={layoutView.agencyName} />
          <Sidebar
            agencyName={layoutView.agencyName}
            location={layoutView.location}
            tagline={layoutView.tagline}
            address={layoutView.address}
            cta={layoutView.headerCta}
            navItems={layoutView.mainNav}
            socialLinks={layoutView.socialLinks}
          />
        </SiteMenuProvider>
        {children}
        <Footer
          agencyName={layoutView.agencyName}
          tagline={layoutView.tagline}
          address={layoutView.address}
          socialLinks={layoutView.socialLinks}
          footerNavItems={layoutView.footerNav}
          phones={layoutView.phones}
          galleryImages={layoutView.footerGalleryImages}
          quickLinksHeading={layoutView.footerQuickLinksHeading}
          contactHeading={layoutView.footerContactHeading}
          galleryHeading={layoutView.footerGalleryHeading}
          copyright={layoutView.copyright}
        />
        <WhatsAppButton href={layoutView.whatsappUrl} />
        <ScriptLoader />
      </body>
    </html>
  );
}
