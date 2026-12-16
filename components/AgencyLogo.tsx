import { agency, agencyAssets } from "@/content/agency";

type AgencyLogoProps = Readonly<{
  role: keyof typeof agencyAssets.logos;
}>;

export default function AgencyLogo({ role }: AgencyLogoProps) {
  const { src, width, height } = agencyAssets.logos[role];
  const isTopBar = role === "header" || role === "mobile" || role === "sticky";
  return (
    <img
      className="agency-logo"
      src={src}
      alt={agency.name}
      width={width}
      height={height}
      decoding="async"
      fetchPriority={isTopBar ? "high" : undefined}
    />
  );
}
