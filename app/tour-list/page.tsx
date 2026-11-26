'use client';

import Link from "next/link";
import { agency, agencyAssets } from "@/content/agency";
import Breadcrumb from "@/components/Breadcrumb";
import EnquiryForm from '@/components/EnquiryForm';

export default function TourListPage() {
  return (
    <>
      <Breadcrumb title="Tour List" pageName="Tour List" />


	{/*==================================================*/}
	{/* Start hotelio Service Details Section  */}
	{/*==================================================*/}
	<div className="tour__section">
		<div className="container">
			<div className="row">
				<div className="col-lg-4">
					<div className="tour-main-sideber">
						<div className="tour-sidebar-items">
							<div className="widget-title">
								<h2>Filter by Price</h2>
							</div>
							<div className="price-filter">
								<div className="range-slider">
									<div className="track"></div>
									<div className="range"></div>

									<input type="range" id="minRange" min="0" max="600" defaultValue="187" />
									<input type="range" id="maxRange" min="0" max="600" defaultValue="529" />
								</div>

								<div className="price-text">
									Price $<span id="minPrice">187</span> - $<span id="maxPrice">529</span>
								</div>
							</div>
						</div>
						<div className="tour-sidebar-items">
							<div className="widget-title">
								<h2>By Activities</h2>
							</div>
							<ul className="radio-filter">
								<li>
									<input className="form-check-input" type="radio" defaultChecked name="ByActivities"
										id="activity1" />
									<label htmlFor="activity1">Sea Beach <span>18</span></label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity2" />
									<label htmlFor="activity2">Car Parking <span>29</span></label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity3" />
									<label htmlFor="activity3">Laundry Service <span>23</span></label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity4" />
									<label htmlFor="activity4">Outdoor Seating <span>25</span></label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity5" />
									<label htmlFor="activity5">Reservations <span>26</span></label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity6" />
									<label htmlFor="activity6">Hiking <span>28</span></label>
								</li>
							</ul>
						</div>
						<div className="tour-sidebar-items">
							<div className="widget-title">
								<h2>Tour Types</h2>
							</div>
							<ul className="radio-filter">
								<li>
									<input className="form-check-input" type="radio" defaultChecked name="ByActivities"
										id="activity7" />
									<label htmlFor="activity7">Daily Tours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity8" />
									<label htmlFor="activity8">Group Tours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity9" />
									<label htmlFor="activity9">Family Tours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity10" />
									<label htmlFor="activity10">Package Tours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity11" />
									<label htmlFor="activity11">Holiday Tours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByActivities" id="activity12" />
									<label htmlFor="activity12">Private Tours</label>
								</li>
							</ul>
						</div>
						<div className="tour-sidebar-items">
							<div className="widget-title">
								<h2>By Languages</h2>
							</div>
							<ul className="radio-filter">
								<li>
									<input className="form-check-input" type="radio" defaultChecked name="ByLanguages"
										id="language13" />
									<label htmlFor="language13">American</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByLanguages" id="language14" />
									<label htmlFor="language14">English</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByLanguages" id="language15" />
									<label htmlFor="language15">German</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByLanguages" id="language16" />
									<label htmlFor="language16">Japanese</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByLanguages" id="language17" />
									<label htmlFor="language17">Vietnamese</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByLanguages" id="language18" />
									<label htmlFor="language18">French</label>
								</li>
							</ul>
						</div>
						<div className="tour-sidebar-items">
							<div className="widget-title">
								<h2>Duration</h2>
							</div>
							<ul className="radio-filter">
								<li>
									<input className="form-check-input" type="radio" defaultChecked name="Duration"
										id="duration19" />
									<label htmlFor="duration19">0 - 2 hours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="Duration" id="duration20" />
									<label htmlFor="duration20">2 - 4 hours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="Duration" id="duration21" />
									<label htmlFor="duration21">4 - 8 hours</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="Duration" id="duration22" />
									<label htmlFor="duration22">Fulda (+8 hours)</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="Duration" id="duration23" />
									<label htmlFor="duration23">Multi days</label>
								</li>
							</ul>
						</div>
						<div className="tour-sidebar-items border-none">
							<div className="widget-title">
								<h2>By Reviews</h2>
							</div>
							<ul className="radio-filter">
								<li>
									<input className="form-check-input" type="radio" defaultChecked name="ByReviews"
										id="review24" />
									<label htmlFor="review24">
										<span className="ratting">
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
										</span>
									</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByReviews" id="review25" />
									<label htmlFor="review25">
										<span className="ratting">
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star-half-alt white"></i>
										</span>
									</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByReviews" id="review26" />
									<label htmlFor="review26">
										<span className="ratting">
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star white"></i>
											<i className="fas fa-star-half-alt white"></i>
										</span>
									</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByReviews" id="review27" />
									<label htmlFor="review27">
										<span className="ratting">
											<i className="fas fa-star"></i>
											<i className="fas fa-star"></i>
											<i className="fas fa-star white"></i>
											<i className="fas fa-star white"></i>
											<i className="fas fa-star-half-alt white"></i>
										</span>
									</label>
								</li>
								<li>
									<input className="form-check-input" type="radio" name="ByReviews" id="review28" />
									<label htmlFor="review28">
										<span className="ratting">
											<i className="fas fa-star"></i>
											<i className="fas fa-star white"></i>
											<i className="fas fa-star white"></i>
											<i className="fas fa-star white"></i>
											<i className="fas fa-star-half-alt white"></i>
										</span>
									</label>
								</li>
							</ul>
						</div>
					</div>

					<div className="tour-sidebar-bg-image-items">
						<img src="/assets/images/home2/testi-thumb.png" alt="img" />
						<div className="tour-bg-content">
							<span>xplore The World</span>
							<h3>
								<Link href="/tour-details">Best Tourist Place</Link>
							</h3>
							<Link href="/tour-details" className="theme-btn">Explore Tours</Link>
						</div>
					</div>
				</div>
				<div className="col-lg-8">
					<div className="tour-list-wrap">
						<div className="list-wrap">
							<ul className="nav" role="tablist">
								<li className="nav-item" role="presentation">
								<a
									href="#grid"
									className="nav-link"
									data-bs-toggle="tab"
									role="tab"
									aria-selected="false"
									aria-controls="grid"
									id="grid-tab"
									>
									<i className="fa-solid fa-table-cells-large"></i>
								</a>
								</li>

								<li className="nav-item">
								<a
									href="#list"
									className="nav-link active"
									data-bs-toggle="tab"
									role="tab"
									aria-selected="true"
									aria-controls="list"
									id="list-tab"
									>
									<i className="fas fa-bars"></i>
								</a>
								</li>
							</ul>

							<p>34 Tours found</p>
						</div>
	
						<div className="sort-wrap">
							<span className="sort-label">Sort By</span>

							<select className="sort-select">
								<option>Giza, Egypt</option>
								<option>Cairo, Egypt</option>
								<option>Alexandria, Egypt</option>
							</select>
						</div>
					</div>

					<div className="tab-content">
						<div className="tab-pane fade show active" id="list" role="tabpanel" aria-labelledby="list-tab">
							<div className="row">
								<div className="col-lg-6 col-md-6">
									<div className="populer-single-box style-classic">
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img1.png" alt="about-thumb" />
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
															<clipPath id="clip0_30_43">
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
													<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12"
															fill="none" xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
										<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png"
												alt="" /></div>
									</div>
								</div>
								<div className="col-lg-6 col-md-6">
									<div className="populer-single-box style-classic">
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img2.png" alt="about-thumb" />
											</figure>
											<div className="populer-price">
												<h2>$880.00 <span>/ Per Person</span></h2>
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
															<clipPath id="clip0_30_28">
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
															<clipPath id="clip0_30_44">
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
													<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12"
															fill="none" xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
										<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png"
												alt="" /></div>
									</div>
								</div>
								<div className="col-lg-6 col-md-6">
									<div className="populer-single-box style-classic">
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img1.png" alt="about-thumb" />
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
															<clipPath id="clip0_30_29">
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
															<clipPath id="clip0_30_45">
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
													<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12"
															fill="none" xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
										<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png"
												alt="" /></div>
									</div>
								</div>
								<div className="col-lg-6 col-md-6">
									<div className="populer-single-box style-classic">
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img3.png" alt="about-thumb" />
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
															<clipPath id="clip0_30_30">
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
															<clipPath id="clip0_30_46">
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
													<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12"
															fill="none" xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
										<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png"
												alt="" /></div>
									</div>
								</div>

								<div className="col-lg-6 col-md-6">
									<div className="populer-single-box style-classic">
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img4.png" alt="about-thumb" />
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
															<clipPath id="clip0_30_31">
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
															<clipPath id="clip0_30_47">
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
													<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12"
															fill="none" xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
										<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png"
												alt="" /></div>
									</div>
								</div>

								<div className="col-lg-6 col-md-6">
									<div className="populer-single-box style-classic">
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img2.png" alt="about-thumb" />
											</figure>
											<div className="populer-price">
												<h2>$640.00 <span>/ Per Person</span></h2>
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
															<clipPath id="clip0_30_32">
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
															<clipPath id="clip0_30_9">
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
													<a href="#">BOOK NOW<svg width="16" height="12" viewBox="0 0 16 12"
															fill="none" xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
										<div className="about-sp"><img src="/assets/images/main-home-classic/popular-sp.png"
												alt="" /></div>
									</div>
								</div>
							</div>
						</div>
						<div className="tab-pane fade" id="grid" role="tabpanel" aria-labelledby="grid-tab">
							<div className="row">
								<div className="col-lg-6">
									<div className="populer-single-box">
										<div className="populer-country text-center">london</div>
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img1.png" alt="about-thumb" />
											</figure>
										</div>
										<div className="populer-contnet">
											<h3 className="popular-title">Hawaiian Islands</h3>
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
															<clipPath id="clip0_30_21">
																<rect width="20" height="20" fill="white" />
															</clipPath>
														</defs>
													</svg>
													Maui, Hawaii, USA</span>
											</div>
											<div className="populer-price">
												<h2>$680.00 <span>/ Per Person</span></h2>
											</div>
											<div className="populer-btn-and-days">
												<div className="populer-days">
													<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<g clipPath="url(#clip0_30_36)">
																<path
																	d="M9 0.75C7.36831 0.75 5.77326 1.23385 4.41655 2.14038C3.05984 3.0469 2.00242 4.33537 1.378 5.84286C0.753575 7.35035 0.590197 9.00915 0.908525 10.6095C1.22685 12.2098 2.01259 13.6799 3.16637 14.8336C4.32016 15.9874 5.79017 16.7732 7.39051 17.0915C8.99085 17.4098 10.6497 17.2464 12.1571 16.622C13.6646 15.9976 14.9531 14.9402 15.8596 13.5835C16.7662 12.2268 17.25 10.6317 17.25 9C17.2474 6.81276 16.3774 4.71584 14.8308 3.16922C13.2842 1.6226 11.1872 0.75258 9 0.75ZM9 15.75C7.66498 15.75 6.35994 15.3541 5.2499 14.6124C4.13987 13.8707 3.27471 12.8165 2.76382 11.5831C2.25293 10.3497 2.11925 8.99251 2.3797 7.68314C2.64015 6.37377 3.28303 5.17103 4.22703 4.22703C5.17104 3.28303 6.37377 2.64015 7.68314 2.3797C8.99252 2.11925 10.3497 2.25292 11.5831 2.76381C12.8165 3.2747 13.8707 4.13987 14.6124 5.2499C15.3541 6.35993 15.75 7.66498 15.75 9C15.7478 10.7895 15.036 12.5052 13.7706 13.7706C12.5052 15.036 10.7895 15.7478 9 15.75Z"
																	fill="#0CB2DB" />
																<path
																	d="M9.75 8.6895V4.5C9.75 4.30109 9.67098 4.11032 9.53033 3.96967C9.38968 3.82902 9.19891 3.75 9 3.75C8.80109 3.75 8.61032 3.82902 8.46967 3.96967C8.32902 4.11032 8.25 4.30109 8.25 4.5V9C8.25004 9.1989 8.32909 9.38963 8.46975 9.53025L10.7198 11.7803C10.8612 11.9169 11.0507 11.9925 11.2473 11.9908C11.4439 11.989 11.6321 11.9102 11.7711 11.7711C11.9102 11.6321 11.989 11.4439 11.9908 11.2473C11.9925 11.0507 11.9169 10.8612 11.7802 10.7198L9.75 8.6895Z"
																	fill="#0CB2DB" />
															</g>
															<defs>
																<clipPath id="clip0_30_36">
																	<rect width="18" height="18" fill="white" />
																</clipPath>
															</defs>
														</svg>
														05 Days</span>
												</div>
												<div className="populer-btn wow fadeInUp">
													<a href="#">explore more<svg width="16" height="12"
															viewBox="0 0 16 12" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div className="col-lg-6">
									<div className="populer-single-box">
										<div className="populer-country text-center">london</div>
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img2.png" alt="about-thumb" />
											</figure>
										</div>
										<div className="populer-contnet">
											<h3 className="popular-title">Hawaiian Islands</h3>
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
													Maui, Hawaii, USA</span>
											</div>
											<div className="populer-price">
												<h2>$680.00 <span>/ Per Person</span></h2>
											</div>
											<div className="populer-btn-and-days">
												<div className="populer-days">
													<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<g clipPath="url(#clip0_30_36)">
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
												<div className="populer-btn wow fadeInUp">
													<a href="#">explore more<svg width="16" height="12"
															viewBox="0 0 16 12" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div className="col-lg-6">
									<div className="populer-single-box">
										<div className="populer-country text-center">Bangladesh</div>
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img2.png" alt="about-thumb" />
											</figure>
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
															<clipPath id="clip0_30_23">
																<rect width="20" height="20" fill="white" />
															</clipPath>
														</defs>
													</svg>
													Maui, Hawaii, USA</span>
											</div>
											<div className="populer-price">
												<h2>$680.00 <span>/ Per Person</span></h2>
											</div>
											<div className="populer-btn-and-days">
												<div className="populer-days">
													<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<g clipPath="url(#clip0_30_36)">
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
												<div className="populer-btn wow fadeInUp">
													<a href="#">explore more<svg width="16" height="12"
															viewBox="0 0 16 12" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div className="col-lg-6">
									<div className="populer-single-box">
										<div className="populer-country text-center">Nepal</div>
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img3.png" alt="about-thumb" />
											</figure>
										</div>
										<div className="populer-contnet">
											<h3 className="popular-title">Cinque Terre Coastal</h3>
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
													Maui, Hawaii, USA</span>
											</div>
											<div className="populer-price">
												<h2>$680.00 <span>/ Per Person</span></h2>
											</div>
											<div className="populer-btn-and-days">
												<div className="populer-days">
													<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<g clipPath="url(#clip0_30_36)">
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
												<div className="populer-btn wow fadeInUp">
													<a href="#">explore more<svg width="16" height="12"
															viewBox="0 0 16 12" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div className="col-lg-6">
									<div className="populer-single-box">
										<div className="populer-country text-center">china</div>
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img1.png" alt="about-thumb" />
											</figure>
										</div>
										<div className="populer-contnet">
											<h3 className="popular-title">Tiger Leaping Gorge</h3>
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
													Maui, Hawaii, USA</span>
											</div>
											<div className="populer-price">
												<h2>$680.00 <span>/ Per Person</span></h2>
											</div>
											<div className="populer-btn-and-days">
												<div className="populer-days">
													<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<g clipPath="url(#clip0_30_36)">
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
												<div className="populer-btn wow fadeInUp">
													<a href="#">explore more<svg width="16" height="12"
															viewBox="0 0 16 12" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div className="col-lg-6">
									<div className="populer-single-box">
										<div className="populer-country text-center">Nepal</div>
										<div className="populer-thumb">
											<figure className="reveal image-anime"><img
													src="/assets/images/main-home/popular-img4.png" alt="about-thumb" />
											</figure>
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
															<clipPath id="clip0_30_26">
																<rect width="20" height="20" fill="white" />
															</clipPath>
														</defs>
													</svg>
													Maui, Hawaii, USA</span>
											</div>
											<div className="populer-price">
												<h2>$680.00 <span>/ Per Person</span></h2>
											</div>
											<div className="populer-btn-and-days">
												<div className="populer-days">
													<span><svg width="18" height="18" viewBox="0 0 18 18" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<g clipPath="url(#clip0_30_36)">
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
												<div className="populer-btn wow fadeInUp">
													<a href="#">explore more<svg width="16" height="12"
															viewBox="0 0 16 12" fill="none"
															xmlns="http://www.w3.org/2000/svg">
															<path fillRule="evenodd" clipRule="evenodd"
																d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
																fill="#0CB2DB" />
														</svg></a>
												</div>
											</div>
										</div>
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
