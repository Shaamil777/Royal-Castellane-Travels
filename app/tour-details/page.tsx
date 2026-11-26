'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function TourDetailsPage() {
  return (
    <>
      <Breadcrumb title="Tour Details" pageName="Tour Details" />


	{/*==================================================*/}
	{/* Start hotelio Service Details Section  */}
	{/*==================================================*/}
	<div className="blog-list donation-details">
		<div className="container">
			<div className="row">
				<div className="col-lg-12">
					<div className="custom-swiper-slider pb-100">
						<div className="swiper destination__swiper__inner">
							{/* Additional required wrapper */}
							<div className="swiper-wrapper">
								<div className="swiper-slide">
									<div className="donation-img">
										<img src="/assets/images/inner-page/donation-img1.jpg" alt="" />
									</div>
								</div>
								<div className="swiper-slide">
									<div className="donation-img">
										<img src="/assets/images/inner-page/donation-img2.jpg" alt="" />
									</div>
								</div>
								<div className="swiper-slide">
									<div className="donation-img">
										<img src="/assets/images/inner-page/donation-img3.jpg" alt="" />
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
			<div className="row">
				<div className="col-lg-8">
					<div className="blog-single-items">
						<div className="blog-details_itm">
							<div className="blog-contents">
								<div className="blog-content-text text-left">
									<h2>Overview</h2>
									<p className="qouik pb-30">Consectetur adipisicing elit sed do eiusmod tempor is
										incididunt ut
										labore et dolore of magna aliqua. ut enim ad minim veniam made of owl the quis
										nostrud exercitation ullamco laboris nisi ut aliquip ex ea dolor commodo
										consequat duis aute irure and dolor in reprehenderit.Nullam semper quam mauris
										nec mollis felis aliquam eu ut non gravida mi phasellus.</p>
									<h3 className="blog-dtls-title3">Top Destinations</h3>
									<p className="desc-style1">Nullam semper quam mauris, nec mollis felis aliquam eu. Ut
										non gravida mi. Phasellus sagittis mauris sit amet augue imperdiet pretium. Ut
										neque ex, hendrerit nec faucibus a, convallis a ipsum. Vestibulum nunc erat,
										venenatis et arcu eget, placerat imperdiet mauris.</p>
									<div className="col-lg-12">
										<div className="blog-details-list-item">
											<h3 className="blog-dtls-title3">Destinations Features</h3>
											<ul className="blog-details-list">
												<li><i className="fa-solid fa-angles-right"></i>Explaining historical,
													cultural, and natural significance of place</li>
												<li><i className="fa-solid fa-angles-right"></i>Assisting with logistics
													like hotel check-ins, local transport, and dining</li>
												<li><i className="fa-solid fa-angles-right"></i>Offering safety tips and
													local etiquette guidance</li>
												<li><i className="fa-solid fa-angles-right"></i>Customizing itineraries
													based on traveler interests</li>
											</ul>
										</div>
									</div>
									<div className="row pb-30">
										<div className="col-lg-6 col-md-6">
											<div className="blog-dtls-img image-anime">
												<img src="/assets/images/main-home-classic/blog-img1.png"
													alt="detls-thumb" />
											</div>
										</div>
										<div className="col-lg-6 col-md-6">
											<div className="blog-dtls-img image-anime">
												<img src="/assets/images/main-home-classic/blog-img2.png"
													alt="detls-thumb" />
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="row">
							<div className="col-lg-12">
								<div className="comment-bx">
									<div className="comment-title">
										<h3>Customer Review</h3>
									</div>
									<div className="blog-details-comment">
										<div className="blog-details-comment-thumb">
											<img src="/assets/images/inner-page/replay1.png" alt="replay" />
										</div>
										<div className="blog-details-comment-content">
											<h2>Moris Barbar</h2>
											<p>Interactively visualize top-line internal or "organic" sources rather
												than top-line niche mark
												unleash 24/7 opportunities after high standards in process improvements.
												Uniquely deploy
												methodologies with reliable information</p>

											<div className="blog-details-comment-reply">
												<a href="#">Reply</a>
											</div>
										</div>
									</div>
									<div className="blog-details-comment reply">
										<div className="blog-details-comment-thumb">
											<img src="/assets/images/inner-page/reply2.png" alt="replay" />
										</div>
										<div className="blog-details-comment-content">
											<h2>John Alexon</h2>
											<p>Interactively visualize top-line internal or "organic" sources rather
												than top-line
												unleash 24/7 opportunities after standards in process</p>

											<div className="blog-details-comment-reply">
												<a href="#">Reply</a>
											</div>
										</div>
									</div>
									<div className="comment-form">
										<div className="comment-title two">
											<h3>Leave A Comments</h3>
										</div>
										<EnquiryForm>
											<div className="row">
												<div className="col-md-6"><input type="text" className="comment-box"
														name="comment-name" placeholder="Your Name *" />
												</div>
												<div className="col-md-6"><input type="email" className="comment-box"
														name="comment-email" placeholder="Your E-Mail *" /></div>

												<div className="col-lg-12"><input type="text" className="comment-box"
														name="comment-website" placeholder="Your Website *" /></div>

												<div className="col-md-12">
													<textarea name="comment-message" className="mb-20" id="comment-msg-box"
														cols={30} rows={4} placeholder="Write Comments..."></textarea>
												</div>
												<div className="check_bx two">
													<input type="checkbox" />
													<p>Save your email info in the browser for next comments.</p>
												</div>
												<input type="submit" value="Submit Now" className="submit-comment" />
											</div>
										</EnquiryForm>
										<div id="status"></div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
				<div className="col-lg-4">
					<div className="tour-details-side">
						<div className="tour-sidebar-items">
							<h3>Tour Booking</h3>
							<ul className="form-list">
								<li>
									From Date:
									<div className="form-clt">
										<div className="date mb-25">
											<input type="date" />
										</div>
									</div>
								</li>
								<li>
									Time:
									<div className="form-clt d-flex gap-3">
										<label className="checkbox-single">
											<span className="d-flex gap-xl-3 gap-2 align-items-center">
												<span className="checkbox-area">
													<input type="checkbox" />
													<span className="checkmark"></span>
												</span>
												<span className="text-color">
													12:00
												</span>
											</span>
										</label>
										<label className="checkbox-single">
											<span className="d-flex gap-xl-3 gap-2 align-items-center">
												<span className="checkbox-area">
													<input type="checkbox" />
													<span className="checkmark"></span>
												</span>
												<span className="text-color">
													10:00
												</span>
											</span>
										</label>
									</div>
								</li>
							</ul>
							<div className="tickets-list">
								<p>Tickets</p>
								<div className="form-clt">
									<select className="number-select">
										<option value="">Select Quantity</option>
										<option value="1">1 Person</option>
										<option value="2">2 Persons</option>
										<option value="3">3 Persons</option>
										<option value="4">4 Persons</option>
										<option value="5">5 Persons</option>
										<option value="6">6 Persons</option>
										<option value="7">7 Persons</option>
										<option value="8">8 Persons</option>
										<option value="9">9 Persons</option>
										<option value="10">10 Persons</option>
									</select>
								</div>

							</div>
							<div className="extra-items">
								<p>Add Extra:</p>
								<label className="checkbox-single two d-flex justify-content-between align-items-center">
									<span className="d-flex gap-xl-3 gap-2 align-items-center">
										<span className="checkbox-area  d-center">
											<input type="checkbox" />
											<span className="checkmark d-center"></span>
										</span>
										<span className="text-color">
											Add service per booking
										</span>
									</span>
									<span className="text-color">$45</span>
								</label>
								<label className="checkbox-single two d-flex justify-content-between align-items-center">
									<span className="d-flex gap-xl-3 gap-2 align-items-center">
										<span className="checkbox-area d-center">
											<input type="checkbox" />
											<span className="checkmark d-center"></span>
										</span>
										<span className="text-color">
											Add service per personal
										</span>
									</span>
									<span className="text-color">$35</span>
								</label>
							</div>
							<ul className="total-list">
								<li>
									Total:
								</li>
								<li>
									$80
								</li>
							</ul>
							<button className="theme-btn" type="submit">
								Book Now
							</button>
							<p className="text">Need some help?</p>
						</div>
					</div>

					<div className="tour-sidebar-bg-image-items">
						<img src="/assets/images/home2/testi-thumb.png" alt="img" />
						<div className="tour-bg-content">
							<span>xplore The World</span>
							<h3>
								<Link href="/tour-details">Best Tourist Place</Link>
							</h3>
							<Link href="/tour-details" className="theme-btn">Explore Tours</Link>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End hotelio Service Details Section  */}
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
