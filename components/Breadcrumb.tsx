"use client";

import Link from "next/link";

interface BreadcrumbProps {
  title: string;
  pageName?: string;
  bgImage?: string;
}

export default function Breadcrumb({
  title,
  pageName,
  bgImage = "/assets/images/inner-page/inr-banner.jpg",
}: BreadcrumbProps) {
  return (
    <div
      className="breadcumb-section d-flex align-items-center"
      style={{ backgroundImage: `url(${bgImage})` }}
    >
      <div className="container">
        <div className="row">
          <div className="col-lg-12">
            <div className="breadcumb-content text-center">
              <h1>{title}</h1>
              <ul className="breadcumb-item">
                <li>
                  <Link href="/">
                    <i className="fa-solid fa-house"></i> Home{" "}
                  </Link>
                </li>
                <li>
                  <i className="fa-solid fa-arrow-right-long"></i>
                  {pageName || title}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
