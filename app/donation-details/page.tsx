'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function DonationDetailsPage() {
  return (
    <>
      <Breadcrumb title="Donation Details" pageName="Donation Details" />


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
							<div className="col-lg-6 col-md-6">
								<div className="populer-single-box style-classic style__three style__four style__inner">
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img
												src="/assets/images/home3/populer-img3.png" alt="popuer-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h4 className="popular-title">white horizon</h4>
										<div className="populer-price">
											<h3>$690.00 <span>/ Per Person</span></h3>
										</div>
										<div className="popular-info-box">
											<div className="info-item">
												<span className="label">Length</span>
												<span className="value">56 cm</span>
											</div>
											<div className="info-item">
												<span className="label">Capacity</span>
												<span className="value">7 People</span>
											</div>
											<div className="info-item">
												<span className="label">Type</span>
												<span className="value">Family</span>
											</div>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn defult-btn wow fadeInUp">
												<Link href="/tour-details">BOOK NOW<svg width="16" height="12"
														viewBox="0 0 16 12" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
											</div>
										</div>
									</div>
								</div>
							</div>

							<div className="col-lg-6 col-md-6">
								<div className="populer-single-box style-classic style__three style__four style__inner">
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img
												src="/assets/images/home3/populer-img2.png" alt="popuer-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h4 className="popular-title">Carpe Diem yacht</h4>
										<div className="populer-price">
											<h3>$680.00 <span>/ Per Person</span></h3>
										</div>
										<div className="popular-info-box">
											<div className="info-item">
												<span className="label">Length</span>
												<span className="value">56 cm</span>
											</div>
											<div className="info-item">
												<span className="label">Capacity</span>
												<span className="value">7 People</span>
											</div>
											<div className="info-item">
												<span className="label">Type</span>
												<span className="value">Family</span>
											</div>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn defult-btn wow fadeInUp">
												<Link href="/tour-details">BOOK NOW<svg width="16" height="12"
														viewBox="0 0 16 12" fill="none"
														xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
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
					{/* box 1 */}
					<div className="hotelio-category-box">
						<div className="search-bx">
							<form action="#" method="get">
								<input type="text" className="src-input-box" placeholder="Search...." name="s" defaultValue=""
									title="src-input-box" />
								<button className="subscribe-btn" type="submit">
									<i className="fa-solid fa-magnifying-glass"></i>
								</button>
							</form>
						</div>
					</div>
					{/* box 2 */}
					<div className="hotelio-category-box">
						<h3 className="category-title">Popular Post</h3>
						<div className="hotelio-category-items d-flex">
							<div className="post-thumb">
								<a className="image-anime" href="#"><img src="/assets/images/inner-page/rcnt01.png"
										alt="rcnt" /></a>
							</div>
							<div className="category-content">
								<h2>
									<a href="#"> Discount Period every year
										Valuable Clients </a>
								</h2>
								<h3>December 09,12,2026</h3>
							</div>
						</div>
						<div className="hotelio-category-items d-flex">
							<div className="post-thumb">
								<a className="image-anime" href="#"><img src="/assets/images/inner-page/rcnt02.png"
										alt="rcnt" /></a>
							</div>
							<div className="category-content">
								<h2>
									<a href="#">
										Pre Booking Benifits for the
										Traveller on our Hotel
									</a>
								</h2>
								<h3>December 09,12,2026</h3>
							</div>
						</div>
						<div className="hotelio-category-items upp d-flex">
							<div className="post-thumb">
								<a className="image-anime" href="#"><img src="/assets/images/inner-page/rcnt03.png"
										alt="rcnt" /></a>
							</div>
							<div className="category-content">
								<h2>
									<a href="#"> How to Book a Room online Step by Step Guide </a>
								</h2>
								<h3>December 09,12,2026</h3>
							</div>
						</div>
					</div>
					{/* box 3 */}
					<div className="hotelio-category-box two">
						<h3 className="category-title">Categories</h3>
						<ul className="hotelio-service">
							<li><Link href="/"><i className="fa-solid fa-angles-right"></i>Luxury Hotels <span><i
											className="fa-solid fa-arrow-right-long"></i></span></Link></li>
							<li><Link href="/restaurant"><i className="fa-solid fa-angles-right"></i>Restaurents <span><i
											className="fa-solid fa-arrow-right-long"></i></span></Link></li>
							<li><Link href="/relux"><i className="fa-solid fa-angles-right"></i>SPA Center <span><i
											className="fa-solid fa-arrow-right-long"></i></span></Link></li>
							<li><Link href="/sports"><i className="fa-solid fa-angles-right"></i>Health Club <span><i
											className="fa-solid fa-arrow-right-long"></i></span></Link></li>
							<li><Link href="/dine"><i className="fa-solid fa-angles-right"></i>Dine Overview <span><i
											className="fa-solid fa-arrow-right-long"></i></span></Link></li>
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>Uncategories <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
						</ul>
					</div>
					{/* box 4 */}
					<div className="hotelio-category-box">
						<h3 className="category-title">Tag</h3>
						<ul className="list_category">
							<li><a href="#">Food</a></li>
							<li><a href="#">Tour</a></li>
							<li><a href="#">Pool</a></li>
							<li><a href="#">Safari</a></li>
							<li><a href="#">Sky View</a></li>
							<li><a href="#">Hotel</a></li>
							<li><a href="#">Travel</a></li>
							<li><a href="#">Luxury</a></li>
							<li><a href="#">Wildlife</a></li>
						</ul>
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
