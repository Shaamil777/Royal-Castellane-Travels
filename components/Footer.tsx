'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AgencyLogo from "@/components/AgencyLogo";
import PhoneLinks from "@/components/PhoneLinks";
import { agency, agencyAssets } from "@/content/agency";
import { footerNav } from "@/content/site";

export default function Footer() {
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
                      <p>{agency.tagline}</p>
                      <p>{agency.address}</p>
                      <PhoneLinks separator={<br />} />
                    </div>
                    {agency.socialLinks.length > 0 && (<ul className="footer-social">{agency.socialLinks.map(({ href, label, iconClass }) => (<li key={href}><a href={href} aria-label={label}><i className={iconClass}></i></a></li>))}</ul>)}
                  </div>
                </div>
                {/*Footer Column*/}
                <div className="col-xl-3 offset-xl-3 col-lg-3 offset-lg-3 col-md-5 col-sm-12">
                  <div className="footer-widget-content">
                    <h1 className="footer-title">quick links</h1>
                    <ul className="footer-menu">
                      {footerNav.map((item) => (
                        <li key={item.href}><Link href={item.href}>{item.label}</Link></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
              {/*Footer Bottom*/}
              <div className="footer-bottom">
                <div className="row">
                  <div className="col-lg-12 text-center">
                    <p className="rc-footer-copyright">© {agency.name}</p>
                  </div>
                </div>
                <div className="row">
                  <div className="col-lg-12 text-center">
                    <div className="footer-automation-title">
                      <p className="rc-footer-brand">{agency.name}</p>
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
                  <div className="footer-desc">{agency.tagline}</div>
                  {agency.socialLinks.length > 0 && (<ul className="footer-social">{agency.socialLinks.map(({ href, label, iconClass }) => (<li key={href}><a href={href} aria-label={label}><i className={iconClass}></i></a></li>))}</ul>)}
                </div>
              </div>

              {/*Footer Column*/}
              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content right">
                  <h3 className="footer-title">Company</h3>
                  <ul className="footer-menu">
                    {footerNav.map((item) => (
                      <li key={item.href}><Link href={item.href}>{item.label} <i className="fa-solid fa-arrow-right"></i></Link></li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content">
                  <h3 className="footer-title">Contact Us</h3>
                  <div className="footer-content">
                    <div className="location"><span>Our Address</span>{agency.address}</div>
                    <ul className="contact-info">
                      {agency.phones.map((phone) => (
                        <li key={phone.href}><a href={phone.href}>{phone.display}</a></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content">
                  <h3 className="footer-title">Travel Gallery</h3>
                  <div className="recent-post">
                    {agencyAssets.footerGallery.map(({ src, alt }) => (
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
                  <div className="copyright-text">© {agency.name}</div>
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
