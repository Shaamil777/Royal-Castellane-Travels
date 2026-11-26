'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function DestinationPage() {
  return (
    <>
      <Breadcrumb title="destination" pageName="destination" />


	{/*==================================================*/}
	{/* Start Destination  Section */}
	{/*==================================================*/}
	<div className="destination-section style__two">
		<div className="auto-container">
			<div className="row align-items-center pb-10">
				<div className="col-xl-6">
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
												<h1><a href="">Bali, Indonesia</a></h1>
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
												<h1><a href="#">Kyoto, Japan</a></h1>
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
												<h1><a href="#">Santorini, Greece</a></h1>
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
												<h1><a href="#">Sydney, Australia</a></h1>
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
												<h1><a href="#">sea and mountain</a></h1>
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
												<h1><a href="#">Santorini, Greece</a></h1>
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
