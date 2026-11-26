'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function BlogDetailsPage() {
  return (
    <>
      <Breadcrumb title="Blog Details" pageName="Blog Details" />


	{/*==================================================*/}
	{/* Start hotelio Service Details Section  */}
	{/*==================================================*/}
	<div className="blog-list details">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-8">
					<div className="blog-single-items">
						<div className="blog-thumb image-anime">
							<img src="/assets/images/inner-page/blog-details.png" alt="Blog img" />
						</div>
						<div className="blog-details_itm">
							<div className="blog-contents">
								<div className="blog-meta">
									<span className="left"><Link href="/blog-details"> december 09,12,2026</Link> <i
											className="fas fa-slash"></i> LUXURY HOTEL</span>
								</div>
								<div className="blog-content-text text-left">
									<h2>Tour guide who give you proper information about every destination</h2>
									<p className="qouik">Choosing a destination can be exciting but also a bit overwhelming
										with so many amazing places out there! Let's narrow it Travlla is a
										multi-award-winning strategy and content creation agency that specializes in
										travel arketing. Morbi consequat risus consequat, porttitor orci sit amet,
										iaculis nisl. Integer quis sapien nec elit ultrices euismon sit amet id lacus.
										Sed a imperdiet erat. Duis eu est dignissim lacus dictum</p>

									<p className="qouik2">Here’s a curated overview of top travel destinations and what
										makes each one special, perfect for your next adventure or web project
										inspiration: Tropical beaches, spiritual retreats, water sports Futuristic tech,
										ancient temples, vibrant culture Desert landscapes, forts, palaces, vibrant
										festivals Table Mountain, vineyards, coastal drives Gaudí architecture, beaches,
										tapas Skyscrapers, desert safaris, luxury shopping Palaces, K-pop culture,
										street food Fjords, hiking trails, Maori culture Alps, lakes, scenic trains.
									</p>
									<h3 className="blog-dtls-title3">What precautions should we take while travelling?</h3>
									<p className="desc-style1">Choosing a destination can be exciting but also a bit
										overwhelming with so many amazing places out there! Let's narrow it Travlla is a
										multi-award-winning strategy and content creation agency that specializes in
										travel arketing. Morbi consequat risus consequat, porttitor orci sit amet,
										iaculis nisl. Integer quis sapien nec elit ultrices euismon sit amet id lacus.
										Sed a imperdiet erat. Duis eu est dignissim lacus dictum

									</p>
									<div className="col-lg-12">
										<div className="blog-details-list-item">
											<ul className="blog-details-list">
												<li><i className="fa-solid fa-angles-right"></i>Stay aware of local laws and
													customs</li>
												<li><i className="fa-solid fa-angles-right"></i>Keep copies of important
													documents </li>
												<li><i className="fa-solid fa-angles-right"></i>Stay hydrated and eat wisely
												</li>
												<li><i className="fa-solid fa-angles-right"></i>Download offline maps and
													translation apps</li>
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
									<p className="desc-style1">Choosing a destination can be exciting but also a bit
										overwhelming with so many amazing places out there! Let's narrow it Travlla is a
										multi-award-winning strategy and content creation agency that specializes in
										travel arketing. Morbi consequat risus consequat, porttitor orci sit amet,
										iaculis nisl. Integer quis sapien nec elit ultrices euismon sit amet id lacus.
										Sed a imperdiet erat. Duis eu est dignissim lacus dictum
									</p>
									<p>Why do you go away? So that you can come back. So that you can see the place you
										came from with new eyes and extra colors. And the people there see you
										differently, too. Coming back to where you started is not the same as never
										leaving.</p>
									<div className="blog-details-social">
										<div className="blog-social-tags">
											<ul>
												<li><strong>Tag :</strong></li>
												<li><a href="#">SPA Center</a></li>
												<li><a href="#">Luxury</a></li>
											</ul>
										</div>
										<div className="single-blog-social-icon">
											<ul>
												<li><strong>Share :</strong></li>
												<li><a href="#">FB</a></li>
												<li><a href="#">TW</a></li>
												<li><a href="#">LN</a></li>
												<li><a href="#">PI</a></li>
											</ul>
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
