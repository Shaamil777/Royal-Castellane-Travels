'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AgencyLogo from "@/components/AgencyLogo";
import PhoneLinks from "@/components/PhoneLinks";
import { agency, agencyAssets } from "@/content/agency";
import { footerNav as defaultFooterNav, type NavItem } from "@/content/site";

export default function Footer({
  agencyName = agency.name,
  tagline = agency.tagline,
  address = agency.address,
  socialLinks = agency.socialLinks,
  footerNavItems = defaultFooterNav,
  phones = agency.phones,
  galleryImages = agencyAssets.footerGallery,
  quickLinksHeading = "quick links",
  companyHeading = "Company",
  contactHeading = "Contact Us",
  galleryHeading = "Travel Gallery",
  copyright,
}: {
  agencyName?: string;
  tagline?: string;
  address?: string;
  socialLinks?: ReadonlyArray<{ href: string; label: string; iconClass: string }>;
  footerNavItems?: readonly NavItem[];
  phones?: ReadonlyArray<{ display: string; href?: string; tel?: string }>;
  galleryImages?: ReadonlyArray<{ src: string; alt: string }>;
  quickLinksHeading?: string;
  companyHeading?: string;
  contactHeading?: string;
  galleryHeading?: string;
  copyright?: string;
}) {
  const pathname = usePathname();
  const isCreative = pathname === '/';

  if (isCreative) {
    return (
      <>
        {/*==================================================*/}
        {/* Start travelik Footer Area*/}
        {/*==================================================*/}
        <footer className="main-footer-one">
          <div className="main-footer-section">
            <div className="auto-container">
              <div className="row">
                {/*Footer Column*/}
                <div className="col-xl-4 col-lg-4 col-md-6">
                  <div className="footer-widget-content social">
                    <div className="logo">
                      <Link href="/"><AgencyLogo role="footerHome" /></Link>
                    </div>
                    <div className="footer-desc">
                      <p>{tagline}</p>
                      <p>{address}</p>
                      <PhoneLinks separator={<br />} />
                    </div>
                    {socialLinks.length > 0 && (<ul className="footer-social">{socialLinks.map(({ href, label, iconClass }) => (<li key={href}><a href={href} aria-label={label}><i className={iconClass}></i></a></li>))}</ul>)}
                  </div>
                </div>
                {/*Footer Column*/}
                <div className="col-xl-3 offset-xl-1 col-lg-3 offset-lg-1 col-md-6 col-sm-12">
                  <div className="footer-widget-content">
                    <h1 className="footer-title">{quickLinksHeading}</h1>
                    <ul className="footer-menu">
                      {footerNavItems.map((item) => (
                        <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
                      ))}
                    </ul>
                  </div>
                </div>
                {/*Footer Column — Official Accreditation*/}
                <div className="col-xl-3 offset-xl-1 col-lg-4 col-md-12 col-sm-12">
                  <div className="footer-widget-content rc-footer-accreditation">
                    <h1 className="footer-title">Accreditation</h1>
                    <div className="rc-iata-badge">
                      <img
                        src="/assets/images/badges/iata-accredited-agent.png"
                        alt="IATA Accredited Agent"
                        width={210}
                        height={71}
                        loading="lazy"
                      />
                    </div>
                    <p className="rc-iata-caption">
                      Officially accredited by the International Air Transport Association.
                    </p>
                  </div>
                </div>
              </div>
              {/*Footer Bottom*/}
              <div className="footer-bottom">
                <div className="row">
                  <div className="col-lg-12 text-center">
                    <p className="rc-footer-copyright">{copyright ?? `© ${agencyName}`}</p>
                  </div>
                </div>
                <div className="row">
                  <div className="col-lg-12 text-center">
                    <div className="footer-automation-title">
                      <p className="rc-footer-brand">{agencyName}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </footer>
        {/*==================================================*/}
        {/* End travelik Footer Area*/}
        {/*==================================================*/}
      </>
    );
  }

  return (
    <>
      {/*==================================================*/}
      {/* Start travelik Footer Area (Classic)*/}
      {/*==================================================*/}
      <footer className="main-footer-one classic">
        <div className="main-footer-section">
          <div className="auto-container">
            <div className="row">
              {/*Footer Column*/}
              <div className="col-xl-3 col-lg-3 col-md-6">
                <div className="footer-widget-content social">
                  <div className="logo">
                    <Link href="/"><AgencyLogo role="footerInner" /></Link>
                  </div>
                  <div className="footer-desc">{tagline}</div>
                  <div className="rc-iata-badge rc-iata-badge--compact">
                    <img
                      src="/assets/images/badges/iata-accredited-agent.png"
                      alt="IATA Accredited Agent"
                      width={168}
                      height={56}
                      loading="lazy"
                    />
                  </div>
                  {socialLinks.length > 0 && (<ul className="footer-social">{socialLinks.map(({ href, label, iconClass }) => (<li key={href}><a href={href} aria-label={label}><i className={iconClass}></i></a></li>))}</ul>)}
                </div>
              </div>

              {/*Footer Column*/}
              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content right">
                  <h3 className="footer-title">{companyHeading}</h3>
                  <ul className="footer-menu">
                    {footerNavItems.map((item) => (
                      <li key={item.href}><Link href={item.href}>{item.label} <i className="fa-solid fa-arrow-right"></i></Link></li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content">
                  <h3 className="footer-title">{contactHeading}</h3>
                  <div className="footer-content">
                    <div className="location"><span>Our Address</span>{address}</div>
                    <ul className="contact-info">
                      {phones.map((phone) => {
                        const target = phone.href ?? phone.tel ?? "#";
                        return <li key={target}><a href={target}>{phone.display}</a></li>;
                      })}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content">
                  <h3 className="footer-title">{galleryHeading}</h3>
                  <div className="recent-post">
                    {galleryImages.map(({ src, alt }) => (
                      <span key={src}><img src={src} alt={alt} width={107} height={107} /></span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {/*Footer Bottom*/}
            <div className="footer-bottom">
              <div className="row">
                <div className="col-lg-12 text-center">
                  <div className="copyright-text">{copyright ?? `© ${agencyName}`}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>
      {/*==================================================*/}
      {/* End travelik Footer Area (Classic)*/}
      {/*==================================================*/}
    </>
  );
}
