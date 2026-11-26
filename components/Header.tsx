'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AgencyLogo from "@/components/AgencyLogo";
import { agency } from "@/content/agency";
import { headerCta, isNavActive, mainNav, visibleNav } from "@/content/site";
import { useSiteMenu } from "@/components/SiteMenu";

export default function Header() {
  const pathname = usePathname();
  const { open, toggle } = useSiteMenu();
  const menuItems = (
    <ul className="nav_scroll">
      {visibleNav(mainNav).map((item) => {
        const active = isNavActive(item, pathname);
        return (
          <li key={item.href}>
            <Link href={item.href} aria-current={active ? 'page' : undefined}>{item.label}</Link>
          </li>
        );
      })}
    </ul>
  );
  const phoneSvg = (
    <svg width="24" height="23" viewBox="0 0 24 23" fill="none"
      xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd"
        d="M14.4216 21.1172C14.4216 20.2877 13.7491 19.6152 12.9196 19.6152H11.0804C10.6821 19.6152 10.3 19.7735 10.0184 20.0551C9.73668 20.3368 9.57844 20.7188 9.57844 21.1172C9.57844 21.9467 10.2509 22.6192 11.0804 22.6192H12.9196C13.7491 22.6192 14.4216 21.9467 14.4216 21.1172ZM3.15755 17.2442C3.40842 17.2634 3.71194 17.2744 4.01681 17.2566C4.20791 18.2255 4.72944 19.0981 5.49235 19.7252C6.25526 20.3524 7.21223 20.6953 8.19984 20.6953H8.77294C8.72203 20.9742 8.7219 21.2601 8.77256 21.5391H8.19984C6.98613 21.5391 5.81209 21.1068 4.88811 20.3198C3.96414 19.5328 3.35064 18.4425 3.15755 17.2442ZM2.72836 16.3464C1.96555 16.2178 1.27297 15.8231 0.773512 15.2324C0.27405 14.6417 3.8064e-06 13.8931 0 13.1196L0 11.1254C0 10.2575 0.344767 9.42511 0.958458 8.81141C1.57215 8.19771 2.40449 7.85293 3.27239 7.85292H3.49022C3.83841 3.45811 7.51538 0 12 0C16.4846 0 20.1616 3.45811 20.5098 7.85292H20.7276C21.5955 7.85293 22.4279 8.19771 23.0415 8.81141C23.6552 9.42511 24 10.2575 24 11.1254V13.1196C24 13.9875 23.6552 14.8198 23.0415 15.4335C22.4279 16.0472 21.5955 16.392 20.7276 16.392H19.7619C19.3614 16.392 19.0368 16.0673 19.0368 15.6668V8.53678C19.0368 4.65047 15.8863 1.5 12 1.5C8.11369 1.5 4.96322 4.65047 4.96322 8.53678V15.6668C4.96322 15.9496 4.80136 16.1946 4.5652 16.3142C3.91514 16.5398 2.907 16.3766 2.72836 16.3464Z"
        fill="var(--color-gold)" />
    </svg>
  );

  const bookArrowSvg = (
    <svg width="16" height="12" viewBox="0 0 16 12" fill="none"
      xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd"
        d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
        fill="currentColor" />
    </svg>
  );

  // Standard Header
  return (
    <>
      {/*==================================================*/}
      {/* Start travelik Header Area*/}
      {/*==================================================*/}
      <div className="travelik-header-area" id="sticky-header">
        <div className="container-fluid">
          <div className="row header-wrap align-items-center">
            <div className="col-lg-6">
              <nav className="header-menu" aria-label="Primary">
                <div className="header-sidbar-button">
                  <button
                    type="button"
                    className="rc-menu-toggle"
                    aria-label="Open information panel"
                    aria-haspopup="dialog"
                    aria-expanded={open === 'sidebar'}
                    aria-controls="rc-sidebar"
                    onClick={() => toggle('sidebar')}
                  >
                    <svg width="30" height="18" viewBox="0 0 30 18" fill="none"
                      xmlns="http://www.w3.org/2000/svg">
                      <line y1="1" x2="30" y2="1" stroke="var(--color-gold)" strokeWidth="2" />
                      <line y1="9" x2="30" y2="9" stroke="var(--color-gold)" strokeWidth="2" />
                      <line y1="17" x2="20" y2="17" stroke="var(--color-gold)" strokeWidth="2" />
                    </svg>
                  </button>
                </div>
                {menuItems}
              </nav>
            </div>
            <div className="col-lg-2">
              <div className="header-logo">
                <Link className="active_logo" href="/"><AgencyLogo role="header" /></Link>
                <Link className="logo_two" href="/"><AgencyLogo role="sticky" /></Link>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="header-right-wrapper">
                <div className="header-call-info">
                  <p>{phoneSvg} Call: <a href={agency.phone.href}>{agency.phone.display}</a></p>
                </div>
                <div className="header-sidebar">
                  <div className="header-btn">
                    <Link href={headerCta.href}>{headerCta.label} {bookArrowSvg}</Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/*==================================================*/}
      {/* End travelik Header Area*/}
      {/*==================================================*/}
    </>
  );
}
