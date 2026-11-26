'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function TeamDetailsPage() {
  return (
    <>
      <Breadcrumb title="Team Details" pageName="Team Details" />



	{/*==================================================*/}
	{/* Start hotelio Team Details Section  */}
	{/*==================================================*/}
	<div className="team-details-area">
		<div className="container">
			<div className="row">
				<div className="col-lg-12">
					<div className="team-details">
						<div className="row align-items-center">
							<div className="col-lg-6">
								<div className="team-details-thumb image-anime">
									<img src="/assets/images/inner-page/team-details.jpg" alt="team-details" />
								</div>
							</div>
							<div className="col-lg-6">
								<div className="team-details-content">
									<div className="team-details-title pb-4">
										<h2 className="cursor-scale small">Company Team</h2>
										<p>FOUNDER OF COMPANY</p>
									</div>
									<div className="team-details-content-text">
										<ul>
											<li><span>Name:</span>Md Abu Taleb</li>
											<li><span>Experience:</span>30 Years</li>
											<li><span>Email:</span>example@gmail.com</li>
											<li><span>Telephone:</span>+880 987 546 898</li>
											<li><span>Fax:</span>55 56 7899 34</li>
										</ul>
									</div>
									<div className="team-details-content-icon pt-4">
										<a href="#"><i className="fab fa-facebook-f"></i></a>
										<a href="#"><i className="fa-brands fa-x-twitter"></i></a>
										<a href="#"><i className="fab fa-pinterest-p"></i></a>
										<a href="#"><i className="fab fa-linkedin-in"></i></a>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
				<div className="col-lg-12">
					<div className="team-details">
						<div className="row">
							<div className="col-lg-12">
								<div className="team-details-content">
									<div className="team-detail-title">
										<h2>Biography</h2>
										<p>
											A vast majority of the app marketers mainly
											concentrate on the post-launch app marketing
											techniques and measures while completely missing on
											the pre-launch campaign. This prevents the app to
											create buzz and hype just around the time when the
											app is launched. As and when you launch the app,
											already a considerable number of people should
											expectantly look forward to your app and this
											requires long-drawn marketing efforts leading up to
											the app launch event. To create pre-launch buzz and
											hype about the app a mobile app development company
											has an array of marketing options like social media
											campaign, search engine ads, video ads, email
											campaigns, etc. Apart from online options, you can
											also reach out to the wider audience with
											traditional marketing options like outdoor ads,
											print ads, media ads, and promotional events
										</p>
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
	{/* End hotelio Team Details Section  */}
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
