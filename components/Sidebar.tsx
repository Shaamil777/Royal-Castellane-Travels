'use client';

import Link from 'next/link';

export default function Sidebar() {
  return (
    <>
      {/* Sidebar Cart Item */}
      <div className="xs-sidebar-group info-group">
        <div className="xs-overlay xs-bg-black"></div>
        <div className="xs-sidebar-widget">
          <div className="sidebar-widget-container">
            <div className="widget-heading">
              <a href="#" className="close-side-widget">
                <i className="far fa-times-circle"></i>
              </a>
            </div>
            <div className="sidebar-textwidget">
              {/* Sidebar Info Content */}
              <div className="sidebar-info-contents">
                <div className="content-inner">
                  <div className="nav-logo">
                    <Link href="/"><img src="/assets/images/footer-logo.png" alt="logo" /></Link>
                  </div>
                  <div className="content-box">
                    <h2>About Us</h2>
                    <p className="text">The argument in favor of using filler text goes something like this: If
                      you use real content in the Consulting Process, anytime you reach a review point
                      you&apos;ll end up reviewing and negotiating the content itself and not the design.</p>
                    <Link href="/index" className="theme-btn btn-style-two"><span>Consultation</span> <i
                      className="fas fa-heart"></i></Link>
                  </div>
                  <div className="contact-info">
                    <h2>Contact Info</h2>
                    <ul className="list-style-one">
                      <li><span className="icon flaticon-email"></span>Chicago 12, Melborne City, USA</li>
                      <li><span> <i className="bi bi-telephone-inbound"></i> </span>(+001) 123-456-7890</li>
                      <li><span><i className="bi bi-geo-alt"></i></span>Example @gmail.com</li>
                      <li><span><i className="bi bi-clock"></i></span>Week Days: 09.00 to 18.00 Sunday: Closed
                      </li>
                    </ul>
                  </div>
                  {/* Social Box */}
                  <ul className="social-box">
                    <li className="facebook"><a href="#" className="fab fa-facebook-f"></a></li>
                    <li className="twitter"><a href="#" className="fab fa-instagram"></a></li>
                    <li className="linkedin"><a href="#" className="fa-brands fa-x-twitter"></a></li>
                    <li className="instagram"><a href="#" className="fab fa-pinterest-p"></a></li>
                    <li className="youtube"><a href="#" className="fab fa-linkedin-in"></a></li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
