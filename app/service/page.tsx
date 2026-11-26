'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function ServicePage() {
  return (
    <>
      <Breadcrumb title="Service" pageName="Service" />


	{/*==================================================*/}
	{/* Start Feature Section */}
	{/*==================================================*/}
	<div className="feature-section">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12">
					<div className="section-main-title pb-10">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>Choose us</span> discover the world</h1>
							<h1 className="text-effect text-white">smart <span className="section__style">travel</span> with us
							</h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="col-lg-3 col-md-6">
					<div className="feature-single-box">
						<div className="feature-icon">
							<img src="/assets/images/home2/feature-icon3.png" alt="" />
						</div>
						<div className="feature-contnet">
							<h2 className="feature-title">High professional <br />Guidance</h2>
							<p>Continually negotiate plug-and
								worldclas e-commerce</p>
						</div>
						<div className="feature-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/home2/feature-img1.png" alt="" />
							</figure>
						</div>
					</div>
				</div>
				<div className="col-lg-3 col-md-6">
					<div className="feature-single-box center">
						<div className="feature-icon">
							<img src="/assets/images/home2/feature-icon1.png" alt="" />
						</div>
						<div className="feature-contnet">
							<h2 className="feature-title">smooth and secure <br /> reservation</h2>
							<p>Continually negotiate plug-and
								worldclas e-commerce</p>
						</div>
						<div className="feature-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/home2/feature-img2.png" alt="" />
							</figure>
						</div>
					</div>
				</div>
				<div className="col-lg-3 col-md-6">
					<div className="feature-single-box">
						<div className="feature-icon">
							<img src="/assets/images/home2/feature-icon2.png" alt="" />
						</div>
						<div className="feature-contnet">
							<h2 className="feature-title">Customized Travel <br /> Plannings</h2>
							<p>Continually negotiate plug-and
								worldclas e-commerce</p>
						</div>
						<div className="feature-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/home2/feature-img3.png" alt="" />
							</figure>
						</div>
					</div>
				</div>
				<div className="col-lg-3 col-md-6"></div>
			</div>
		</div>
		<div className="feature-right">
			<figure className="reveal"><img src="/assets/images/home2/feature-right.png" alt="" /></figure>
		</div>
	</div>
	{/*==================================================*/}
	{/* End  Feature Section */}
	{/*==================================================*/}



	{/*==================================================*/}
	{/* Start Travelling Offer Section */}
	{/*==================================================*/}
	<div className="work-process-section">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12">
					<div className="section-main-title pb-10 text-center">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>process</span> how to booking</h1>
							<h1 className="text-effect text-white">tour and travel <span
									className="section__style">process</span></h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row process__upper">
				<div className="col-lg-4 col-md-6">
					<div className="process-single-box">
						<div className="process-bg-buler"></div>
						<div className="process-number">
							<span>01</span>
						</div>
						<div className="process-contnet">
							<h1>Filled Information</h1>
							<p>Continually negotiate plug travelling
								worldclas e-commerce done making
								adventure exploration</p>
						</div>
					</div>
				</div>

				<div className="col-lg-4 col-md-6">
					<div className="process-single-box bx2 center">
						<div className="process-bg-buler"></div>
						<div className="process-number">
							<span>02</span>
						</div>
						<div className="process-contnet">
							<h1>Make Payment</h1>
							<p>Continually negotiate plug travelling
								worldclas e-commerce done making
								adventure exploration</p>
						</div>
					</div>
				</div>

				<div className="col-lg-4 col-md-6">
					<div className="process-single-box right">
						<div className="process-bg-buler"></div>
						<div className="process-number">
							<span>03</span>
						</div>
						<div className="process-contnet">
							<h1>Get Confirm & Finish</h1>
							<p>Continually negotiate plug travelling
								worldclas e-commerce done making
								adventure exploration</p>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="process-all-sp">
			<div className="shape1 bounce-animate2"><img src="/assets/images/home2/process-sp.png" alt="" /></div>
			<div className="shape2 dance"><img src="/assets/images/home2/process-sp2.png" alt="" /></div>
			<div className="shape3 bounce-animate"><img src="/assets/images/home2/plane.png" alt="" /></div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End Travelling Offer Section  */}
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
