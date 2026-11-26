'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function DonationPage() {
  return (
    <>
      <Breadcrumb title="Donation" pageName="Donation" />

	{/*==================================================*/}
	{/* Start Destination  Section */}
	{/*==================================================*/}
	<div className="destination-section style__inner">
		<div className="auto-container">
			<div className="row align-items-center">
				<div className="col-xl-6 ">
					<div className="section-main-title">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>destination</span> browse our top</h1>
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
							{/* Additional required wrapper */}
							<div className="swiper-wrapper">
								<div className="swiper-slide">
									<div className="destination-single-box">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/destination-thumb1.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><a href="#">sea and mountain</a></h1>
											<p>08 Trip</p>
										</div>
									</div>
								</div>
								<div className="swiper-slide">
									<div className="destination-single-box">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/destination-thumb2.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><a href="#">Athens Greece</a></h1>
											<p>10 Trip</p>
										</div>
									</div>
								</div>
								<div className="swiper-slide">
									<div className="destination-single-box">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/destination-thumb3.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><a href="#">pyramid egypt</a></h1>
											<p>12 Trip</p>
										</div>
									</div>
								</div>
								<div className="swiper-slide">
									<div className="destination-single-box">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/destination-thumb4.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><a href="#">mountain Nepal</a></h1>
											<p>14 Trip</p>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/destination-thumb2.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><a href="#">sea and mountain</a></h1>
											<p>08 Trip</p>
										</div>
									</div>
								</div>
							</div>
						</div>
						{/* slider prev and next button */}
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
	{/* Start Popular Section */}
	{/*==================================================*/}
	<div className="populer-section style__two">
		<div className="container-fluid">
			<div className="row">
				<div className="col-lg-12">
					<div className="section-main-title text-center">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>popular</span> browse our all</h1>
							<h1 className="text-effect text-white">tour and travel <span
									className="section__style">packages</span></h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="swiper popular__slider__active">
					{/* Additional required wrapper */}
					<div className="swiper-wrapper">

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box style__two wow fadeInUp">
									<div className="populer-country text-center">london</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/home2/populer1.png"
												alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Hawaiian Islands</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="#0CB2DB" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="#0CB2DB" />
													</g>
													<defs>
														<clipPath id="clip0_30_21">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												Maui, Hawaii, USA</span>
										</div>
										<div className="populer-price">
											<h2>$680.00 <span>/ Per Person</span></h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-days">
												<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<g clipPath="url(#clip0_30_36)">
															<path
																d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
																fill="#0CB2DB" />
															<path
																d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
																fill="#0CB2DB" />
														</g>
														<defs>
															<clipPath id="clip0_30_36">
																<rect width="18" height="18" fill="white" />
															</clipPath>
														</defs>
													</svg>
													05 Days</span>
											</div>
											<div className="popular-ratting ">
												<ul>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><span>(5.0)</span></li>
												</ul>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box style__two wow fadeInUp" data-wow-delay="300ms">
									<div className="populer-country text-center">Nepal</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/home2/populer2.png"
												alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Everest Base Camp</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="#0CB2DB" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="#0CB2DB" />
													</g>
													<defs>
														<clipPath id="clip0_30_22">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												Maui, Hawaii, USA</span>
										</div>
										<div className="populer-price">
											<h2>$690.00 <span>/ Per Person</span></h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-days">
												<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<g clipPath="url(#clip0_30_36)">
															<path
																d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
																fill="#0CB2DB" />
															<path
																d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
																fill="#0CB2DB" />
														</g>
														<defs>
															<clipPath id="clip0_30_37">
																<rect width="18" height="18" fill="white" />
															</clipPath>
														</defs>
													</svg>
													06 Days</span>
											</div>
											<div className="popular-ratting ">
												<ul>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><span>(5.0)</span></li>
												</ul>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box style__two wow fadeInUp" data-wow-delay="400ms">
									<div className="populer-country text-center">etaly</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/home2/populer3.png"
												alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Cinque Terre Coastal</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="#0CB2DB" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="#0CB2DB" />
													</g>
													<defs>
														<clipPath id="clip0_30_23">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												Maui, Hawaii, USA</span>
										</div>
										<div className="populer-price">
											<h2>$650.00 <span>/ Per Person</span></h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-days">
												<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<g clipPath="url(#clip0_30_36)">
															<path
																d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
																fill="#0CB2DB" />
															<path
																d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
																fill="#0CB2DB" />
														</g>
														<defs>
															<clipPath id="clip0_30_38">
																<rect width="18" height="18" fill="white" />
															</clipPath>
														</defs>
													</svg>
													10 Days</span>
											</div>
											<div className="popular-ratting ">
												<ul>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><span>(5.0)</span></li>
												</ul>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box style__two wow fadeInUp" data-wow-delay="600ms">
									<div className="populer-country text-center">china</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/home2/populer4.png"
												alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Tiger Leaping Gorge</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="#0CB2DB" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="#0CB2DB" />
													</g>
													<defs>
														<clipPath id="clip0_30_24">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												Maui, Hawaii, USA</span>
										</div>
										<div className="populer-price">
											<h2>$660.00 <span>/ Per Person</span></h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-days">
												<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<g clipPath="url(#clip0_30_36)">
															<path
																d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
																fill="#0CB2DB" />
															<path
																d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
																fill="#0CB2DB" />
														</g>
														<defs>
															<clipPath id="clip0_30_39">
																<rect width="18" height="18" fill="white" />
															</clipPath>
														</defs>
													</svg>
													07 Days</span>
											</div>
											<div className="popular-ratting ">
												<ul>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><span>(5.0)</span></li>
												</ul>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box style__two wow fadeInUp" data-wow-delay="900ms">
									<div className="populer-country text-center">Nepal</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/home2/populer2.png"
												alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Everest Base Camp</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="#0CB2DB" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="#0CB2DB" />
													</g>
													<defs>
														<clipPath id="clip0_30_25">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												Maui, Hawaii, USA</span>
										</div>
										<div className="populer-price">
											<h2>$690.00 <span>/ Per Person</span></h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-days">
												<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<g clipPath="url(#clip0_30_36)">
															<path
																d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
																fill="#0CB2DB" />
															<path
																d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
																fill="#0CB2DB" />
														</g>
														<defs>
															<clipPath id="clip0_30_40">
																<rect width="18" height="18" fill="white" />
															</clipPath>
														</defs>
													</svg>
													06 Days</span>
											</div>
											<div className="popular-ratting ">
												<ul>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><i className="fa-solid fa-star"></i></li>
													<li><span>(5.0)</span></li>
												</ul>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End  Popular Section */}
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
