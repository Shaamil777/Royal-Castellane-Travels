'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function TeamPage() {
  return (
    <>
      <Breadcrumb title="Our Team" pageName="Our Team" />


	{/*==================================================*/}
	{/* Start Team Section */}
	{/*==================================================*/}
	<div className="team-sectoin style__two style__inner">
		<div className="auto-container">
			<div className="row align-items-center pb-45">
				<div className="col-lg-8">
					<div className="section-main-title">
						<div className="section-title classic__title style__two">
							<h1 className="text-effect text-white"><span>TESTIMONIL</span></h1>
							<h1 className="text-effect text-white">meet our trusted <span
									className="section__style">sailors</span></h1>
							<h1 className="text-effect text-white">For ocean exploration</h1>
						</div>
					</div>
				</div>
				<div className="col-lg-4 text-right">
					<div className="defult-btn right-btn">
						<Link href="/blog-details">view All sailor <svg width="16" height="12" viewBox="0 0 16 12"
								fill="none" xmlns="http://www.w3.org/2000/svg">
								<path fillRule="evenodd" clipRule="evenodd"
									d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
									fill="white"></path>
							</svg></Link>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="col-xl-3 col-lg-4 col-md-6">
					<div className="team-single-box style__two wow fadeInUp">
						<div className="team-thumb">
							<figure><img src="/assets/images/home3/team1.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">golam mostofa</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6">
					<div className="team-single-box style__two wow fadeInUp">
						<div className="team-thumb">
							<figure><img src="/assets/images/home3/team2.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">anjelina watson</h1>
							<p className="team-bio">sailor</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6">
					<div className="team-single-box style__two wow fadeInUp">
						<div className="team-thumb">
							<figure><img src="/assets/images/home3/team3.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">John d. alexon</h1>
							<p className="team-bio">Web Developer</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6">
					<div className="team-single-box style__two wow fadeInUp">
						<div className="team-thumb">
							<figure><img src="/assets/images/home3/team4.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">jakulin Farnandez</h1>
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
