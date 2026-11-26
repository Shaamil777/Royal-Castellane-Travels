'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import InnerHero from "@/components/InnerHero";
import { innerPages } from "@/content/pages";
import EnquiryForm from '@/components/EnquiryForm';

export default function BlogPage() {
  return (
    <>
      <InnerHero {...innerPages.blog} />


	{/*==================================================*/}
	{/* Start Blog Section */}
	{/*==================================================*/}
	<div className="latest-blog-section classic blog__inner">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12">
					<div className="section-main-title text-center">
						<div className="section-title style-classic classic__title">
							<h1 className="text-effect text-white"><span>lates blog</span></h1>
							<h1 className="text-effect text-white">read latest <span className="section__style">blog</span> post
							</h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="col-xl-4 col-lg-4 col-md-6">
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
									<Link href="/blog-details">MORE<svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white"></path>
										</svg></Link>
								</div>
							</div>
						</div>
					</div>
				</div>

				<div className="col-xl-4 col-lg-4 col-md-6">
					<div className="single-blog-box style__classic fade-up">
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home-classic/blog-img2.png" alt="thumb" />
							<div className="blo-date">16 OCT, 2026</div>
						</div>
						<div className="blog-content">
							<h2 className="blog-title"><Link href="/blog-details">From Beaches to Mountains: Find Your
									Ideal Getaway</Link></h2>
							<div className="meta-blogs d-flex align-items-center">
								<div className="blog-meta">
									<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
								</div>
								<div className="blog-btn">
									<Link href="/blog-details">MORE<svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white"></path>
										</svg></Link>
								</div>
							</div>
						</div>
					</div>
				</div>

				<div className="col-xl-4 col-lg-4 col-md-6">
					<div className="single-blog-box style__classic fade-up">
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home-classic/blog-img3.png" alt="thumb" />
							<div className="blo-date">16 OCT, 2026</div>
						</div>
						<div className="blog-content">
							<h2 className="blog-title"><Link href="/blog-details">How to Make Your Trip Stress-Free From
									Start to Finish</Link></h2>

							<div className="meta-blogs d-flex align-items-center">
								<div className="blog-meta">
									<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
								</div>
								<div className="blog-btn">
									<Link href="/blog-details">MORE<svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white"></path>
										</svg></Link>
								</div>
							</div>
						</div>
					</div>
				</div>

				<div className="col-xl-4 col-lg-4 col-md-6">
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
									<Link href="/blog-details">MORE<svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white"></path>
										</svg></Link>
								</div>
							</div>
						</div>
					</div>
				</div>

				<div className="col-xl-4 col-lg-4 col-md-6">
					<div className="single-blog-box style__classic fade-up">
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home-classic/blog-img2.png" alt="thumb" />
							<div className="blo-date">16 OCT, 2026</div>
						</div>
						<div className="blog-content">
							<h2 className="blog-title"><Link href="/blog-details">From Beaches to Mountains: Find Your
									Ideal Getaway</Link></h2>
							<div className="meta-blogs d-flex align-items-center">
								<div className="blog-meta">
									<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
								</div>
								<div className="blog-btn">
									<Link href="/blog-details">MORE<svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white"></path>
										</svg></Link>
								</div>
							</div>
						</div>
					</div>
				</div>

				<div className="col-xl-4 col-lg-4 col-md-6">
					<div className="single-blog-box style__classic fade-up">
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home-classic/blog-img3.png" alt="thumb" />
							<div className="blo-date">16 OCT, 2026</div>
						</div>
						<div className="blog-content">
							<h2 className="blog-title"><Link href="/blog-details">How to Make Your Trip Stress-Free From
									Start to Finish</Link></h2>

							<div className="meta-blogs d-flex align-items-center">
								<div className="blog-meta">
									<span>BY - <Link href="/blog-details"> JOHN ALEXON</Link></span>
								</div>
								<div className="blog-btn">
									<Link href="/blog-details">MORE<svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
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
	</div>
	{/*==================================================*/}
	{/* End Blog Section */}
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
