import InnerHero from "@/components/InnerHero";
import { defaultHeroImage } from "@/content/pages";

interface BreadcrumbProps {
  title: string;
  pageName?: string;
  bgImage?: string;
}

/**
 * Compatibility wrapper. The template inner pages that have not been redesigned yet still call
 * <Breadcrumb>, and now receive the shared inner-page hero. New pages should use <InnerHero>
 * with content from content/pages.ts.
 */
export default function Breadcrumb({ title, pageName, bgImage }: BreadcrumbProps) {
  return (
    <InnerHero
      title={title}
      breadcrumbs={[{ label: "Home", href: "/" }, { label: pageName || title }]}
      image={bgImage ? { ...defaultHeroImage, src: bgImage, src2x: undefined, width2x: undefined } : undefined}
    />
  );
}
