'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function LoginPage() {
  return (
    <>
      <Breadcrumb title="Login" pageName="Login" />


	{/*==================================================*/}
	{/* Start Team Section */}
	{/*==================================================*/}
	<div className="login-page">
		<div className="container">
			<div className="row">
				<div className="col-lg-6">
					{/* Image Section */}
					<div className="image-box">
						<img src="/assets/images/inner-page/login-page.jpg" alt="Travel Image" />
					</div>


				</div>
				<div className="col-lg-6">

					<div className="login-card">

						<div className="demo-box">
							We Have a Demo Account Setup. Username:
							<b>demo@gotur.com</b> and Password: <b>demo</b>
						</div>

						<h2 id="title">Welcome</h2>
						<p className="subtitle" id="subtitle">Sign In Your Account</p>

						<div className="tabs">
							<button id="loginTab" className="active">Log In</button>
							<button id="registerTab">Register</button>
						</div>

						{/* LOGIN FORM */}
						<form id="loginForm">
							<div className="input-box">
								<input type="email" id="loginEmail" placeholder="Your Email" />
							</div>

							<div className="input-box">
								<input type="password" id="loginPassword" placeholder="Password" />
							</div>

							<button className="login-btn">LOGIN</button>
						</form>

						{/* REGISTER FORM */}
						<form id="registerForm" className="hidden">
							<div className="input-box">
								<input type="text" placeholder="Full Name" />
							</div>

							<div className="input-box">
								<input type="email" placeholder="Email Address" />
							</div>

							<div className="input-box">
								<input type="password" placeholder="Password" />
							</div>

							<button className="login-btn">REGISTER</button>
						</form>

					</div>

				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End Team Section */}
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
