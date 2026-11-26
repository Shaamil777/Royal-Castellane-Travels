import { agency, agencyAssets } from "@/content/agency";

type AgencyLogoProps = Readonly<{
  role: keyof typeof agencyAssets.logos;
}>;

export default function AgencyLogo({ role }: AgencyLogoProps) {
  const { src, width, height, srcSmall, widthSmall } = agencyAssets.logos[role];
  return (
    <img
      className="agency-logo"
      src={src}
      srcSet={srcSmall && widthSmall ? `${srcSmall} ${widthSmall}w, ${src} ${width}w` : undefined}
      sizes="160px"
      alt={agency.name}
      width={width}
      height={height}
    />
  );
}
