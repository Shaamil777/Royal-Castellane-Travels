'use client';

import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumb";

export default function ContactPage() {
  return (
    <>
      <Breadcrumb title="Contact Us" pageName="Contact Us" />


	{/*==================================================*/}
	{/* Start hotelio Appoinment Section  */}
	{/*==================================================*/}
	<div className="travel-appoinment">
		<div className="container">
			<div className="row contact-info_item">
				<div className="col-lg-4 col-md-6">
					<div className="contact-service-box">
						<div className="contact-service-content">
							<div className="contact-icon">
								<i className="fas fa-map-marker-alt"></i>
							</div>
							<div className="contact-address">
								<h2>Office Address</h2>
								<span>200 Navana ST, West end Right <br /> Sandigo, USA</span>
							</div>
						</div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="contact-service-box">
						<div className="contact-service-content">
							<div className="contact-icon">
								<i className="fas fa-phone-alt"></i>
							</div>
							<div className="contact-address">
								<h2>Make A Call</h2>
								<span>+880 172 6546 020 <br /> +880 172 6546 020</span>
							</div>
						</div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="contact-service-box last">
						<div className="contact-service-content">
							<div className="contact-icon">
								<i className="fa-regular fa-envelope"></i>
							</div>
							<div className="contact-address">
								<h2>24/7 Supports </h2>
								<span>example@gmail.com <br /> info@gmail.com</span>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End travel Appoinment Section  */}
	{/*==================================================*/}




	{/*==================================================*/}
	{/* start travel contact Section  */}
	{/*==================================================*/}
	<div className="contact-section__inner">
		<div className="container">
			<div className="row align-items-center">
				<div className="col-lg-6">
					<div className="google-map">
						<iframe
							src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d115056.06557977067!2d89.59166830628283!3d25.687796457847632!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39e2cae8ae57558b%3A0x5e58a2b1e4371c46!2sUlipur%20Upazila!5e0!3m2!1sen!2sbd!4v1717220046353!5m2!1sen!2sbd"
							height="630" width="600" allowFullScreen loading="lazy"
							referrerPolicy="no-referrer-when-downgrade"></iframe>
					</div>
				</div>
				<div className="col-lg-6">
					<div className="contact-form-box">
						{/* section title */}
						<h2 className="form__title">contact with us</h2>
						<form action="https://formspree.io/f/myyleorq" method="POST">
							<div className="row">
								<div className="col-lg-6 col-md-6">
									<div className="form-box">
										<input type="text" name="Name" placeholder="Your Name" required />
									</div>
								</div>
								<div className="col-lg-6 col-md-6">
									<div className="form-box">
										<input type="text" name="phone" placeholder="Phone No." />
									</div>
								</div>
								<div className="col-lg-12">
									<div className="form-box">
										<input type="email" name="email" placeholder="Enter E-Mail" />
									</div>
								</div>
								<div className="col-lg-12 col-md-12">
									<div className="form-box message">
										<textarea name="message" id="message" cols={30} rows={10}
											placeholder="Write Message..."></textarea>
									</div>
								</div>
								<div className="contact-form">
									<button type="submit">Send Message <svg width="16" height="12" viewBox="0 0 16 12"
											fill="none" xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white"></path>
										</svg></button>
								</div>
							</div>
						</form>
						<div id="status"></div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End travel contact Section  */}
	{/*==================================================*/}

	{/*==================================================*/}
	{/* Start Testimonial Section */}
	{/*==================================================*/}
	<div className="travelling-offer-section style__two">
		<div className="auto-container">
			<div className="row align-items-center">
				<div className="col-lg-4 col-md-6">
					<div className="travelling-title">
						<h2>book your next escape <br /> with travelik</h2>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="news-img">
						<img src="/assets/images/home2/news-img.png" alt="" />
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="subscribe-signle-box right-warpper style__two">
						<div className="sign-up">
							<form action="https://formspree.io/f/myyleorq" method="POST">
								<div className="sign-up-form">
									<div className="form-input-bx">
										<input type="email" name="email" placeholder="Enter Your E-Mail" required />
										<span><i className="fa-regular fa-envelope"></i></span>
										<button type="submit">SUBSCRIBE</button>
									</div>
								</div>
							</form>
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
