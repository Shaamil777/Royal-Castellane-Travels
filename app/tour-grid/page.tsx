'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import EnquiryForm from '@/components/EnquiryForm';

export default function TourGridPage() {
  return (
    <>
      {/*==================================================*/}
	{/* Start hotelio breadcumb Section  */}
	{/*==================================================*/}
	<div className="breadcumb-section style__two d-flex align-items-center"
		style={{"backgroundImage":"url(/assets/images/inner-page/inr-banner.jpg)"}}>
		<div className="container">
			<div className="row">
				<div className="col-lg-12">
					<div className="breadcumb-content text-center">
						<h1>Tour Grid</h1>
						<ul className="breadcumb-item">
							<li><Link href="/"><i className="fa-solid fa-house"></i> Home </Link></li>
							<li><i className="fa-solid fa-arrow-right-long"></i>Tour Grid</li>
						</ul>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="col-lg-12">
					{/* travel bokking */}
					<div className="travel-boking style-two">
						<EnquiryForm id="dreamit-form">
							<div className="add-bg active">
								<div className="booking-box ">
									<div className="bokking-main-card">
										<h2 className="bokking-title"><svg width="15" height="21" viewBox="0 0 15 21"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path fillRule="evenodd" clipRule="evenodd"
													d="M7.3125 0C3.27925 0 0 3.3085 0 7.38942C0 8.77175 0.608833 10.4867 1.495 12.1973C3.44608 15.964 6.69608 19.7578 6.69608 19.7578C6.77236 19.8467 6.86693 19.918 6.97333 19.9668C7.07972 20.0157 7.19542 20.041 7.3125 20.041C7.42958 20.041 7.54528 20.0157 7.65167 19.9668C7.75807 19.918 7.85264 19.8467 7.92892 19.7578C7.92892 19.7578 11.1789 15.964 13.13 12.1973C14.0162 10.4867 14.625 8.77175 14.625 7.38942C14.625 3.3085 11.3458 0 7.3125 0ZM7.3125 4.33333C6.53628 4.35427 5.79889 4.67733 5.25728 5.23375C4.71566 5.79017 4.4126 6.536 4.4126 7.3125C4.4126 8.089 4.71566 8.83484 5.25728 9.39125C5.79889 9.94767 6.53628 10.2707 7.3125 10.2917C8.08872 10.2707 8.82611 9.94767 9.36772 9.39125C9.90934 8.83484 10.2124 8.089 10.2124 7.3125C10.2124 6.536 9.90934 5.79017 9.36772 5.23375C8.82611 4.67733 8.08872 4.35427 7.3125 4.33333Z"
													fill="#0CB2DB"></path>
											</svg>
											LOCATIONS</h2>
										<div className="booking-input-box">
											<select name="children" id="children">
												<option value="0">Where to Next?</option>
												<option value="1">Paris</option>
												<option value="2">Tokyo</option>
												<option value="3">New York</option>
												<option value="4">London</option>
												<option value="5">Bangkok</option>
											</select>
										</div>
									</div>
									<div className="bokking-main-card">
										<h2 className="bokking-title"><svg width="22" height="24" viewBox="0 0 22 24"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path
													d="M9.18517 0C7.79448 0 6.46076 0.552447 5.47739 1.53581C4.49403 2.51917 3.94158 3.8529 3.94158 5.24358C3.94158 6.63427 4.49403 7.96799 5.47739 8.95136C6.46076 9.93472 7.79448 10.4872 9.18517 10.4872C10.5759 10.4872 11.9096 9.93472 12.8929 8.95136C13.8763 7.96799 14.4287 6.63427 14.4287 5.24358C14.4287 3.8529 13.8763 2.51917 12.8929 1.53581C11.9096 0.552447 10.5759 0 9.18517 0ZM9.70667 13.048C10.0018 12.6198 9.71833 11.9665 9.19917 11.9665H7.80267C5.73327 11.9665 3.74863 12.7886 2.28535 14.2518C0.822064 15.7151 0 17.6998 0 19.7692C0 20.6139 0.335561 21.424 0.932865 22.0213C1.53017 22.6186 2.34029 22.9542 3.185 22.9542H9.275C9.80233 22.9542 10.0847 22.2845 9.779 21.8563C8.85065 20.5559 8.3529 18.9974 8.35567 17.3997C8.35567 15.785 8.855 14.2847 9.70667 13.048Z"
													fill="#0CB2DB"></path>
												<path fillRule="evenodd" clipRule="evenodd"
													d="M21.9705 17.4009C21.9705 18.9743 21.3454 20.4832 20.2329 21.5958C19.1203 22.7084 17.6114 23.3334 16.038 23.3334C14.4646 23.3334 12.9556 22.7084 11.8431 21.5958C10.7305 20.4832 10.1055 18.9743 10.1055 17.4009C10.1055 15.8275 10.7305 14.3185 11.8431 13.206C12.9556 12.0934 14.4646 11.4684 16.038 11.4684C17.6114 11.4684 19.1203 12.0934 20.2329 13.206C21.3454 14.3185 21.9705 15.8275 21.9705 17.4009ZM19.4341 15.1457C19.5207 15.2214 19.5915 15.3135 19.6424 15.4166C19.6934 15.5197 19.7235 15.6318 19.7311 15.7465C19.7387 15.8613 19.7235 15.9764 19.6866 16.0853C19.6497 16.1942 19.5916 16.2948 19.5158 16.3812L16.5175 19.8031C16.3854 19.9536 16.2237 20.0753 16.0425 20.1607C15.8613 20.246 15.6645 20.2931 15.4643 20.299C15.2641 20.3049 15.0648 20.2695 14.8789 20.195C14.693 20.1205 14.5244 20.0086 14.3836 19.866L12.7001 18.1627C12.6193 18.0809 12.5554 17.984 12.512 17.8775C12.4687 17.7709 12.4467 17.6569 12.4474 17.5419C12.4481 17.4269 12.4715 17.3132 12.5162 17.2072C12.5608 17.1013 12.6259 17.0051 12.7077 16.9243C12.7895 16.8435 12.8865 16.7796 12.993 16.7362C13.0995 16.6929 13.2135 16.6709 13.3285 16.6716C13.4435 16.6723 13.5572 16.6957 13.6632 16.7403C13.7692 16.785 13.8653 16.8501 13.9461 16.9319L14.9681 17.9679C15.0245 18.0249 15.092 18.0698 15.1664 18.0996C15.2408 18.1294 15.3206 18.1435 15.4007 18.1411C15.4809 18.1387 15.5596 18.1198 15.6321 18.0856C15.7047 18.0513 15.7693 18.0025 15.8221 17.9422L18.1986 15.2286C18.2744 15.142 18.3664 15.0712 18.4695 15.0203C18.5726 14.9693 18.6847 14.9392 18.7995 14.9316C18.9142 14.924 19.0293 14.9391 19.1382 14.9761C19.2471 15.013 19.3477 15.0699 19.4341 15.1457Z"
													fill="#0CB2DB"></path>
											</svg>
											activities</h2>
										<div className="booking-input-box">
											<select name="place" id="place">
												<option value="saab">Select Activities</option>
												<option value="saab">Sightseeing</option>
												<option value="opel">Hiking</option>
												<option value="audi">Beach</option>
												<option value="audi">Museum Tours</option>
												<option value="audi">Shopping</option>
												<option value="audi">Adventure Sports</option>
											</select>
										</div>
									</div>

									<div className="bokking-main-card">
										<h2 className="bokking-title">
											<svg width="20" height="18" viewBox="0 0 20 18" fill="none"
												xmlns="http://www.w3.org/2000/svg">
												<path
													d="M0.585067 14.0631H15.8983C16.0356 14.0631 16.1683 14.0151 16.2736 13.9275C16.4207 13.8043 19.7758 10.9181 19.9804 4.68771H3.53434C3.33054 10.3432 0.240637 13.0014 0.208527 13.028C0.020276 13.187 -0.0489849 13.4469 0.0357064 13.678C0.119812 13.9086 0.339001 14.0631 0.585067 14.0631ZM19.414 1.17193H16.4842V0.585964C16.4842 0.257824 16.2264 0 15.8982 0C15.5701 0 15.3123 0.257824 15.3123 0.585964V1.17193H12.3434V0.585964C12.3434 0.257824 12.0855 0 11.7574 0C11.4293 0 11.1714 0.257824 11.1714 0.585964V1.17193H8.24162V0.585964C8.24162 0.257824 7.9838 0 7.65566 0C7.32752 0 7.06969 0.257824 7.06969 0.585964V1.17193H4.13988C3.81174 1.17193 3.55391 1.42975 3.55391 1.75789V3.51578H20V1.75789C20 1.42975 19.7421 1.17193 19.414 1.17193Z"
													fill="#0CB2DB"></path>
												<path
													d="M17.0259 14.8259C16.7077 15.0908 16.3083 15.235 15.898 15.235H3.55371V16.9929C3.55371 17.3168 3.81579 17.5789 4.13967 17.5789H19.4138C19.7377 17.5789 19.9998 17.3168 19.9998 16.9929V10.4244C18.87 13.1961 17.2935 14.6019 17.0259 14.8259Z"
													fill="#0CB2DB"></path>
											</svg>
											date
										</h2>
										<div className="booking-input-box">
											<input type="date" id="arrive1" name="arrive" />
											<label htmlFor="arrive1">Arrival Date</label>
										</div>
									</div>

									<div className="bokking-main-card">
										<h2 className="bokking-title"><svg width="22" height="22" viewBox="0 0 22 22"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path
													d="M11 0C4.93636 0 0 4.93636 0 11C0 17.0636 4.93636 22 11 22C17.0636 22 22 17.0636 22 11C22 4.93636 17.0636 0 11 0ZM11 19.7227C6.19091 19.7227 2.27727 15.8091 2.27727 11C2.27727 6.19091 6.19091 2.27727 11 2.27727C15.8091 2.27727 19.7227 6.19091 19.7227 11C19.7227 15.8091 15.8091 19.7227 11 19.7227Z"
													fill="white"></path>
												<path
													d="M12.8777 10.3818C12.3459 10.0863 11.7822 9.86816 11.2231 9.63634C10.9004 9.50452 10.5913 9.34543 10.3186 9.12725C9.78223 8.69543 9.88223 7.99998 10.514 7.7227C10.6913 7.64543 10.8777 7.61816 11.0686 7.60907C11.8004 7.56816 12.4913 7.70452 13.155 8.0227C13.4822 8.1818 13.5913 8.1318 13.705 7.79089C13.8231 7.42725 13.9231 7.05907 14.0277 6.69543C14.1004 6.44998 14.0095 6.28634 13.7777 6.18634C13.355 5.99998 12.9186 5.86361 12.4595 5.79543C11.864 5.69998 11.864 5.69998 11.8595 5.09998C11.855 4.24998 11.855 4.24998 11.0095 4.25452C10.8868 4.25452 10.764 4.24998 10.6413 4.25452C10.2459 4.26816 10.1777 4.33634 10.1686 4.7318C10.164 4.90907 10.1686 5.09089 10.1686 5.26816C10.164 5.79998 10.164 5.79089 9.65496 5.9727C8.42768 6.41816 7.66859 7.25452 7.58678 8.59543C7.51405 9.7818 8.13223 10.5818 9.10496 11.1636C9.70496 11.5227 10.3686 11.7363 11.005 12.0182C11.255 12.1272 11.4913 12.2545 11.6959 12.4272C12.3095 12.9318 12.1959 13.7727 11.4686 14.0909C11.0777 14.2591 10.6686 14.3045 10.2504 14.25C9.60041 14.1682 8.97768 14 8.39587 13.6954C8.05496 13.5182 7.95496 13.5636 7.83678 13.9363C7.73678 14.2591 7.64587 14.5818 7.5595 14.9045C7.44132 15.3409 7.48223 15.4454 7.90041 15.6454C8.42768 15.9 8.99587 16.0318 9.57314 16.1273C10.0231 16.2 10.0413 16.2182 10.0459 16.6863C10.0459 16.9 10.0504 17.1136 10.0504 17.3227C10.055 17.5909 10.1822 17.7454 10.4595 17.75C10.7731 17.7545 11.0868 17.7545 11.4004 17.75C11.655 17.7454 11.7868 17.6045 11.7913 17.3454C11.7913 17.0545 11.805 16.7636 11.7959 16.4727C11.7822 16.1773 11.9095 16.0273 12.1959 15.95C12.8504 15.7727 13.4095 15.4182 13.8413 14.8954C15.0231 13.4409 14.5686 11.3182 12.8777 10.3818Z"
													fill="white"></path>
											</svg>
											budget</h2>
										<div className="booking-input-box">
											<select name="children" id="childrens">
												<option value="0">Where to Next?</option>
												<option value="1">Paris</option>
												<option value="2">Tokyo</option>
												<option value="3">New York</option>
												<option value="4">London</option>
												<option value="5">Bangkok</option>
											</select>
										</div>
									</div>

									<div className="booking-button">
										<button type="submit"><i className="fa-solid fa-magnifying-glass"></i> search
											now</button>
									</div>
								</div>
							</div>
						</EnquiryForm>
						<div id="status"></div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/*==================================================*/}
	{/* End hotelio Breatcome Section  */}
	{/*==================================================*/}


	{/*==================================================*/}
	{/* Start hotelio Service Details Section  */}
	{/*==================================================*/}
	<div className="tour__section style__two">
		<div className="container">
			<div className="row">
				<div className="col-lg-4 col-md-6">
					<div className="populer-single-box style-classic">
						<div className="populer-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img1.png"
									alt="about-thumb" />
							</figure>
							<div className="populer-price">
								<h2>$680.00 <span>/ Per Person</span></h2>
							</div>
						</div>
						<div className="populer-contnet">
							<h3 className="popular-title">Hampstead Heath</h3>
							<div className="populer-list">
								<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_21)">
											<path
												d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
												fill="#0CB2DB" />
											<path
												d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_22">
												<rect width="20" height="20" fill="white" />
											</clipPath>
										</defs>
									</svg>
									Hampstead, London NW5 1QR</span>
							</div>
							<div className="populer-days">
								<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_37)">
											<path
												d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
												fill="#0CB2DB" />
											<path
												d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_37">
												<rect width="18" height="18" fill="white" />
											</clipPath>
										</defs>
									</svg>
									05 Days</span>
							</div>
							<div className="popular-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><span>(5.0)</span></li>
								</ul>
							</div>
							<div className="populer-btn-and-days">
								<div className="populer-btn defult-btn wow fadeInUp">
									<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="#0CB2DB" />
										</svg></a>
								</div>
							</div>
						</div>
						<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png" alt="" /></div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="populer-single-box style-classic">
						<div className="populer-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img2.png"
									alt="about-thumb" />
							</figure>
							<div className="populer-price">
								<h2>$680.00 <span>/ Per Person</span></h2>
							</div>
						</div>
						<div className="populer-contnet">
							<h3 className="popular-title">Siwa Oasis</h3>
							<div className="populer-list">
								<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_21)">
											<path
												d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
												fill="#0CB2DB" />
											<path
												d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_23">
												<rect width="20" height="20" fill="white" />
											</clipPath>
										</defs>
									</svg>
									Hampstead, London NW5 1QR</span>
							</div>
							<div className="populer-days">
								<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_37)">
											<path
												d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
												fill="#0CB2DB" />
											<path
												d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_38">
												<rect width="18" height="18" fill="white" />
											</clipPath>
										</defs>
									</svg>
									05 Days</span>
							</div>
							<div className="popular-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><span>(5.0)</span></li>
								</ul>
							</div>
							<div className="populer-btn-and-days">
								<div className="populer-btn defult-btn wow fadeInUp">
									<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="#0CB2DB" />
										</svg></a>
								</div>
							</div>
						</div>
						<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png" alt="" /></div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="populer-single-box style-classic">
						<div className="populer-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img3.png"
									alt="about-thumb" />
							</figure>
							<div className="populer-price">
								<h2>$680.00 <span>/ Per Person</span></h2>
							</div>
						</div>
						<div className="populer-contnet">
							<h3 className="popular-title">Araku Valley</h3>
							<div className="populer-list">
								<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_21)">
											<path
												d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
												fill="#0CB2DB" />
											<path
												d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_26">
												<rect width="20" height="20" fill="white" />
											</clipPath>
										</defs>
									</svg>
									Hampstead, London NW5 1QR</span>
							</div>
							<div className="populer-days">
								<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_37)">
											<path
												d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
												fill="#0CB2DB" />
											<path
												d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_41">
												<rect width="18" height="18" fill="white" />
											</clipPath>
										</defs>
									</svg>
									05 Days</span>
							</div>
							<div className="popular-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><span>(5.0)</span></li>
								</ul>
							</div>
							<div className="populer-btn-and-days">
								<div className="populer-btn defult-btn wow fadeInUp">
									<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="#0CB2DB" />
										</svg></a>
								</div>
							</div>
						</div>
						<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png" alt="" /></div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="populer-single-box style-classic">
						<div className="populer-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/home2/populer1.png"
									alt="about-thumb" />
							</figure>
							<div className="populer-price">
								<h2>$680.00 <span>/ Per Person</span></h2>
							</div>
						</div>
						<div className="populer-contnet">
							<h3 className="popular-title">Mount Kilimanjaro</h3>
							<div className="populer-list">
								<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_21)">
											<path
												d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
												fill="#0CB2DB" />
											<path
												d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_24">
												<rect width="20" height="20" fill="white" />
											</clipPath>
										</defs>
									</svg>
									Hampstead, London NW5 1QR</span>
							</div>
							<div className="populer-days">
								<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_37)">
											<path
												d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
												fill="#0CB2DB" />
											<path
												d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_39">
												<rect width="18" height="18" fill="white" />
											</clipPath>
										</defs>
									</svg>
									05 Days</span>
							</div>
							<div className="popular-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><span>(5.0)</span></li>
								</ul>
							</div>
							<div className="populer-btn-and-days">
								<div className="populer-btn defult-btn wow fadeInUp">
									<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="#0CB2DB" />
										</svg></a>
								</div>
							</div>
						</div>
						<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png" alt="" /></div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="populer-single-box style-classic">
						<div className="populer-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img1.png"
									alt="about-thumb" />
							</figure>
							<div className="populer-price">
								<h2>$680.00 <span>/ Per Person</span></h2>
							</div>
						</div>
						<div className="populer-contnet">
							<h3 className="popular-title">Hampstead Heath</h3>
							<div className="populer-list">
								<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_21)">
											<path
												d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
												fill="#0CB2DB" />
											<path
												d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_27">
												<rect width="20" height="20" fill="white" />
											</clipPath>
										</defs>
									</svg>
									Hampstead, London NW5 1QR</span>
							</div>
							<div className="populer-days">
								<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_37)">
											<path
												d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
												fill="#0CB2DB" />
											<path
												d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_42">
												<rect width="18" height="18" fill="white" />
											</clipPath>
										</defs>
									</svg>
									05 Days</span>
							</div>
							<div className="popular-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><span>(5.0)</span></li>
								</ul>
							</div>
							<div className="populer-btn-and-days">
								<div className="populer-btn defult-btn wow fadeInUp">
									<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="#0CB2DB" />
										</svg></a>
								</div>
							</div>
						</div>
						<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png" alt="" /></div>
					</div>
				</div>
				<div className="col-lg-4 col-md-6">
					<div className="populer-single-box style-classic">
						<div className="populer-thumb">
							<figure className="reveal image-anime"><img src="/assets/images/home2/populer2.png"
									alt="about-thumb" />
							</figure>
							<div className="populer-price">
								<h2>$680.00 <span>/ Per Person</span></h2>
							</div>
						</div>
						<div className="populer-contnet">
							<h3 className="popular-title">Everest Base Camp</h3>
							<div className="populer-list">
								<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_21)">
											<path
												d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
												fill="#0CB2DB" />
											<path
												d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_25">
												<rect width="20" height="20" fill="white" />
											</clipPath>
										</defs>
									</svg>
									Hampstead, London NW5 1QR</span>
							</div>
							<div className="populer-days">
								<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<g clipPath="url(#clip0_30_37)">
											<path
												d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
												fill="#0CB2DB" />
											<path
												d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
												fill="#0CB2DB" />
										</g>
										<defs>
											<clipPath id="clip0_30_40">
												<rect width="18" height="18" fill="white" />
											</clipPath>
										</defs>
									</svg>
									05 Days</span>
							</div>
							<div className="popular-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><span>(5.0)</span></li>
								</ul>
							</div>
							<div className="populer-btn-and-days">
								<div className="populer-btn defult-btn wow fadeInUp">
									<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="#0CB2DB" />
										</svg></a>
								</div>
							</div>
						</div>
						<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png" alt="" /></div>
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
