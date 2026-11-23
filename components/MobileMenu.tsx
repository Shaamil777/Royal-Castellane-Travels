'use client';

import Link from 'next/link';

export default function MobileMenu() {
  return (
    <>
      {/*========= Mobile Menu ========== */}
      <div className="mobile-menu-area sticky d-sm-block d-md-block d-lg-none">
        <div className="mobile-menu">
          <nav className="header-menu">
            <div className="mobile-logo">
              <Link className="logo_img" href="/" title="travelik">
                <img src="/assets/images/footer-logo.png" alt="logo" />
              </Link>
            </div>
            <ul className="nav_scroll">
              <li><Link href="/">Home</Link></li>
              <li><Link href="/about">About Us</Link></li>
              <li><a href="#">Tours</a>
                <ul className="sub_menu">
                  <li><Link href="/tour-grid">Tour Grid</Link></li>
                  <li><Link href="/tour-list">Tour List</Link></li>
                  <li><Link href="/tour-details">Tour Details</Link></li>
                </ul>
              </li>
              <li><a href="#">pages</a>
                <ul className="sub_menu">
                  <li><Link href="/about">About Us</Link></li>
                  <li><Link href="/service">Service</Link></li>
                  <li><Link href="/service">Service Details</Link></li>
                  <li><Link href="/destination">Destination</Link></li>
                  <li><Link href="/donation">Donation</Link></li>
                  <li><Link href="/donation-details">Donation Details</Link></li>
                  <li><Link href="/galary">Galary</Link></li>
                  <li><Link href="/login">Login</Link></li>
                  <li><Link href="/team">Team</Link></li>
                  <li><Link href="/team-details">Team Details</Link></li>
                  <li><Link href="/contact">Contact</Link></li>
                </ul>
              </li>
              <li><a href="#">Blog</a>
                <ul className="sub_menu">
                  <li><Link href="/blog">Blog</Link></li>
                  <li><Link href="/blog-list">Blog List</Link></li>
                  <li><Link href="/blog-2colum">Blog 2Colum</Link></li>
                  <li><Link href="/blog-details">Blog Details</Link></li>
                </ul>
              </li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </nav>
        </div>
      </div>
      {/*========= End Mobile Memu========== */}
    </>
  );
}
