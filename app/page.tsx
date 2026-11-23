'use client';

import Link from 'next/link';

export default function Home() {
  return (
    <>
      
	{/* ================================================== */}
	{/* Start Travelik Hero section one */}
	{/* ================================================== */}
	<section
		className="hero-section-1 d-flex align-items-center"
		style={{
			backgroundImage: "url('/images/Turquoise%20Coastal%20Waves%20and%20Foam.png')",
			backgroundPosition: "center center",
			backgroundRepeat: "no-repeat",
			backgroundSize: "cover"
		}}
	>
		<div className="auto-container">
			<div className="row align-items-center d-flex">
				<div className="col-lg-12">
					<div className="hero-wrapper">
						{/* hero content */}
						<div className="hero_content text-center">
							<span className="text-anime-3">Elevate Your next travel with us</span>
							<h1 className="text-anime-3 typings">ADVENTURE</h1>
						</div>

						{/* hero jurny contnet */}
						<div className="hero-journey-box">
							{/* hero button */}
							<div className="hero-button">
								<h2>elevate your next journey with
									<br />protects and security. enjoy it
									<br /> every moments
								</h2>
								<div className="hero-btn wow fadeInUp" data-wow-delay="0.4s">
									<Link href="/contact">SEE DESTINATION
										<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
											xmlns="http://www.w3.org/2000/svg">
											<path fillRule="evenodd" clipRule="evenodd"
												d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
												fill="white" />
										</svg>
									</Link>
								</div>
							</div>
						</div>
						<div className="hero-thumb">
							<img
								src="/images/Joyful%20Traveler%20on%20Yellow%20Suitcase.png"
								alt="Joyful Traveler"
								style={{ maxWidth: '920px', width: '100%', height: 'auto', display: 'inline-block' }}
							/>
						</div>
						<div className="arrow-shape bounce-animate">
							<img src="/assets/images/main-home/arrow.png" alt="" />
						</div>
						<div className="hero__video__btn">
							<a href="https://www.youtube.com/shorts/COLrJumJeK0" className="popup-video">
								<span className="play-now"><i className="fa-solid fa-play"></i></span>
							</a>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="hero-plane">
			<img src="/assets/images/main-home/plane.png" alt="" />
		</div>
	</section>
	{/* ================================================== */}
	{/* End Travelik Hero section one */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start Destination  Section */}
	{/* ================================================== */}
	<div className="destination-section ">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12">
					{/* tab buttons */}
					<div className="bokking-tabs wow fadeInUp">
						<div className="tab-buttons">
							<button className="tab active" data-tab="travel" onClick={(e) => { if (typeof window !== "undefined" && (window as any).changeTab) (window as any).changeTab(e.currentTarget); }}><img src="/assets/images/main-home/bokking-tab3.svg" alt="" />TRAVEL</button>
							<button className="tab" data-tab="hotel" onClick={(e) => { if (typeof window !== "undefined" && (window as any).changeTab) (window as any).changeTab(e.currentTarget); }}><img src="/assets/images/main-home/bokking-tab1.svg" alt="" />HOTEL</button>
							<button className="tab" data-tab="visa" onClick={(e) => { if (typeof window !== "undefined" && (window as any).changeTab) (window as any).changeTab(e.currentTarget); }}><img src="/assets/images/main-home/bokking-tab2.svg" alt="" />VISA</button>
						</div>
					</div>
					{/* travel bokking */}
					<div className="travel-boking wow fadeInUp">
						<div className="bokking-author">
							<img src="/assets/images/main-home/boking-img.png" alt="" />
						</div>
						<form action="https://formspree.io/f/myyleorq" method="POST" id="dreamit-form">
							<div className="add-bg active" id="travel">
								<div className="booking-box ">
									<div className="bokking-main-card">
										<h1 className="bokking-title"><svg width="15" height="21" viewBox="0 0 15 21"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path fillRule="evenodd" clipRule="evenodd"
													d="M7.3125 0C3.27925 0 0 3.3085 0 7.38942C0 8.77175 0.608833 10.4867 1.495 12.1973C3.44608 15.964 6.69608 19.7578 6.69608 19.7578C6.77236 19.8467 6.86693 19.918 6.97333 19.9668C7.07972 20.0157 7.19542 20.041 7.3125 20.041C7.42958 20.041 7.54528 20.0157 7.65167 19.9668C7.75807 19.918 7.85264 19.8467 7.92892 19.7578C7.92892 19.7578 11.1789 15.964 13.13 12.1973C14.0162 10.4867 14.625 8.77175 14.625 7.38942C14.625 3.3085 11.3458 0 7.3125 0ZM7.3125 4.33333C6.53628 4.35427 5.79889 4.67733 5.25728 5.23375C4.71566 5.79017 4.4126 6.536 4.4126 7.3125C4.4126 8.089 4.71566 8.83484 5.25728 9.39125C5.79889 9.94767 6.53628 10.2707 7.3125 10.2917C8.08872 10.2707 8.82611 9.94767 9.36772 9.39125C9.90934 8.83484 10.2124 8.089 10.2124 7.3125C10.2124 6.536 9.90934 5.79017 9.36772 5.23375C8.82611 4.67733 8.08872 4.35427 7.3125 4.33333Z"
													fill="#0CB2DB" />
											</svg>
											LOCATIONS</h1>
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
										<h1 className="bokking-title"><svg width="22" height="24" viewBox="0 0 22 24"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path
													d="M9.18517 0C7.79448 0 6.46076 0.552447 5.47739 1.53581C4.49403 2.51917 3.94158 3.8529 3.94158 5.24358C3.94158 6.63427 4.49403 7.96799 5.47739 8.95136C6.46076 9.93472 7.79448 10.4872 9.18517 10.4872C10.5759 10.4872 11.9096 9.93472 12.8929 8.95136C13.8763 7.96799 14.4287 6.63427 14.4287 5.24358C14.4287 3.8529 13.8763 2.51917 12.8929 1.53581C11.9096 0.552447 10.5759 0 9.18517 0ZM9.70667 13.048C10.0018 12.6198 9.71833 11.9665 9.19917 11.9665H7.80267C5.73327 11.9665 3.74863 12.7886 2.28535 14.2518C0.822064 15.7151 0 17.6998 0 19.7692C0 20.6139 0.335561 21.424 0.932865 22.0213C1.53017 22.6186 2.34029 22.9542 3.185 22.9542H9.275C9.80233 22.9542 10.0847 22.2845 9.779 21.8563C8.85065 20.5559 8.3529 18.9974 8.35567 17.3997C8.35567 15.785 8.855 14.2847 9.70667 13.048Z"
													fill="#0CB2DB" />
												<path fillRule="evenodd" clipRule="evenodd"
													d="M21.9705 17.4009C21.9705 18.9743 21.3454 20.4832 20.2329 21.5958C19.1203 22.7084 17.6114 23.3334 16.038 23.3334C14.4646 23.3334 12.9556 22.7084 11.8431 21.5958C10.7305 20.4832 10.1055 18.9743 10.1055 17.4009C10.1055 15.8275 10.7305 14.3185 11.8431 13.206C12.9556 12.0934 14.4646 11.4684 16.038 11.4684C17.6114 11.4684 19.1203 12.0934 20.2329 13.206C21.3454 14.3185 21.9705 15.8275 21.9705 17.4009ZM19.4341 15.1457C19.5207 15.2214 19.5915 15.3135 19.6424 15.4166C19.6934 15.5197 19.7235 15.6318 19.7311 15.7465C19.7387 15.8613 19.7235 15.9764 19.6866 16.0853C19.6497 16.1942 19.5916 16.2948 19.5158 16.3812L16.5175 19.8031C16.3854 19.9536 16.2237 20.0753 16.0425 20.1607C15.8613 20.246 15.6645 20.2931 15.4643 20.299C15.2641 20.3049 15.0648 20.2695 14.8789 20.195C14.693 20.1205 14.5244 20.0086 14.3836 19.866L12.7001 18.1627C12.6193 18.0809 12.5554 17.984 12.512 17.8775C12.4687 17.7709 12.4467 17.6569 12.4474 17.5419C12.4481 17.4269 12.4715 17.3132 12.5162 17.2072C12.5608 17.1013 12.6259 17.0051 12.7077 16.9243C12.7895 16.8435 12.8865 16.7796 12.993 16.7362C13.0995 16.6929 13.2135 16.6709 13.3285 16.6716C13.4435 16.6723 13.5572 16.6957 13.6632 16.7403C13.7692 16.785 13.8653 16.8501 13.9461 16.9319L14.9681 17.9679C15.0245 18.0249 15.092 18.0698 15.1664 18.0996C15.2408 18.1294 15.3206 18.1435 15.4007 18.1411C15.4809 18.1387 15.5596 18.1198 15.6321 18.0856C15.7047 18.0513 15.7693 18.0025 15.8221 17.9422L18.1986 15.2286C18.2744 15.142 18.3664 15.0712 18.4695 15.0203C18.5726 14.9693 18.6847 14.9392 18.7995 14.9316C18.9142 14.924 19.0293 14.9391 19.1382 14.9761C19.2471 15.013 19.3477 15.0699 19.4341 15.1457Z"
													fill="#0CB2DB" />
											</svg>
											activities</h1>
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
										<h1 className="bokking-title">
											<svg width="20" height="18" viewBox="0 0 20 18" fill="none"
												xmlns="http://www.w3.org/2000/svg">
												<path
													d="M0.585067 14.0631H15.8983C16.0356 14.0631 16.1683 14.0151 16.2736 13.9275C16.4207 13.8043 19.7758 10.9181 19.9804 4.68771H3.53434C3.33054 10.3432 0.240637 13.0014 0.208527 13.028C0.020276 13.187 -0.0489849 13.4469 0.0357064 13.678C0.119812 13.9086 0.339001 14.0631 0.585067 14.0631ZM19.414 1.17193H16.4842V0.585964C16.4842 0.257824 16.2264 0 15.8982 0C15.5701 0 15.3123 0.257824 15.3123 0.585964V1.17193H12.3434V0.585964C12.3434 0.257824 12.0855 0 11.7574 0C11.4293 0 11.1714 0.257824 11.1714 0.585964V1.17193H8.24162V0.585964C8.24162 0.257824 7.9838 0 7.65566 0C7.32752 0 7.06969 0.257824 7.06969 0.585964V1.17193H4.13988C3.81174 1.17193 3.55391 1.42975 3.55391 1.75789V3.51578H20V1.75789C20 1.42975 19.7421 1.17193 19.414 1.17193Z"
													fill="#0CB2DB" />
												<path
													d="M17.0259 14.8259C16.7077 15.0908 16.3083 15.235 15.898 15.235H3.55371V16.9929C3.55371 17.3168 3.81579 17.5789 4.13967 17.5789H19.4138C19.7377 17.5789 19.9998 17.3168 19.9998 16.9929V10.4244C18.87 13.1961 17.2935 14.6019 17.0259 14.8259Z"
													fill="#0CB2DB" />
											</svg>
											date
										</h1>
										<div className="booking-input-box">
											<input type="date" id="arrive1" name="arrive" />
											<label htmlFor="arrive1">Arrival Date</label>
										</div>
									</div>

									<div className="booking-button">
										<button type="submit"><i className="fa-solid fa-magnifying-glass"></i> search
											now</button>
									</div>
								</div>
							</div>

							<div className="add-bg" id="visa">
								<div className="booking-box ">
									<div className="bokking-main-card">
										<h1 className="bokking-title"><svg width="15" height="21" viewBox="0 0 15 21"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path fillRule="evenodd" clipRule="evenodd"
													d="M7.3125 0C3.27925 0 0 3.3085 0 7.38942C0 8.77175 0.608833 10.4867 1.495 12.1973C3.44608 15.964 6.69608 19.7578 6.69608 19.7578C6.77236 19.8467 6.86693 19.918 6.97333 19.9668C7.07972 20.0157 7.19542 20.041 7.3125 20.041C7.42958 20.041 7.54528 20.0157 7.65167 19.9668C7.75807 19.918 7.85264 19.8467 7.92892 19.7578C7.92892 19.7578 11.1789 15.964 13.13 12.1973C14.0162 10.4867 14.625 8.77175 14.625 7.38942C14.625 3.3085 11.3458 0 7.3125 0ZM7.3125 4.33333C6.53628 4.35427 5.79889 4.67733 5.25728 5.23375C4.71566 5.79017 4.4126 6.536 4.4126 7.3125C4.4126 8.089 4.71566 8.83484 5.25728 9.39125C5.79889 9.94767 6.53628 10.2707 7.3125 10.2917C8.08872 10.2707 8.82611 9.94767 9.36772 9.39125C9.90934 8.83484 10.2124 8.089 10.2124 7.3125C10.2124 6.536 9.90934 5.79017 9.36772 5.23375C8.82611 4.67733 8.08872 4.35427 7.3125 4.33333Z"
													fill="#0CB2DB" />
											</svg>
											LOCATIONS</h1>
										<div className="booking-input-box">
											<select name="children" id="children2">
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
										<h1 className="bokking-title"><svg width="22" height="24" viewBox="0 0 22 24"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path
													d="M9.18517 0C7.79448 0 6.46076 0.552447 5.47739 1.53581C4.49403 2.51917 3.94158 3.8529 3.94158 5.24358C3.94158 6.63427 4.49403 7.96799 5.47739 8.95136C6.46076 9.93472 7.79448 10.4872 9.18517 10.4872C10.5759 10.4872 11.9096 9.93472 12.8929 8.95136C13.8763 7.96799 14.4287 6.63427 14.4287 5.24358C14.4287 3.8529 13.8763 2.51917 12.8929 1.53581C11.9096 0.552447 10.5759 0 9.18517 0ZM9.70667 13.048C10.0018 12.6198 9.71833 11.9665 9.19917 11.9665H7.80267C5.73327 11.9665 3.74863 12.7886 2.28535 14.2518C0.822064 15.7151 0 17.6998 0 19.7692C0 20.6139 0.335561 21.424 0.932865 22.0213C1.53017 22.6186 2.34029 22.9542 3.185 22.9542H9.275C9.80233 22.9542 10.0847 22.2845 9.779 21.8563C8.85065 20.5559 8.3529 18.9974 8.35567 17.3997C8.35567 15.785 8.855 14.2847 9.70667 13.048Z"
													fill="#0CB2DB" />
												<path fillRule="evenodd" clipRule="evenodd"
													d="M21.9705 17.4009C21.9705 18.9743 21.3454 20.4832 20.2329 21.5958C19.1203 22.7084 17.6114 23.3334 16.038 23.3334C14.4646 23.3334 12.9556 22.7084 11.8431 21.5958C10.7305 20.4832 10.1055 18.9743 10.1055 17.4009C10.1055 15.8275 10.7305 14.3185 11.8431 13.206C12.9556 12.0934 14.4646 11.4684 16.038 11.4684C17.6114 11.4684 19.1203 12.0934 20.2329 13.206C21.3454 14.3185 21.9705 15.8275 21.9705 17.4009ZM19.4341 15.1457C19.5207 15.2214 19.5915 15.3135 19.6424 15.4166C19.6934 15.5197 19.7235 15.6318 19.7311 15.7465C19.7387 15.8613 19.7235 15.9764 19.6866 16.0853C19.6497 16.1942 19.5916 16.2948 19.5158 16.3812L16.5175 19.8031C16.3854 19.9536 16.2237 20.0753 16.0425 20.1607C15.8613 20.246 15.6645 20.2931 15.4643 20.299C15.2641 20.3049 15.0648 20.2695 14.8789 20.195C14.693 20.1205 14.5244 20.0086 14.3836 19.866L12.7001 18.1627C12.6193 18.0809 12.5554 17.984 12.512 17.8775C12.4687 17.7709 12.4467 17.6569 12.4474 17.5419C12.4481 17.4269 12.4715 17.3132 12.5162 17.2072C12.5608 17.1013 12.6259 17.0051 12.7077 16.9243C12.7895 16.8435 12.8865 16.7796 12.993 16.7362C13.0995 16.6929 13.2135 16.6709 13.3285 16.6716C13.4435 16.6723 13.5572 16.6957 13.6632 16.7403C13.7692 16.785 13.8653 16.8501 13.9461 16.9319L14.9681 17.9679C15.0245 18.0249 15.092 18.0698 15.1664 18.0996C15.2408 18.1294 15.3206 18.1435 15.4007 18.1411C15.4809 18.1387 15.5596 18.1198 15.6321 18.0856C15.7047 18.0513 15.7693 18.0025 15.8221 17.9422L18.1986 15.2286C18.2744 15.142 18.3664 15.0712 18.4695 15.0203C18.5726 14.9693 18.6847 14.9392 18.7995 14.9316C18.9142 14.924 19.0293 14.9391 19.1382 14.9761C19.2471 15.013 19.3477 15.0699 19.4341 15.1457Z"
													fill="#0CB2DB" />
											</svg>
											activities</h1>
										<div className="booking-input-box">
											<select name="place" id="place2">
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
										<h1 className="bokking-title">
											<svg width="20" height="18" viewBox="0 0 20 18" fill="none"
												xmlns="http://www.w3.org/2000/svg">
												<path
													d="M0.585067 14.0631H15.8983C16.0356 14.0631 16.1683 14.0151 16.2736 13.9275C16.4207 13.8043 19.7758 10.9181 19.9804 4.68771H3.53434C3.33054 10.3432 0.240637 13.0014 0.208527 13.028C0.020276 13.187 -0.0489849 13.4469 0.0357064 13.678C0.119812 13.9086 0.339001 14.0631 0.585067 14.0631ZM19.414 1.17193H16.4842V0.585964C16.4842 0.257824 16.2264 0 15.8982 0C15.5701 0 15.3123 0.257824 15.3123 0.585964V1.17193H12.3434V0.585964C12.3434 0.257824 12.0855 0 11.7574 0C11.4293 0 11.1714 0.257824 11.1714 0.585964V1.17193H8.24162V0.585964C8.24162 0.257824 7.9838 0 7.65566 0C7.32752 0 7.06969 0.257824 7.06969 0.585964V1.17193H4.13988C3.81174 1.17193 3.55391 1.42975 3.55391 1.75789V3.51578H20V1.75789C20 1.42975 19.7421 1.17193 19.414 1.17193Z"
													fill="#0CB2DB" />
												<path
													d="M17.0259 14.8259C16.7077 15.0908 16.3083 15.235 15.898 15.235H3.55371V16.9929C3.55371 17.3168 3.81579 17.5789 4.13967 17.5789H19.4138C19.7377 17.5789 19.9998 17.3168 19.9998 16.9929V10.4244C18.87 13.1961 17.2935 14.6019 17.0259 14.8259Z"
													fill="#0CB2DB" />
											</svg>
											date
										</h1>
										<div className="booking-input-box">
											<input type="date" id="arrive2" name="arrive" />
											<label htmlFor="arrive2">Arrival Date</label>
										</div>
									</div>

									<div className="booking-button">
										<button type="submit"><i className="fa-solid fa-magnifying-glass"></i> search
											now</button>
									</div>
								</div>
							</div>

							<div className="add-bg" id="hotel">
								<div className="booking-box ">
									<div className="bokking-main-card">
										<h1 className="bokking-title">
											<svg width="20" height="18" viewBox="0 0 20 18" fill="none"
												xmlns="http://www.w3.org/2000/svg">
												<path
													d="M0.585067 14.0631H15.8983C16.0356 14.0631 16.1683 14.0151 16.2736 13.9275C16.4207 13.8043 19.7758 10.9181 19.9804 4.68771H3.53434C3.33054 10.3432 0.240637 13.0014 0.208527 13.028C0.020276 13.187 -0.0489849 13.4469 0.0357064 13.678C0.119812 13.9086 0.339001 14.0631 0.585067 14.0631ZM19.414 1.17193H16.4842V0.585964C16.4842 0.257824 16.2264 0 15.8982 0C15.5701 0 15.3123 0.257824 15.3123 0.585964V1.17193H12.3434V0.585964C12.3434 0.257824 12.0855 0 11.7574 0C11.4293 0 11.1714 0.257824 11.1714 0.585964V1.17193H8.24162V0.585964C8.24162 0.257824 7.9838 0 7.65566 0C7.32752 0 7.06969 0.257824 7.06969 0.585964V1.17193H4.13988C3.81174 1.17193 3.55391 1.42975 3.55391 1.75789V3.51578H20V1.75789C20 1.42975 19.7421 1.17193 19.414 1.17193Z"
													fill="#0CB2DB" />
												<path
													d="M17.0259 14.8259C16.7077 15.0908 16.3083 15.235 15.898 15.235H3.55371V16.9929C3.55371 17.3168 3.81579 17.5789 4.13967 17.5789H19.4138C19.7377 17.5789 19.9998 17.3168 19.9998 16.9929V10.4244C18.87 13.1961 17.2935 14.6019 17.0259 14.8259Z"
													fill="#0CB2DB" />
											</svg>
											Timeline
										</h1>
										<div className="booking-input-box">
											<input type="date" id="arrive3" name="arrive" />
											<label htmlFor="arrive3">Arrival Date</label>
										</div>
									</div>

									<div className="bokking-main-card">
										<h1 className="bokking-title"><svg width="15" height="21" viewBox="0 0 15 21"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path fillRule="evenodd" clipRule="evenodd"
													d="M7.3125 0C3.27925 0 0 3.3085 0 7.38942C0 8.77175 0.608833 10.4867 1.495 12.1973C3.44608 15.964 6.69608 19.7578 6.69608 19.7578C6.77236 19.8467 6.86693 19.918 6.97333 19.9668C7.07972 20.0157 7.19542 20.041 7.3125 20.041C7.42958 20.041 7.54528 20.0157 7.65167 19.9668C7.75807 19.918 7.85264 19.8467 7.92892 19.7578C7.92892 19.7578 11.1789 15.964 13.13 12.1973C14.0162 10.4867 14.625 8.77175 14.625 7.38942C14.625 3.3085 11.3458 0 7.3125 0ZM7.3125 4.33333C6.53628 4.35427 5.79889 4.67733 5.25728 5.23375C4.71566 5.79017 4.4126 6.536 4.4126 7.3125C4.4126 8.089 4.71566 8.83484 5.25728 9.39125C5.79889 9.94767 6.53628 10.2707 7.3125 10.2917C8.08872 10.2707 8.82611 9.94767 9.36772 9.39125C9.90934 8.83484 10.2124 8.089 10.2124 7.3125C10.2124 6.536 9.90934 5.79017 9.36772 5.23375C8.82611 4.67733 8.08872 4.35427 7.3125 4.33333Z"
													fill="#0CB2DB" />
											</svg>
											London</h1>
										<div className="booking-input-box">
											<select name="children" id="children3">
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
										<h1 className="bokking-title"><svg width="22" height="24" viewBox="0 0 22 24"
												fill="none" xmlns="http://www.w3.org/2000/svg">
												<path
													d="M9.18517 0C7.79448 0 6.46076 0.552447 5.47739 1.53581C4.49403 2.51917 3.94158 3.8529 3.94158 5.24358C3.94158 6.63427 4.49403 7.96799 5.47739 8.95136C6.46076 9.93472 7.79448 10.4872 9.18517 10.4872C10.5759 10.4872 11.9096 9.93472 12.8929 8.95136C13.8763 7.96799 14.4287 6.63427 14.4287 5.24358C14.4287 3.8529 13.8763 2.51917 12.8929 1.53581C11.9096 0.552447 10.5759 0 9.18517 0ZM9.70667 13.048C10.0018 12.6198 9.71833 11.9665 9.19917 11.9665H7.80267C5.73327 11.9665 3.74863 12.7886 2.28535 14.2518C0.822064 15.7151 0 17.6998 0 19.7692C0 20.6139 0.335561 21.424 0.932865 22.0213C1.53017 22.6186 2.34029 22.9542 3.185 22.9542H9.275C9.80233 22.9542 10.0847 22.2845 9.779 21.8563C8.85065 20.5559 8.3529 18.9974 8.35567 17.3997C8.35567 15.785 8.855 14.2847 9.70667 13.048Z"
													fill="#0CB2DB" />
												<path fillRule="evenodd" clipRule="evenodd"
													d="M21.9705 17.4009C21.9705 18.9743 21.3454 20.4832 20.2329 21.5958C19.1203 22.7084 17.6114 23.3334 16.038 23.3334C14.4646 23.3334 12.9556 22.7084 11.8431 21.5958C10.7305 20.4832 10.1055 18.9743 10.1055 17.4009C10.1055 15.8275 10.7305 14.3185 11.8431 13.206C12.9556 12.0934 14.4646 11.4684 16.038 11.4684C17.6114 11.4684 19.1203 12.0934 20.2329 13.206C21.3454 14.3185 21.9705 15.8275 21.9705 17.4009ZM19.4341 15.1457C19.5207 15.2214 19.5915 15.3135 19.6424 15.4166C19.6934 15.5197 19.7235 15.6318 19.7311 15.7465C19.7387 15.8613 19.7235 15.9764 19.6866 16.0853C19.6497 16.1942 19.5916 16.2948 19.5158 16.3812L16.5175 19.8031C16.3854 19.9536 16.2237 20.0753 16.0425 20.1607C15.8613 20.246 15.6645 20.2931 15.4643 20.299C15.2641 20.3049 15.0648 20.2695 14.8789 20.195C14.693 20.1205 14.5244 20.0086 14.3836 19.866L12.7001 18.1627C12.6193 18.0809 12.5554 17.984 12.512 17.8775C12.4687 17.7709 12.4467 17.6569 12.4474 17.5419C12.4481 17.4269 12.4715 17.3132 12.5162 17.2072C12.5608 17.1013 12.6259 17.0051 12.7077 16.9243C12.7895 16.8435 12.8865 16.7796 12.993 16.7362C13.0995 16.6929 13.2135 16.6709 13.3285 16.6716C13.4435 16.6723 13.5572 16.6957 13.6632 16.7403C13.7692 16.785 13.8653 16.8501 13.9461 16.9319L14.9681 17.9679C15.0245 18.0249 15.092 18.0698 15.1664 18.0996C15.2408 18.1294 15.3206 18.1435 15.4007 18.1411C15.4809 18.1387 15.5596 18.1198 15.6321 18.0856C15.7047 18.0513 15.7693 18.0025 15.8221 17.9422L18.1986 15.2286C18.2744 15.142 18.3664 15.0712 18.4695 15.0203C18.5726 14.9693 18.6847 14.9392 18.7995 14.9316C18.9142 14.924 19.0293 14.9391 19.1382 14.9761C19.2471 15.013 19.3477 15.0699 19.4341 15.1457Z"
													fill="#0CB2DB" />
											</svg>
											Initiatives</h1>
										<div className="booking-input-box">
											<select name="place" id="place3">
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
									<div className="booking-button">
										<button type="submit"><i className="fa-solid fa-magnifying-glass"></i> search
											now</button>
									</div>
								</div>
							</div>
						</form>
						<div id="status"></div>
					</div>
				</div>
			</div>
			<div className="row align-items-center">
				<div className="col-xl-6 ">
					<div className="section-main-title">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>destination</span> browse our top</h1>
							<h1 className="text-effect text-white">destinations</h1>
						</div>
					</div>
				</div>
				<div className="col-xl-6">
					<p className="section-desc">Continually negotiate plug-and-play collaboration and idea
						worldclas e-commerce. Uniquely engage tested experience
						via modern travel equipment</p>
				</div>
			</div>
			<div className="row">
				<div className="col-lg-12">
					<div className="custom-swiper-slider">
						<div className="swiper destination__swiper">
							{/* Additional required wrapper */}
							<div className="swiper-wrapper">
								<div className="swiper-slide">
									<div className="destination-single-box wow fadeInUp">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img src="/assets/images/main-home/destination-thumb1.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><Link href="/tour-details">sea and mountain</Link></h1>
											<p>08 Trip</p>
										</div>
									</div>
								</div>
								<div className="swiper-slide">
									<div className="destination-single-box wow fadeInUp" data-wow-delay="300ms">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img src="/assets/images/main-home/destination-thumb2.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><Link href="/tour-details">Athens Greece</Link></h1>
											<p>10 Trip</p>
										</div>
									</div>
								</div>
								<div className="swiper-slide">
									<div className="destination-single-box wow fadeInUp" data-wow-delay="400ms">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img src="/assets/images/main-home/destination-thumb3.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><Link href="/tour-details">pyramid egypt</Link></h1>
											<p>12 Trip</p>
										</div>
									</div>
								</div>
								<div className="swiper-slide">
									<div className="destination-single-box wow fadeInUp" data-wow-delay="400ms">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img src="/assets/images/main-home/destination-thumb4.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><Link href="/tour-details">mountain Nepal</Link></h1>
											<p>14 Trip</p>
										</div>
									</div>
								</div>

								<div className="swiper-slide">
									<div className="destination-single-box wow fadeInUp" data-wow-delay="600ms">
										<div className="destination-thumb">
											<figure className="reveal image-anime"><img src="/assets/images/main-home/destination-thumb2.png" alt="" />
											</figure>
										</div>
										<div className="destination-content">
											<h1><Link href="/tour-details">sea and mountain</Link></h1>
											<p>08 Trip</p>
										</div>
									</div>
								</div>
							</div>
						</div>
						{/* slider prev and next button */}
						<div className="destination__arrow__bx">
							<button className="slider-prev" tabIndex={0} aria-label="Previous slide"><i
									className="fa-solid fa-angle-left"></i></button>
							<button className="slider-next" tabIndex={0} aria-label="Next slide"><i
									className="fa-solid fa-angle-right"></i></button>
						</div>
					</div>

				</div>
			</div>
		</div>
	</div>
	{/* ================================================== */}
	{/* End Destination  Section */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start about-section-one */}
	{/* ================================================== */}
	<div className="about-section-one">
		<div className="auto-container">
			<div className="row">
				<div className="col-xl-6">
					<div className="about-thumb wow fadeInUp">
						<figure className="reveal image-anime"><img src="/assets/images/main-home/about-img1.png"
								alt="about-thumb" /></figure>
						<figure className="reveal image-anime about-img2"><img src="/assets/images/main-home/about-img2.png"
								alt="about-thumb" /></figure>
					</div>
				</div>
				<div className="col-xl-6 wow fade-up">
					<div className="about-content">
						<div className="section-main-title">
							<div className="section-title">
								<h1 className="text-effect text-white"><span>ABOUT US</span> discover the world</h1>
								<h1 className="text-effect text-white">smart travel with us</h1>
							</div>
							<p className="section-desc">Continually negotiate plug-and-play collaboration and travelling
								idea
								worldclas e-commerce. Uniquely engage</p>
						</div>

						<div className="about-icon-box wow fadeInUp" data-wow-delay="0.5s">
							<div className="about-icon">
								<svg width="32" height="32" viewBox="0 0 32 32" fill="none"
									xmlns="http://www.w3.org/2000/svg">
									<g clipPath="url(#clip0_20_515)">
										<path
											d="M8.45602 3.38613C8.45602 3.63567 8.43693 3.88409 8.40026 4.12956C10.8524 2.69959 13.4506 1.95021 16.0001 1.95021C19.7529 1.95021 23.2811 3.41166 25.9348 6.06525C28.5885 8.71896 30.0499 12.2472 30.0499 16C30.0499 17.9758 29.8739 19.2571 29.3345 20.6667C29.984 20.7598 30.6086 20.9809 31.1721 21.3171C31.7832 19.6984 32 18.1827 32 15.9999C32 11.7262 30.3357 7.70827 27.3137 4.68623C24.2917 1.6643 20.2738 0 16.0001 0C13.3952 0 10.7604 0.679967 8.25587 1.98301C8.38854 2.43891 8.45593 2.91131 8.45602 3.38613ZM25.9856 27.129C26.0263 27.1965 25.9882 27.1339 26.0845 27.2882L28.4344 31.0718C28.5783 31.3034 28.9179 31.2961 29.0516 31.0584L31.2642 27.1241H31.2621C31.5385 26.6436 31.6884 26.081 31.6638 25.4812C31.5989 23.9053 30.3119 22.6244 28.7356 22.5674C27.0032 22.5048 25.5791 23.8906 25.5791 25.609C25.5785 26.1427 25.7189 26.6671 25.9863 27.1291H25.9856V27.129ZM28.6228 24.6611C29.1459 24.6611 29.57 25.0852 29.57 25.6084C29.57 26.1316 29.1459 26.5557 28.6228 26.5557C28.0996 26.5557 27.6755 26.1316 27.6755 25.6084C27.6755 25.0852 28.0996 24.6611 28.6228 24.6611ZM6.09748 4.92438H6.09529C6.376 4.4365 6.52816 3.86531 6.50312 3.25638C6.43734 1.65629 5.13055 0.355818 3.53014 0.297986C1.77133 0.234396 0.3254 1.6414 0.3254 3.38613C0.3254 3.94843 0.476365 4.47518 0.738801 4.92945H0.738112C0.779421 4.99798 0.740741 4.93439 0.838505 5.09111L3.22934 8.9404C3.37323 9.17204 3.71278 9.16466 3.84647 8.92701L6.09748 4.92438ZM2.45386 3.38556C2.45386 2.85443 2.88448 2.42382 3.41561 2.42382C3.9468 2.42382 4.37735 2.85443 4.37735 3.38556C4.37735 3.91676 3.94674 4.34731 3.41561 4.34731C2.88448 4.34731 2.45386 3.91669 2.45386 3.38556ZM24.4284 28.318C24.4084 28.286 24.3884 28.2541 24.3683 28.2222C24.3499 28.193 24.3499 28.193 24.3254 28.1523L24.3157 28.1363C24.2988 28.1083 24.2826 28.0799 24.2672 28.0511C24.1658 27.8702 24.0758 27.6832 23.9977 27.4912C21.6128 29.2301 19.0334 30.0497 16.0001 30.0497C12.2472 30.0497 8.71896 28.5882 6.06531 25.9346C3.4116 23.2809 1.95021 19.7527 1.95021 15.9999C1.95021 14.0097 2.14943 12.5161 2.63531 11.1771C2.33086 11.0159 2.07462 10.7768 1.89269 10.4843L1.25172 9.45231C0.235773 11.5716 0 13.647 0 15.9999C0 20.2737 1.6643 24.2916 4.68635 27.3137C7.7084 30.3357 11.7263 31.9999 16.0001 31.9999C19.4011 31.9999 22.2988 31.101 24.9731 29.1951L24.4284 28.318Z"
											fill="#0CB2DB" />
										<path
											d="M8.00809 13.753C8.41023 13.8468 8.89892 13.8332 9.50216 13.7115C9.96982 13.6172 10.3527 13.4122 10.5803 13.1342C10.699 12.9891 10.8076 12.7867 10.9225 12.5724C11.0931 12.2543 11.2864 11.8938 11.5884 11.5664C12.131 10.9779 12.8204 10.7063 13.4287 10.4666C13.6194 10.3914 13.7995 10.3205 13.9648 10.244C15.4864 9.54036 16.6153 7.58282 16.4815 5.88028C16.4772 5.82319 16.4781 5.76585 16.4839 5.70891C16.3227 5.70128 16.1613 5.6974 15.9998 5.69727C11.063 5.69727 6.9382 9.17083 5.93408 13.807C6.60842 13.6658 7.34684 13.5991 8.00809 13.753ZM26.1003 17.7671C25.2017 17.6123 23.6349 17.5841 22.7355 17.6551C19.6584 17.8976 18.2738 17.5496 17.236 17.1377C17.0863 17.0783 16.9399 17.015 16.7983 16.9538C16.3106 16.7432 15.8502 16.5444 15.5278 16.6209C15.2645 16.6837 15.0045 16.9847 14.881 17.3697C14.7301 17.8399 14.7437 18.4036 14.775 19.0385L14.7857 19.2513C14.8381 20.2855 14.8922 21.3549 14.6717 22.4413C14.4423 23.5717 13.4378 24.8909 12.4659 25.6747C13.5681 26.0772 14.7582 26.297 15.9997 26.297C21.0827 26.297 25.3052 22.6149 26.1466 17.7726C26.1312 17.7707 26.1158 17.7697 26.1003 17.7671Z"
											fill="#0CB2DB" />
										<path
											d="M10.9254 24.3819C11.6792 23.9315 12.6228 22.7345 12.761 22.0533C12.9325 21.2079 12.8869 20.3053 12.8385 19.3496L12.8277 19.1345C12.7883 18.3363 12.7737 17.5551 13.0245 16.7735C13.3591 15.7313 14.145 14.9459 15.0755 14.7238C16.0284 14.4962 16.8844 14.8663 17.5721 15.1634C17.7065 15.2215 17.8334 15.2762 17.9559 15.3249C19.4111 15.9026 21.1072 15.8271 22.5827 15.7107C23.5547 15.6342 25.214 15.6575 26.2978 15.8234C26.2189 11.0524 22.8966 7.07113 18.4397 5.98853C18.5162 8.44258 16.981 10.9977 14.7837 12.0139C14.5672 12.1141 14.3521 12.1989 14.1439 12.2808C13.6904 12.4595 13.2621 12.6283 13.0224 12.8883C12.8883 13.0337 12.7684 13.2572 12.6415 13.4938C12.4947 13.7676 12.3284 14.0777 12.0896 14.3694C11.5776 14.9948 10.7958 15.44 9.88802 15.6232C9.00552 15.8012 8.246 15.8107 7.56591 15.6523C7.0652 15.5358 6.31444 15.6986 5.7017 15.88C5.70126 15.9191 5.7002 15.958 5.7002 15.9971C5.7002 19.693 7.64728 22.9336 10.5712 24.7508C10.6542 24.5984 10.7765 24.471 10.9254 24.3819Z"
											fill="#0CB2DB" />
									</g>
									<defs>
										<clipPath id="clip0_20_515">
											<rect width="32" height="32" fill="white" />
										</clipPath>
									</defs>
								</svg>
							</div>
							<div className="about-icon-box-content">
								<h1>Personalized Trip Planning</h1>
								<p>Continually negotiate plug-and-play collaboration
									worldclas e-commerce engage</p>
							</div>
						</div>

						<div className="about-icon-box bx2 wow fadeInUp" data-wow-delay="0.5s">
							<div className="about-icon">
								<svg width="32" height="32" viewBox="0 0 32 32" fill="none"
									xmlns="http://www.w3.org/2000/svg">
									<path fillRule="evenodd" clipRule="evenodd"
										d="M13.795 30C12.3156 28.3518 11.4982 26.2147 11.5 24C11.5 19.033 15.535 15 20.5 15C22.805 15 24.91 15.868 26.5 17.294V7.586L19.915 1H8.5C7.43913 1 6.42172 1.42143 5.67157 2.17157C4.92143 2.92172 4.5 3.93913 4.5 5V26C4.5 27.0609 4.92143 28.0783 5.67157 28.8284C6.42172 29.5786 7.43913 30 8.5 30H13.795ZM18.5 8H24.085L18.5 2.414V8Z"
										fill="#0CB2DB" />
									<path fillRule="evenodd" clipRule="evenodd"
										d="M20.5 17C16.635 17 13.5 20.1365 13.5 24C13.5 27.8635 16.635 31 20.5 31C24.365 31 27.5 27.8635 27.5 24C27.5 20.1365 24.365 17 20.5 17ZM16.33 21.243L23.255 28.171C22.4387 28.7133 21.4801 29.0018 20.5 29C17.74 29 15.5 26.7595 15.5 24C15.5 22.9815 15.805 22.0335 16.33 21.243ZM24.67 26.757L17.745 19.829C18.5613 19.2867 19.5199 18.9982 20.5 19C23.26 19 25.5 21.2405 25.5 24C25.5 25.0185 25.195 25.9665 24.67 26.757Z"
										fill="#0CB2DB" />
								</svg>

							</div>
							<div className="about-icon-box-content">
								<h1>Flexible Cancellation options</h1>
								<p>Continually negotiate plug-and-play collaboration
									worldclas e-commerce engage</p>
							</div>
						</div>


						<div className="about-btn wow fadeInUp" data-wow-delay="0.6s">
							<Link href="/about">more about us<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
									xmlns="http://www.w3.org/2000/svg">
									<path fillRule="evenodd" clipRule="evenodd"
										d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
										fill="white" />
								</svg></Link>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="about-shape bou">
			<img src="/assets/images/main-home/destination-thumb5.png" alt="" />
		</div>
	</div>
	{/* ================================================== */}
	{/* end about-section-one */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start Popular Section */}
	{/* ================================================== */}
	<div className="populer-section">
		<div className="container-fluid">
			<div className="row">
				<div className="col-lg-12">
					<div className="section-main-title text-center">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>popular</span> browse our all</h1>
							<h1 className="text-effect text-white">world popular destination</h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="swiper popular__slider__active">
					{/* Additional required wrapper */}
					<div className="swiper-wrapper">

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box wow fadeInUp">
									<div className="populer-country text-center">london</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img1.png" alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Hawaiian Islands</h1>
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
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box wow fadeInUp" data-wow-delay="300ms">
									<div className="populer-country text-center">nepal</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img2.png" alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Mount Everest Region</h1>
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
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box wow fadeInUp" data-wow-delay="600ms">
									<div className="populer-country text-center">Egypt</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img3.png" alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Siwa Oasis</h1>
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
											<h2>$580.00 <span>/ Per Person</span></h2>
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
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box wow fadeInUp" data-wow-delay="800ms">
									<div className="populer-country text-center">INDIA</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img4.png" alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Araku Valley</h1>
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
											<h2>$880.00 <span>/ Per Person</span></h2>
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
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>

						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="populer-single-box wow fadeInUp" data-wow-delay="900ms">
									<div className="populer-country text-center">london</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src="/assets/images/main-home/popular-img2.png" alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">Hawaiian Islands</h1>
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
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="#0CB2DB" />
													</svg></Link>
											</div>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
			<div className="row">
				<div className="col-lg-12 text-center">
					<div className="pagination-btn defult-btn">
						<Link href="/tour-details">all destinations<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
								xmlns="http://www.w3.org/2000/svg">
								<path fillRule="evenodd" clipRule="evenodd"
									d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
									fill="white" />
							</svg></Link>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/* ================================================== */}
	{/* End  Popular Section */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start Galary Section */}
	{/* ================================================== */}
	<div className="photography-sectoin">
		<div className="auto-container">
			<div className="row align-items-center pb-50">
				<div className="col-lg-9">
					<div className="section-main-title">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>GALARY</span> SEE OUR TRAVEL</h1>
							<h1 className="text-effect text-white">photography</h1>
						</div>
					</div>
				</div>
				<div className="col-lg-3">
					<div className="counter-single-box">
						<div className="counter-title">
							<h2>10</h2>
							<h2>K</h2>
							<h2>+</h2>
						</div>
						<div className="counter-des">
							<p>successfully <br /> placed visited</p>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="container-fluid">
			<div className="row">
				<div className="col-lg-12 pl-0 pr-0">
					<div className="gallery-marquee">
						<div className="gelary-track">
							{/* Original 5 images */}
							<Link href="/galary" className="galary-thumb wow fadeInUp"><img src="/assets/images/main-home/gelary-1.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="300ms"><img src="/assets/images/main-home/gelary-2.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="400ms"><img src="/assets/images/main-home/gelary-3.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="600ms"><img src="/assets/images/main-home/gelary-4.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="800ms"><img src="/assets/images/main-home/gelary-5.png" alt="" /></Link>

							{/* Duplicate for infinite scroll */}
							<Link href="/galary" className="galary-thumb wow fadeInUp"><img src="/assets/images/main-home/gelary-1.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="300ms"><img src="/assets/images/main-home/gelary-2.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="400ms"><img src="/assets/images/main-home/gelary-3.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="600ms"><img src="/assets/images/main-home/gelary-4.png" alt="" /></Link>
							<Link href="/galary" className="galary-thumb wow fadeInUp" data-wow-delay="800ms"><img src="/assets/images/main-home/gelary-5.png" alt="" /></Link>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div className="galary-all-sp">
			<div className="galary-sp1"><img src="/assets/images/main-home/gelary-sp1.png" alt="" /></div>
			<div className="galary-sp2"><img src="/assets/images/main-home/gelary-sp2.png" alt="" /></div>
		</div>
	</div>
	{/* ================================================== */}
	{/* End Galary Section */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start Team Section */}
	{/* ================================================== */}
	<div className="team-sectoin">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12 pb-60">
					<div className="section-main-title text-center">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>guide</span> Discover the expert</h1>
							<h1 className="text-effect text-white">Leading through nature & adventure</h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row advance-wrap">
				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team1.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">anjelina watson</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp" data-wow-delay="300ms">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team2.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">john d. alexon</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp" data-wow-delay="400ms">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team3.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">Elezabeth shorna</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>

				<div className="col-xl-3 col-lg-4 col-md-6 advance-item">
					<div className="team-single-box wow fadeInUp" data-wow-delay="600ms">
						<div className="team-thumb">
							<figure><img src="/assets/images/main-home/team4.png" alt="" /></figure>
							<ul className="team-social">
								<li><a href="#"><i className="fa-brands fa-facebook-f"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-x-twitter"></i></a></li>
								<li><a href="#"><i className="fa-brands fa-pinterest-p"></i></a></li>
							</ul>
						</div>
						<div className="team-content">
							<h1 className="team-name">david x. cornel</h1>
							<p className="team-bio">Tour Guide</p>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/* ================================================== */}
	{/* End Team Section */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start Testimonial Section */}
	{/* ================================================== */}
	<div className="testimonial-sectoin tp-panel-pin-area">
		<div className="auto-container">
			<div className="row">
				<div className="col-xl-6 col-lg-6 col-md-12">
					<div className="testi-left-wrpper tp-panel-pin">
						<div className="section-main-title">
							<div className="section-title">
								<h1 className="text-effect text-white"><span>testimonial</span> real story from</h1>
								<h1 className="text-effect text-white">our organic clients</h1>
							</div>
						</div>
						<div className="testi-counter wow fadeInUp">
							<div className="counter-single-box ">
								<div className="counter-title">
									<h2>10</h2>
									<h2>K</h2>
								</div>
								<div className="counter-des">
									<p>successfully <br /> placed visited</p>
								</div>
							</div>
							<div className="counter-single-box">
								<div className="counter-title">
									<h2>98</h2>
									<h2>%</h2>
								</div>
								<div className="counter-des">
									<p>our customers <br /> satisfaction rates</p>
								</div>
							</div>
						</div>
						<div className="client-card wow fadeInUp">
							<div className="client-avatars">
								<div className="avatar">
									<img src="/assets/images/main-home/testi-client-1.png" alt="" />
								</div>
								<div className="avatar">
									<img src="/assets/images/main-home/testi-client-2.png" alt="" />
								</div>
								<div className="avatar count">
									<span>50K</span>
								</div>
							</div>

							<div className="client-text">
								<h2>OUR HAPPY CLIENTS<br />WORLDWIDE</h2>
							</div>
						</div>
					</div>
				</div>
				<div className="col-xl-6 col-lg-6 col-md-12">
					<div className="single-testi-box tp-panel-pin">
						<div className="testi-arrwo">
							<img src="/assets/images/main-home/testi-arrow.png" alt="" />
						</div>
						<div className="testi-inner-bx">
							<h2 className="testi-title">smart guide with security!</h2>
							<div className="testi-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
								</ul>
							</div>
							<div className="testi-desc">
								<p className="desc">"Globally architect client-centered systems through diverse
									products. Proactively formulate cross-platform schemas with
									focused collaboration idea-sharing. Collaboratively pursue
									cross-media leadership travel</p>
							</div>
							<div className="testi-autor-box">
								<div className="testi-autor">
									<img src="/assets/images/main-home/testi-author1.png" alt="autor" />
								</div>
								<div className="testi-autor-content">
									<h3 className="autor-title">anjelina watson</h3>
									<p className="autor-desi">Traveller</p>
								</div>
							</div>
						</div>
					</div>
					<div className="single-testi-box  tp-panel-pin">
						<div className="testi-arrwo">
							<img src="/assets/images/main-home/testi-arrow.png" alt="" />
						</div>
						<div className="testi-inner-bx">
							<h2 className="testi-title">impressive supports!</h2>
							<div className="testi-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
								</ul>
							</div>
							<div className="testi-desc">
								<p className="desc">"Globally architect client-centered systems through diverse
									products. Proactively formulate cross-platform schemas with
									focused collaboration idea-sharing. Collaboratively pursue
									cross-media leadership travel</p>
							</div>
							<div className="testi-autor-box">
								<div className="testi-autor">
									<img src="/assets/images/main-home/testi-author2.png" alt="autor" />
								</div>
								<div className="testi-autor-content">
									<h3 className="autor-title">anjelina watson</h3>
									<p className="autor-desi">Traveller</p>
								</div>
							</div>
						</div>
					</div>
					<div className="single-testi-box  tp-panel-pin">
						<div className="testi-arrwo">
							<img src="/assets/images/main-home/testi-arrow.png" alt="" />
						</div>
						<div className="testi-inner-bx">
							<h2 className="testi-title">smart guide with security!</h2>
							<div className="testi-ratting ">
								<ul>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
									<li><i className="fa-solid fa-star"></i></li>
								</ul>
							</div>
							<div className="testi-desc">
								<p className="desc">"Globally architect client-centered systems through diverse
									products. Proactively formulate cross-platform schemas with
									focused collaboration idea-sharing. Collaboratively pursue
									cross-media leadership travel</p>
							</div>
							<div className="testi-autor-box">
								<div className="testi-autor">
									<img src="/assets/images/main-home/testi-author1.png" alt="autor" />
								</div>
								<div className="testi-autor-content">
									<h3 className="autor-title">anjelina watson</h3>
									<p className="autor-desi">Traveller</p>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/* ================================================== */}
	{/* End Testimonial Section */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start Testimonial Section */}
	{/* ================================================== */}
	<div className="travelling-offer-section">
		<div className="auto-container">
			<div className="row align-items-center">
				<div className="col-lg-4 col-md-6">
					<div className="travelling-title">
						<h2>book your next escape <br /> with travelik</h2>
					</div>
				</div>
				<div className="col-lg-5 col-md-6">
					<div className="travelling-offer">
						<h1>30% OFF</h1>
						<p>This Winter Season</p>
					</div>
				</div>
				<div className="col-lg-3 col-md-6">
					<div className="bokking-btn defult-btn">
						<a href="#">all destinations<svg width="16" height="12" viewBox="0 0 16 12" fill="none"
								xmlns="http://www.w3.org/2000/svg">
								<path fillRule="evenodd" clipRule="evenodd"
									d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
									fill="white" />
							</svg></a>
					</div>
				</div>

			</div>
		</div>
		<figure className="reveal travelling-img"><img src="/assets/images/main-home/travellling-img.png" alt="" /></figure>
	</div>
	{/* ================================================== */}
	{/* End Testimonial Section */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start Blog Section */}
	{/* ================================================== */}
	<div className="latest-blog-section">
		<div className="auto-container">
			<div className="row">
				<div className="col-lg-12">
					<div className="section-main-title text-center">
						<div className="section-title">
							<h1 className="text-effect text-white"><span>BLOG</span> read latest blog</h1>
							<h1 className="text-effect text-white">from our recent insights</h1>
						</div>
					</div>
				</div>
			</div>
			<div className="row fade-wrapper">
				<div className="col-xl-6 col-lg-6 col-md-12">
					<div className="single-blog-box wow fadeInUp">
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home/blog-img.png" alt="thumb" />
						</div>
						<div className="blog-content">
							<h1 className="blog-title"><Link href="/blog-details" data-cursor-text="View">How to Choose the
									Perfect Tour Package for Your Travel Style</Link></h1>
							<div className="blog-meta">
								<Link href="/blog-details">
									<svg width="16" height="15" viewBox="0 0 16 15" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M0.468054 11.2505H12.7186C12.8285 11.2505 12.9347 11.2121 13.0189 11.142C13.1366 11.0435 15.8207 8.73446 15.9843 3.75017H2.82747C2.66443 8.27456 0.19251 10.4012 0.166821 10.4224C0.0162208 10.5496 -0.039188 10.7575 0.0285651 10.9424C0.0958494 11.1269 0.271201 11.2505 0.468054 11.2505ZM15.5312 0.937542H13.1874V0.468771C13.1874 0.206259 12.9811 0 12.7186 0C12.4561 0 12.2498 0.206259 12.2498 0.468771V0.937542H9.8747V0.468771C9.8747 0.206259 9.66844 0 9.40593 0C9.14342 0 8.93716 0.206259 8.93716 0.468771V0.937542H6.5933V0.468771C6.5933 0.206259 6.38704 0 6.12453 0C5.86202 0 5.65576 0.206259 5.65576 0.468771V0.937542H3.3119C3.04939 0.937542 2.84313 1.1438 2.84313 1.40631V2.81263H16V1.40631C16 1.1438 15.7937 0.937542 15.5312 0.937542Z"
											fill="#0CB2DB" />
										<path
											d="M13.621 11.861C13.3665 12.073 13.0469 12.1883 12.7187 12.1883H2.84326V13.5946C2.84326 13.8538 3.05293 14.0634 3.31203 14.0634H15.5313C15.7904 14.0634 16.0001 13.8538 16.0001 13.5946V8.33984C15.0963 10.5572 13.8351 11.6818 13.621 11.861Z"
											fill="#0CB2DB" />
									</svg>18 Nov, 2026</Link>
								<p><svg width="17" height="16" viewBox="0 0 17 16" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M15.1875 0H1.6875C0.757125 0 0 0.757125 0 1.6875V10.6875C0 11.6179 0.757125 12.375 1.6875 12.375H3.375V15.1875C3.37518 15.2934 3.40522 15.3971 3.46167 15.4867C3.51813 15.5763 3.59871 15.6482 3.69415 15.694C3.7896 15.7399 3.89605 15.7579 4.00128 15.746C4.10651 15.7342 4.20626 15.6928 4.28906 15.6268L8.35369 12.375H15.1875C16.1179 12.375 16.875 11.6179 16.875 10.6875V1.6875C16.875 0.757125 16.1179 0 15.1875 0ZM8.4375 7.875H3.9375C3.78832 7.875 3.64524 7.81574 3.53975 7.71025C3.43426 7.60476 3.375 7.46168 3.375 7.3125C3.375 7.16332 3.43426 7.02024 3.53975 6.91475C3.64524 6.80926 3.78832 6.75 3.9375 6.75H8.4375C8.58668 6.75 8.72976 6.80926 8.83525 6.91475C8.94074 7.02024 9 7.16332 9 7.3125C9 7.46168 8.94074 7.60476 8.83525 7.71025C8.72976 7.81574 8.58668 7.875 8.4375 7.875ZM12.9375 5.625H3.9375C3.78832 5.625 3.64524 5.56574 3.53975 5.46025C3.43426 5.35476 3.375 5.21168 3.375 5.0625C3.375 4.91332 3.43426 4.77024 3.53975 4.66475C3.64524 4.55926 3.78832 4.5 3.9375 4.5H12.9375C13.0867 4.5 13.2298 4.55926 13.3352 4.66475C13.4407 4.77024 13.5 4.91332 13.5 5.0625C13.5 5.21168 13.4407 5.35476 13.3352 5.46025C13.2298 5.56574 13.0867 5.625 12.9375 5.625Z"
											fill="#0CB2DB" />
									</svg>02 Comments</p>
							</div>
							<div className="blog-btn defult-btn">
								<Link href="/blog-details">explore more<svg width="16" height="12" viewBox="0 0 16 12"
										fill="none" xmlns="http://www.w3.org/2000/svg">
										<path  fillRule="evenodd" clipRule="evenodd"
											d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
											fill="white" />
									</svg></Link>
							</div>
						</div>
					</div>
				</div>
				<div className="col-xl-6 col-lg-6 col-md-12">
					<div className="blog-single-box fadeInUp">
						<div className="blog-content">
							<h1 className="blog-title"><Link href="/blog-details" data-cursor-text="View">Budget-Friendly
									Travel Tips for Exploring
									More With Less</Link></h1>
							<div className="blog-meta">
								<Link href="/blog-details">
									<svg width="16" height="15" viewBox="0 0 16 15" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M0.468054 11.2505H12.7186C12.8285 11.2505 12.9347 11.2121 13.0189 11.142C13.1366 11.0435 15.8207 8.73446 15.9843 3.75017H2.82747C2.66443 8.27456 0.19251 10.4012 0.166821 10.4224C0.0162208 10.5496 -0.039188 10.7575 0.0285651 10.9424C0.0958494 11.1269 0.271201 11.2505 0.468054 11.2505ZM15.5312 0.937542H13.1874V0.468771C13.1874 0.206259 12.9811 0 12.7186 0C12.4561 0 12.2498 0.206259 12.2498 0.468771V0.937542H9.8747V0.468771C9.8747 0.206259 9.66844 0 9.40593 0C9.14342 0 8.93716 0.206259 8.93716 0.468771V0.937542H6.5933V0.468771C6.5933 0.206259 6.38704 0 6.12453 0C5.86202 0 5.65576 0.206259 5.65576 0.468771V0.937542H3.3119C3.04939 0.937542 2.84313 1.1438 2.84313 1.40631V2.81263H16V1.40631C16 1.1438 15.7937 0.937542 15.5312 0.937542Z"
											fill="#0CB2DB" />
										<path
											d="M13.621 11.861C13.3665 12.073 13.0469 12.1883 12.7187 12.1883H2.84326V13.5946C2.84326 13.8538 3.05293 14.0634 3.31203 14.0634H15.5313C15.7904 14.0634 16.0001 13.8538 16.0001 13.5946V8.33984C15.0963 10.5572 13.8351 11.6818 13.621 11.861Z"
											fill="#0CB2DB" />
									</svg>18 Nov, 2026</Link>
								<p><svg width="17" height="16" viewBox="0 0 17 16" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M15.1875 0H1.6875C0.757125 0 0 0.757125 0 1.6875V10.6875C0 11.6179 0.757125 12.375 1.6875 12.375H3.375V15.1875C3.37518 15.2934 3.40522 15.3971 3.46167 15.4867C3.51813 15.5763 3.59871 15.6482 3.69415 15.694C3.7896 15.7399 3.89605 15.7579 4.00128 15.746C4.10651 15.7342 4.20626 15.6928 4.28906 15.6268L8.35369 12.375H15.1875C16.1179 12.375 16.875 11.6179 16.875 10.6875V1.6875C16.875 0.757125 16.1179 0 15.1875 0ZM8.4375 7.875H3.9375C3.78832 7.875 3.64524 7.81574 3.53975 7.71025C3.43426 7.60476 3.375 7.46168 3.375 7.3125C3.375 7.16332 3.43426 7.02024 3.53975 6.91475C3.64524 6.80926 3.78832 6.75 3.9375 6.75H8.4375C8.58668 6.75 8.72976 6.80926 8.83525 6.91475C8.94074 7.02024 9 7.16332 9 7.3125C9 7.46168 8.94074 7.60476 8.83525 7.71025C8.72976 7.81574 8.58668 7.875 8.4375 7.875ZM12.9375 5.625H3.9375C3.78832 5.625 3.64524 5.56574 3.53975 5.46025C3.43426 5.35476 3.375 5.21168 3.375 5.0625C3.375 4.91332 3.43426 4.77024 3.53975 4.66475C3.64524 4.55926 3.78832 4.5 3.9375 4.5H12.9375C13.0867 4.5 13.2298 4.55926 13.3352 4.66475C13.4407 4.77024 13.5 4.91332 13.5 5.0625C13.5 5.21168 13.4407 5.35476 13.3352 5.46025C13.2298 5.56574 13.0867 5.625 12.9375 5.625Z"
											fill="#0CB2DB" />
									</svg>02 Comments</p>
							</div>
							<div className="blog-btn-right">
								<Link href="/blog-details">explore more<svg width="16" height="12" viewBox="0 0 16 12"
										fill="none" xmlns="http://www.w3.org/2000/svg">
										<path fillRule="evenodd" clipRule="evenodd"
											d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
											fill="#0CB2DB" />
									</svg>
								</Link>
							</div>
						</div>
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home/blog-img1.png" alt="thumb" />
						</div>

					</div>
					<div className="blog-single-box wow fadeInUp" data-wow-delay="300ms">
						<div className="blog-content">
							<h1 className="blog-title"><Link href="/blog-details" data-cursor-text="View">From Beaches to
									Mountains: Find Your
									Ideal Getaway</Link></h1>
							<div className="blog-meta">
								<Link href="/blog-details">
									<svg width="16" height="15" viewBox="0 0 16 15" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M0.468054 11.2505H12.7186C12.8285 11.2505 12.9347 11.2121 13.0189 11.142C13.1366 11.0435 15.8207 8.73446 15.9843 3.75017H2.82747C2.66443 8.27456 0.19251 10.4012 0.166821 10.4224C0.0162208 10.5496 -0.039188 10.7575 0.0285651 10.9424C0.0958494 11.1269 0.271201 11.2505 0.468054 11.2505ZM15.5312 0.937542H13.1874V0.468771C13.1874 0.206259 12.9811 0 12.7186 0C12.4561 0 12.2498 0.206259 12.2498 0.468771V0.937542H9.8747V0.468771C9.8747 0.206259 9.66844 0 9.40593 0C9.14342 0 8.93716 0.206259 8.93716 0.468771V0.937542H6.5933V0.468771C6.5933 0.206259 6.38704 0 6.12453 0C5.86202 0 5.65576 0.206259 5.65576 0.468771V0.937542H3.3119C3.04939 0.937542 2.84313 1.1438 2.84313 1.40631V2.81263H16V1.40631C16 1.1438 15.7937 0.937542 15.5312 0.937542Z"
											fill="#0CB2DB" />
										<path
											d="M13.621 11.861C13.3665 12.073 13.0469 12.1883 12.7187 12.1883H2.84326V13.5946C2.84326 13.8538 3.05293 14.0634 3.31203 14.0634H15.5313C15.7904 14.0634 16.0001 13.8538 16.0001 13.5946V8.33984C15.0963 10.5572 13.8351 11.6818 13.621 11.861Z"
											fill="#0CB2DB" />
									</svg>18 Nov, 2026</Link>
								<p><svg width="17" height="16" viewBox="0 0 17 16" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M15.1875 0H1.6875C0.757125 0 0 0.757125 0 1.6875V10.6875C0 11.6179 0.757125 12.375 1.6875 12.375H3.375V15.1875C3.37518 15.2934 3.40522 15.3971 3.46167 15.4867C3.51813 15.5763 3.59871 15.6482 3.69415 15.694C3.7896 15.7399 3.89605 15.7579 4.00128 15.746C4.10651 15.7342 4.20626 15.6928 4.28906 15.6268L8.35369 12.375H15.1875C16.1179 12.375 16.875 11.6179 16.875 10.6875V1.6875C16.875 0.757125 16.1179 0 15.1875 0ZM8.4375 7.875H3.9375C3.78832 7.875 3.64524 7.81574 3.53975 7.71025C3.43426 7.60476 3.375 7.46168 3.375 7.3125C3.375 7.16332 3.43426 7.02024 3.53975 6.91475C3.64524 6.80926 3.78832 6.75 3.9375 6.75H8.4375C8.58668 6.75 8.72976 6.80926 8.83525 6.91475C8.94074 7.02024 9 7.16332 9 7.3125C9 7.46168 8.94074 7.60476 8.83525 7.71025C8.72976 7.81574 8.58668 7.875 8.4375 7.875ZM12.9375 5.625H3.9375C3.78832 5.625 3.64524 5.56574 3.53975 5.46025C3.43426 5.35476 3.375 5.21168 3.375 5.0625C3.375 4.91332 3.43426 4.77024 3.53975 4.66475C3.64524 4.55926 3.78832 4.5 3.9375 4.5H12.9375C13.0867 4.5 13.2298 4.55926 13.3352 4.66475C13.4407 4.77024 13.5 4.91332 13.5 5.0625C13.5 5.21168 13.4407 5.35476 13.3352 5.46025C13.2298 5.56574 13.0867 5.625 12.9375 5.625Z"
											fill="#0CB2DB" />
									</svg>02 Comments</p>
							</div>
							<div className="blog-btn-right">
								<Link href="/blog-details">explore more<svg width="16" height="12" viewBox="0 0 16 12"
										fill="none" xmlns="http://www.w3.org/2000/svg">
										<path fillRule="evenodd" clipRule="evenodd"
											d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
											fill="#0CB2DB" />
									</svg>
								</Link>
							</div>
						</div>
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home/blog-img2.png" alt="thumb" />
						</div>

					</div>
					<div className="blog-single-box wow fadeInUp" data-wow-delay="600ms">
						<div className="blog-content">
							<h1 className="blog-title"><Link href="/blog-details" data-cursor-text="View">How to Make Your
									Trip Stress-Free From
									Start to Finish</Link></h1>
							<div className="blog-meta">
								<Link href="/blog-details">
									<svg width="16" height="15" viewBox="0 0 16 15" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M0.468054 11.2505H12.7186C12.8285 11.2505 12.9347 11.2121 13.0189 11.142C13.1366 11.0435 15.8207 8.73446 15.9843 3.75017H2.82747C2.66443 8.27456 0.19251 10.4012 0.166821 10.4224C0.0162208 10.5496 -0.039188 10.7575 0.0285651 10.9424C0.0958494 11.1269 0.271201 11.2505 0.468054 11.2505ZM15.5312 0.937542H13.1874V0.468771C13.1874 0.206259 12.9811 0 12.7186 0C12.4561 0 12.2498 0.206259 12.2498 0.468771V0.937542H9.8747V0.468771C9.8747 0.206259 9.66844 0 9.40593 0C9.14342 0 8.93716 0.206259 8.93716 0.468771V0.937542H6.5933V0.468771C6.5933 0.206259 6.38704 0 6.12453 0C5.86202 0 5.65576 0.206259 5.65576 0.468771V0.937542H3.3119C3.04939 0.937542 2.84313 1.1438 2.84313 1.40631V2.81263H16V1.40631C16 1.1438 15.7937 0.937542 15.5312 0.937542Z"
											fill="#0CB2DB" />
										<path
											d="M13.621 11.861C13.3665 12.073 13.0469 12.1883 12.7187 12.1883H2.84326V13.5946C2.84326 13.8538 3.05293 14.0634 3.31203 14.0634H15.5313C15.7904 14.0634 16.0001 13.8538 16.0001 13.5946V8.33984C15.0963 10.5572 13.8351 11.6818 13.621 11.861Z"
											fill="#0CB2DB" />
									</svg>18 Nov, 2026</Link>
								<p><svg width="17" height="16" viewBox="0 0 17 16" fill="none"
										xmlns="http://www.w3.org/2000/svg">
										<path
											d="M15.1875 0H1.6875C0.757125 0 0 0.757125 0 1.6875V10.6875C0 11.6179 0.757125 12.375 1.6875 12.375H3.375V15.1875C3.37518 15.2934 3.40522 15.3971 3.46167 15.4867C3.51813 15.5763 3.59871 15.6482 3.69415 15.694C3.7896 15.7399 3.89605 15.7579 4.00128 15.746C4.10651 15.7342 4.20626 15.6928 4.28906 15.6268L8.35369 12.375H15.1875C16.1179 12.375 16.875 11.6179 16.875 10.6875V1.6875C16.875 0.757125 16.1179 0 15.1875 0ZM8.4375 7.875H3.9375C3.78832 7.875 3.64524 7.81574 3.53975 7.71025C3.43426 7.60476 3.375 7.46168 3.375 7.3125C3.375 7.16332 3.43426 7.02024 3.53975 6.91475C3.64524 6.80926 3.78832 6.75 3.9375 6.75H8.4375C8.58668 6.75 8.72976 6.80926 8.83525 6.91475C8.94074 7.02024 9 7.16332 9 7.3125C9 7.46168 8.94074 7.60476 8.83525 7.71025C8.72976 7.81574 8.58668 7.875 8.4375 7.875ZM12.9375 5.625H3.9375C3.78832 5.625 3.64524 5.56574 3.53975 5.46025C3.43426 5.35476 3.375 5.21168 3.375 5.0625C3.375 4.91332 3.43426 4.77024 3.53975 4.66475C3.64524 4.55926 3.78832 4.5 3.9375 4.5H12.9375C13.0867 4.5 13.2298 4.55926 13.3352 4.66475C13.4407 4.77024 13.5 4.91332 13.5 5.0625C13.5 5.21168 13.4407 5.35476 13.3352 5.46025C13.2298 5.56574 13.0867 5.625 12.9375 5.625Z"
											fill="#0CB2DB" />
									</svg>02 Comments</p>
							</div>
							<div className="blog-btn-right">
								<Link href="/blog-details">explore more<svg width="16" height="12" viewBox="0 0 16 12"
										fill="none" xmlns="http://www.w3.org/2000/svg">
										<path fillRule="evenodd" clipRule="evenodd"
											d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
											fill="#0CB2DB" />
									</svg>
								</Link>
							</div>
						</div>
						<div className="blog-thumb reveal">
							<img src="/assets/images/main-home/blog-img3.png" alt="thumb" />
						</div>

					</div>
				</div>
			</div>
			<div className="row brand-warrper">
				<div className="swiper band-active">
					<div className="swiper-wrapper">
						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="brand-box">
									<div className="brand-thumb">
										<img src="/assets/images/main-home/brand-logo-dark.png" alt="brand img" />
									</div>
								</div>
							</div>
						</div>
						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="brand-box">
									<div className="brand-thumb">
										<img src="/assets/images/main-home/brand-logo2-dark.png" alt="brand img" />
									</div>
								</div>
							</div>
						</div>
						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="brand-box">
									<div className="brand-thumb">
										<img src="/assets/images/main-home/brand-logo3-dark.png" alt="brand img" />
									</div>
								</div>
							</div>
						</div>
						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="brand-box">
									<div className="brand-thumb">
										<img src="/assets/images/main-home/brand-logo4-dark.png" alt="brand img" />
									</div>
								</div>
							</div>
						</div>
						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="brand-box">
									<div className="brand-thumb">
										<img src="/assets/images/main-home/brand-logo5-dark.png" alt="brand img" />
									</div>
								</div>
							</div>
						</div>
						<div className="swiper-slide">
							<div className="col-lg-12">
								<div className="brand-box">
									<div className="brand-thumb">
										<img src="/assets/images/main-home/brand-logo3-dark.png" alt="brand img" />
									</div>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	{/* ================================================== */}
	{/* End Blog Section */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start main footer Section */}
	
    </>
  );
}
