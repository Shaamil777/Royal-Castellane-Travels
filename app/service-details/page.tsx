'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function ServiceDetailsPage() {
  return (
    <>
      <Breadcrumb title="Service Details" pageName="Service Details" />


	{/*==================================================*/}
	{/* Start hotelio Service Details Section  */}
	{/*==================================================*/}
	<div className="blog-list">
		<div className="auto-container">
			<div className="row">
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
						<h1 className="category-title">Popular Post</h1>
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
				<div className="col-lg-8">
					<div className="custom-scroll">
						<div className="hotelio-thumb image-anime">
							<img src="/assets/images/inner-page/service-details.jpg" alt="service-details" />
						</div>
						<div className="hotelio-title">
							<h2>Luxury Meets Convenience in Booking</h2>
						</div>
						<div className="hotelio-description" style={{"color":"#65677a"}}>
							<p>
								Welcome to a dental experience designed with you in mind. Our team of skilled
								professionals is
								here to provide compassionate, high-quality care, from preventive cleanings to advanced
								cosmetic procedures. We believe in building long-term relationships and are honored to
								be a
								part of your healthcare journey
							</p>
						</div>
						<div className="row">
							<div className="hotelio-title two">
								<h2>What to Expect</h2>
							</div>
							<div className="col-lg-6 col-md-6">
								<div className="hotelio-single-box">
									<ul>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Booking
											at Your Fingertips</li>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Hotel
											Booking Made Easy</li>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Comfort
											Meets Convenience</li>
										<li><img src="/assets/images/inner-page/check-icon.png"
												alt="check-icon" />Emergency Services</li>
									</ul>
								</div>
							</div>
							<div className="col-lg-6 col-md-6">
								<div className="hotelio-single-box">
									<ul>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Book
											Better Hotels</li>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Where
											Beauty Meets Precision</li>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Stay Is
											a Special Occasion</li>
										<li><img src="/assets/images/inner-page/check-icon.png" alt="check-icon" />Research
											and Development</li>
									</ul>
								</div>
							</div>
						</div>
						<div className="row">
							<div className="hotelio-title three">
								<h2>Ready to Support Your Hotel </h2>
							</div>
							<div className="col-lg-6 col-md-6">
								<div className="team-single-box style__two inner__team__bx wow fadeInUp">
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

							<div className="col-lg-6 col-md-6">
								<div className="team-single-box style__two inner__team__bx wow fadeInUp">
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
						</div>
					</div>
					{/* End */}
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
