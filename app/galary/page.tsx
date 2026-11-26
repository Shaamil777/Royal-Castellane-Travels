'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function GalaryPage() {
  return (
    <>
      <Breadcrumb title="Galary" pageName="Galary" />

	{/*==================================================*/}
	{/* Start Galary Section */}
	{/*==================================================*/}
	<div className="photography-sectoin">
		<div className="auto-container">
			<div className="row align-items-center pb-50">
				<div className="col-lg-9">
					<div className="section-main-title">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>GALARY</span> SEE OUR TRAVEL</h1>
							<h1 className="text-effect text-white">photography</h1>
						</div>
					</div>
				</div>
				<div className="col-lg-3">
					<div className="counter-single-box">
						<div className="counter-title">
							<h2>10</h2>
							<h2>K</h2>
							<h2>+</h2>
						</div>
						<div className="counter-des">
							<p>successfully <br /> placed visited</p>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="container-fluid">
			<div className="row">
				<div className="col-lg-12 pl-0 pr-0">
					<div className="gallery-marquee">
						<div className="gelary-track">
							{/* Original 5 images */}
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-1.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-2.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-3.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-4.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-5.png" alt="" /></a>

							{/* Duplicate for infinite scroll */}
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-1.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-2.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-3.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-4.png" alt="" /></a>
							<a href="#" className="galary-thumb"><img src="/assets/images/main-home/gelary-5.png" alt="" /></a>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="galary-all-sp">
			<div className="galary-sp1"><img src="/assets/images/main-home/gelary-sp1.png" alt="" /></div>
			<div className="galary-sp2"><img src="/assets/images/main-home/gelary-sp2.png" alt="" /></div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End Galary Section */}
	{/*==================================================*/}


	{/*==================================================*/}
	{/* Start Team Section */}
	{/*==================================================*/}
	<div className="team-sectoin">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12 pb-60">
					<div className="section-main-title text-center">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>guide</span> Discover the expert</h1>
							<h1 className="text-effect text-white">Leading through nature & adventure</h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row advance-wrap">
				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team1.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">anjelina watson</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp" data-wow-delay="300ms">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team2.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">john d. alexon</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp" data-wow-delay="400ms">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team3.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">Elezabeth shorna</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp" data-wow-delay="600ms">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team4.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">david x. cornel</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End Team Section */}
	{/*==================================================*/}


	{/*==================================================*/}
	{/* Start Testimonial Section */}
	{/*==================================================*/}
	<div className="travelling-offer-section style__two">
		<div className="auto-container">
			<div className="row align-items-center">
				<div className="col-lg-4 col-md-6">
					<div className="travelling-title">
						<h2>Plan your next escape <br /> with {agency.shortName}</h2>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="news-img">
						<img src={agencyAssets.newsletter} alt="" width={225} height={237} />
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="subscribe-signle-box right-warpper style__two">
						<div className="sign-up">
							<EnquiryForm>
								<div className="sign-up-form">
									<div className="form-input-bx">
										<input type="email" name="email" placeholder="Enter Your E-Mail" required />
										<span><i className="fa-regular fa-envelope"></i></span>
										<button type="submit">SUBSCRIBE</button>
									</div>
								</div>
							</EnquiryForm>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End Testimonial Section */}
	{/*==================================================*/}


	{/*==================================================*/}
    </>
  );
}
