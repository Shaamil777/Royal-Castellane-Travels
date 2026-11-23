'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
                      <Link href="/"><img src="/assets/images/logo.png" alt="logo" /></Link>
                    </div>
                    <div className="footer-desc">Collaboratively myocardinate vertical
                      leadership skills through distributed in
                      methodologies assertively
                    </div>
                    <ul className="footer-social">
                      <li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
                      <li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
                      <li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
                      <li><a href="#"><i className="fa-brands fa-instagram"></i></a></li>
                    </ul>
                  </div>
                </div>
                {/*Footer Column*/}
                <div className="col-xl-5 col-lg-5 col-md-6 col-sm-12">
                  <div className="footer-widget-content text-center">
                    <h1 className="footer-sing-up-title">subscribe our newsletter
                      <br /> for latest any update and
                      <br /> seasonal offer&apos;s
                    </h1>
                    <div className="sign-up">
                      <form action="https://formspree.io/f/myyleorq" method="POST">
                        <div className="sign-up-form">
                          <div className="form-input-bx">
                            <input type="email" name="email" placeholder="Enter Your E-Mail" required />
                            <span><i className="fa-regular fa-envelope"></i></span>
                            <button type="submit">SUBSCRIBE</button>
                          </div>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
                {/*Footer Column*/}
                <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                  <div className="footer-widget-content">
                    <h1 className="footer-title">quick links</h1>
                    <ul className="footer-menu">
                      <li><Link href="/about">about us</Link></li>
                      <li><Link href="/tour-list">our guides</Link></li>
                      <li><Link href="/blog">latest blog</Link></li>
                      <li><Link href="/contact">contact us</Link></li>
                    </ul>
                  </div>
                </div>
              </div>
              {/*Footer Bottom*/}
              <div className="footer-bottom">
                <div className="row">
                  <div className="col-lg-12 text-center">
                    <div className="footer-automation-title">
                      <p className="typing">Travelik</p>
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
                    <Link href="/"><img src="/assets/images/footer-log2.png" alt="logo" /></Link>
                  </div>
                  <div className="footer-desc">Travelik is a modern &amp; luxury travel
                    comfortable agency in USA. Clients
                    also satisfied anytime
                  </div>
                  <ul className="footer-social">
                    <li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
                    <li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
                    <li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
                    <li><a href="#"><i className="fa-brands fa-instagram"></i></a></li>
                  </ul>
                </div>
              </div>

              {/*Footer Column*/}
              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content right">
                  <h3 className="footer-title">Company</h3>
                  <ul className="footer-menu">
                    <li><Link href="/about">about us <i className="fa-solid fa-arrow-right"></i></Link></li>
                    <li><Link href="/destination">our guides <i className="fa-solid fa-arrow-right"></i></Link></li>
                    <li><Link href="/blog">latest blog <i className="fa-solid fa-arrow-right"></i></Link></li>
                    <li><Link href="/contact">contact us <i className="fa-solid fa-arrow-right"></i></Link></li>
                  </ul>
                </div>
              </div>

              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content">
                  <h3 className="footer-title">Contact Us</h3>
                  <div className="footer-content">
                    <div className="location"><span>Our Address</span>130/B alexon super market street
                      <br /> Sandigo - USA
                    </div>
                    <ul className="contact-info">
                      <li className="email-text"><a href="#">Send E-Mail</a></li>
                      <li className="email-address"><a href="tel:+8896582">info.theme@gmail.com</a></li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="col-xl-3 col-lg-3 col-md-6 col-sm-12">
                <div className="footer-widget-content">
                  <h3 className="footer-title">Instagram post</h3>
                  <div className="recent-post">
                    <Link href="/galary"><img src="/assets/images/main-home-classic/1.png" alt="" /></Link>
                    <Link href="/galary"><img src="/assets/images/main-home-classic/2.png" alt="" /></Link>
                    <Link href="/galary"><img src="/assets/images/main-home-classic/3.png" alt="" /></Link>
                    <Link href="/galary"><img src="/assets/images/main-home-classic/4.png" alt="" /></Link>
                    <Link href="/galary"><img src="/assets/images/main-home-classic/5.png" alt="" /></Link>
                    <Link href="/galary"><img src="/assets/images/main-home-classic/6.png" alt="" /></Link>
                  </div>
                </div>
              </div>
            </div>
            {/*Footer Bottom*/}
            <div className="footer-bottom">
              <div className="row">
                <div className="col-lg-6 col-md-6">
                  <div className="copyright-text">© Travelik 2026 . All rights reserved by <a
                      href="https://themeforest.net/user/dreamit-solution/portfolio" target="_blank" rel="noopener noreferrer">Dream IT Solution</a>
                  </div>
                </div>
                <div className="col-lg-6 col-md-6">
                  <div className="footer-bottom-menu">
                    <ul>
                      <li><a href="#">Sitemap</a></li>
                      <li><a href="#">Terms &amp; Conditions</a></li>
                    </ul>
                  </div>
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
