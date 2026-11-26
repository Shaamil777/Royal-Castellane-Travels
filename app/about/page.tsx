'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import InnerHero from "@/components/InnerHero";
import { innerPages } from "@/content/pages";
import EnquiryForm from '@/components/EnquiryForm';

export default function AboutPage() {
  return (
    <>
      <InnerHero {...innerPages.about} />


	{/*==================================================*/}
	{/* Start about-section-one */}
	{/*==================================================*/}
	<div className="about-section-one style_two">
		<div className="auto-container">
			<div className="row">
				<div className="col-xl-6">
					<div className="about-thumb scale-up-img">
						<figure className=""><img className="scale-up" src="/assets/images/home2/about-img.png"
								alt="about-thumb" /></figure>
					</div>
				</div>
				<div className="col-xl-6">
					<div className="about-content">
						<div className="section-main-title">
							<div className="section-title">
								<h1 className="text-effect text-white"><span>ABOUT US</span> discover the world</h1>
								<h1 className="text-effect text-white">smart <span
										className="section__style">travel</span> with
									us</h1>
							</div>
							<p className="section-desc">Continually negotiate plug-and-play collaboration and
								travelling
								idea
								worldclas e-commerce. Uniquely engage embrace client-based testing
								procedures without one to one meta</p>
						</div>

						<div className="about-main-warpper">
							<div className="about-icon-box wow fadeInUp" data-wow-delay="0.5s">
								<div className="about-icon">
									<img src="/assets/images/home2/about-icon.png" alt="" />
								</div>
								<div className="about-icon-box-content">
									<h1>best award winning travel agency</h1>
								</div>
							</div>

							<div className="about-icon-box wow fadeInUp" data-wow-delay="0.5s">
								<div className="about-icon">
									<img src="/assets/images/home2/about-icon2.png" alt="" />
								</div>
								<div className="about-icon-box-content">
									<h1>Safety and Security travel guide</h1>
								</div>
							</div>
						</div>

						<div className="about-btn wow fadeInUp" data-wow-delay="0.6s">
							<a href="#">more about us<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
									xmlns="http://www.w3.org/2000/svg">
									<path fillRule="evenodd" clipRule="evenodd"
										d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
										fill="white" />
								</svg></a>
						</div>
						<div className="about-author">
							<div className="author">
								<img src="/assets/images/home2/about-author.png" alt="" />
							</div>
							<div className="about-author-bio">
								<h2>anjelina D. watson</h2>
								<p>CEO & Founder</p>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="about-shape bounce-animate">
			<img src="/assets/images/home2/about-sp.png" alt="" />
		</div>
	</div>
	{/*==================================================*/}
	{/* end about-section-one */}
	{/*==================================================*/}


	{/*==================================================*/}
	{/* Start Destination  Section */}
	{/*==================================================*/}
	<div className="destination-section style__two">
		<div className="auto-container">
			<div className="row align-items-center pb-10">
				<div className="col-xl-6 ">
					<div className="section-main-title">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>destination</span> browse <span
									className="section__style">popular</span></h1>
							<h1 className="text-effect text-white">destinations</h1>
						</div>
					</div>
				</div>
				<div className="col-xl-6">
					<p className="section-desc">Continually negotiate plug-and-play collaboration and idea
						worldclas e-commerce. Uniquely engage tested experience
						via modern travel equipment</p>
				</div>
			</div>
			<div className="row">
				<div className="col-lg-12">
					<div className="custom-swiper-slider">
						<div className="swiper destination__swiper">
							<div className="swiper-wrapper">

								<div className="swiper-slide">
									<div className="destination-single-box style__two">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/home2/destination1.png" alt="" />
											</figure>
											<div className="destination-content">
												<div className="destination-btn">
													<a href="#"><i className="fa-solid fa-arrow-right"></i></a>
												</div>
												<h2><a href="#">Bali, Indonesia</a></h2>
												<p>12 Trip</p>
											</div>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box style__two">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/home2/destination2.png" alt="" />
											</figure>
											<div className="destination-content">
												<div className="destination-btn">
													<a href="#"><i className="fa-solid fa-arrow-right"></i></a>
												</div>
												<h2><a href="#">Kyoto, Japan</a></h2>
												<p>08 Trip</p>
											</div>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box style__two">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/home2/destination3.png" alt="" />
											</figure>
											<div className="destination-content">
												<div className="destination-btn">
													<a href="#"><i className="fa-solid fa-arrow-right"></i></a>
												</div>
												<h2><a href="#">Santorini, Greece</a></h2>
												<p>10 Trip</p>
											</div>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box style__two">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/home2/destination4.png" alt="" />
											</figure>
											<div className="destination-content">
												<div className="destination-btn">
													<a href="#"><i className="fa-solid fa-arrow-right"></i></a>
												</div>
												<h2><a href="#">Sydney, Australia</a></h2>
												<p>09 Trip</p>
											</div>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box style__two">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/home2/destination1.png" alt="" />
											</figure>
											<div className="destination-content">
												<div className="destination-btn">
													<a href="#"><i className="fa-solid fa-arrow-right"></i></a>
												</div>
												<h2><a href="#">sea and mountain</a></h2>
												<p>08 Trip</p>
											</div>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box style__two">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/home2/destination3.png" alt="" />
											</figure>
											<div className="destination-content">
												<div className="destination-btn">
													<a href="#"><i className="fa-solid fa-arrow-right"></i></a>
												</div>
												<h2><a href="#">Santorini, Greece</a></h2>
												<p>10 Trip</p>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>
						<div className="destination__arrow__bx">
							<button className="slider-prev" tabIndex={0} aria-label="Previous slide"><i
									className="fa-solid fa-angle-left"></i></button>
							<button className="slider-next" tabIndex={0} aria-label="Next slide"><i
									className="fa-solid fa-angle-right"></i></button>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End Destination  Section*/}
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
										<input type="email" name="email" placeholder="Enter Your E-Mail"
											required />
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
