'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function Blog2ColumPage() {
  return (
    <>
      <Breadcrumb title="Blog List" pageName="Blog List" />


	{/*==================================================*/}
	{/* Start hotelio Service Details Section  */}
	{/*==================================================*/}
	<div className="blog-list">
		<div className="auto-container">
			<div className="row">

				<div className="col-lg-8">
					<div className="row">
						<div className="col-xl-6 col-lg-6 col-md-6">
							<div className="single-blog-box style__classic fade-up">
								<div className="blog-thumb reveal">
									<img src="/assets/images/main-home-classic/blog-img1.png" alt="thumb" />
									<div className="blo-date">16 OCT, 2026</div>
								</div>
								<div className="blog-content">
									<h2 className="blog-title"><Link href="/blog-details">How to Choose the
											Perfect Tour Package
											for Your Travel Style</Link></h2>

									<div className="meta-blogs d-flex align-items-center">
										<div className="blog-meta">
											<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
										</div>
										<div className="blog-btn">
											<Link href="/blog-details">MORE<svg width="16" height="12"
													viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path fillRule="evenodd" clipRule="evenodd"
														d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
														fill="white"></path>
												</svg></Link>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="col-xl-6 col-lg-6 col-md-6">
							<div className="single-blog-box style__classic fade-up">
								<div className="blog-thumb reveal">
									<img src="/assets/images/main-home-classic/blog-img2.png" alt="thumb" />
									<div className="blo-date">16 OCT, 2026</div>
								</div>
								<div className="blog-content">
									<h2 className="blog-title"><Link href="/blog-details">From Beaches to Mountains: Find
											Your
											Ideal Getaway</Link></h2>
									<div className="meta-blogs d-flex align-items-center">
										<div className="blog-meta">
											<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
										</div>
										<div className="blog-btn">
											<Link href="/blog-details">MORE<svg width="16" height="12"
													viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path fillRule="evenodd" clipRule="evenodd"
														d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
														fill="white"></path>
												</svg></Link>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="col-xl-6 col-lg-6 col-md-6">
							<div className="single-blog-box style__classic fade-up">
								<div className="blog-thumb reveal">
									<img src="/assets/images/main-home-classic/blog-img3.png" alt="thumb" />
									<div className="blo-date">16 OCT, 2026</div>
								</div>
								<div className="blog-content">
									<h2 className="blog-title"><Link href="/blog-details">How to Make Your Trip Stress-Free
											From
											Start to Finish</Link></h2>

									<div className="meta-blogs d-flex align-items-center">
										<div className="blog-meta">
											<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
										</div>
										<div className="blog-btn">
											<Link href="/blog-details">MORE<svg width="16" height="12"
													viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path fillRule="evenodd" clipRule="evenodd"
														d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
														fill="white"></path>
												</svg></Link>
										</div>
									</div>
								</div>
							</div>
						</div>
						<div className="col-xl-6 col-lg-6 col-md-6">
							<div className="single-blog-box style__classic fade-up">
								<div className="blog-thumb reveal">
									<img src="/assets/images/main-home-classic/blog-img3.png" alt="thumb" />
									<div className="blo-date">16 OCT, 2026</div>
								</div>
								<div className="blog-content">
									<h2 className="blog-title"><Link href="/blog-details">How to Make Your Trip Stress-Free
											From
											Start to Finish</Link></h2>

									<div className="meta-blogs d-flex align-items-center">
										<div className="blog-meta">
											<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
										</div>
										<div className="blog-btn">
											<Link href="/blog-details">MORE<svg width="16" height="12"
													viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path fillRule="evenodd" clipRule="evenodd"
														d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
														fill="white"></path>
												</svg></Link>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="col-xl-6 col-lg-6 col-md-6">
							<div className="single-blog-box style__classic fade-up">
								<div className="blog-thumb reveal">
									<img src="/assets/images/main-home-classic/blog-img1.png" alt="thumb" />
									<div className="blo-date">16 OCT, 2026</div>
								</div>
								<div className="blog-content">
									<h2 className="blog-title"><Link href="/blog-details">How to Choose the
											Perfect Tour Package
											for Your Travel Style</Link></h2>

									<div className="meta-blogs d-flex align-items-center">
										<div className="blog-meta">
											<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
										</div>
										<div className="blog-btn">
											<Link href="/blog-details">MORE<svg width="16" height="12"
													viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path fillRule="evenodd" clipRule="evenodd"
														d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
														fill="white"></path>
												</svg></Link>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="col-xl-6 col-lg-6 col-md-6">
							<div className="single-blog-box style__classic fade-up">
								<div className="blog-thumb reveal">
									<img src="/assets/images/main-home-classic/blog-img2.png" alt="thumb" />
									<div className="blo-date">16 OCT, 2026</div>
								</div>
								<div className="blog-content">
									<h2 className="blog-title"><Link href="/blog-details">From Beaches to Mountains: Find
											Your
											Ideal Getaway</Link></h2>
									<div className="meta-blogs d-flex align-items-center">
										<div className="blog-meta">
											<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
										</div>
										<div className="blog-btn">
											<Link href="/blog-details">MORE<svg width="16" height="12"
													viewBox="0 0 16 12" fill="none" xmlns="http://www.w3.org/2000/svg">
													<path fillRule="evenodd" clipRule="evenodd"
														d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
														fill="white"></path>
												</svg></Link>
										</div>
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
								<Link className="image-anime" href="/blog-details"><img
										src="/assets/images/inner-page/rcnt01.png" alt="rcnt" /></Link>
							</div>
							<div className="category-content">
								<h2>
									<Link href="/blog-details"> Discount Period every year
										Valuable Clients </Link>
								</h2>
								<h3>December 09,12,2026</h3>
							</div>
						</div>
						<div className="hotelio-category-items d-flex">
							<div className="post-thumb">
								<Link className="image-anime" href="/blog-details"><img
										src="/assets/images/inner-page/rcnt02.png" alt="rcnt" /></Link>
							</div>
							<div className="category-content">
								<h2>
									<Link href="/blog-details">
										Pre Booking Benifits for the
										Traveller on our Hotel
									</Link>
								</h2>
								<h3>December 09,12,2026</h3>
							</div>
						</div>
						<div className="hotelio-category-items upp d-flex">
							<div className="post-thumb">
								<Link className="image-anime" href="/blog-details"><img
										src="/assets/images/inner-page/rcnt03.png" alt="rcnt" /></Link>
							</div>
							<div className="category-content">
								<h2>
									<Link href="/blog-details"> How to Book a Room online Step by Step Guide </Link>
								</h2>
								<h3>December 09,12,2026</h3>
							</div>
						</div>
					</div>
					{/* box 3 */}
					<div className="hotelio-category-box two">
						<h3 className="category-title">Categories</h3>
						<ul className="hotelio-service">
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>Luxury Hotels <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>Restaurents <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>SPA Center <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>Health Club <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>Industrial <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
							<li><a href="#"><i className="fa-solid fa-angles-right"></i>Uncategories <span><i
											className="fa-solid fa-arrow-right-long"></i></span></a></li>
						</ul>
					</div>
					{/* box 4 */}
					<div className="hotelio-category-box">
						<h3 className="category-title">Tag</h3>
						<ul className="list_category">
							<li><a href="#">Luxury Hotel</a></li>
							<li><a href="#">Interior Design</a></li>
							<li><a href="#">SPA Center</a></li>
							<li><a href="#">Luxury Restaurent</a></li>
							<li><a href="#">Luxury Home</a></li>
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
