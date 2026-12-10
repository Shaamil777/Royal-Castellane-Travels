import { getPublicHomeView } from '@/lib/cms/public-content';

import Link from 'next/link';
// Snapshot-driven homepage (Server Component)
// Content loaded from active snapshot with static fallback
import HomeAbout from '@/components/HomeAbout';
import HomeBooking from '@/components/HomeBooking';
import HomeDestinations from '@/components/HomeDestinations';
import HomeGallery from '@/components/HomeGallery';
import HomePromo from '@/components/HomePromo';
import HeroVideo from '@/components/HeroVideo';
import HomeTeam from '@/components/HomeTeam';
import Leadership from '@/components/Leadership';
// Leadership loaded from active snapshot with static fallback
import HomeTestimonials from '@/components/HomeTestimonials';

export default async function Home() {
  const {
    home: homeContent,
    hero: heroContent,
    leadership: leadershipContent,
    team: homepageTeam,
    testimonials: homepageTestimonials,
    flags: homepageFlags,
    media: homepageMedia,
    samplePackages: sampleHomePackages,
  } = await getPublicHomeView();
  return (
    <>
      
	{/* ================================================== */}
	{/* Start Travelik Hero section one */}
	{/* ================================================== */}
	<HeroVideo
		eyebrow={heroContent.eyebrow}
		lead={heroContent.lead}
		ctaLabel={heroContent.ctaLabel}
		ctaHref={heroContent.ctaHref}
		poster={heroContent.poster}
		videoSources={heroContent.videoSources}
		videoEnabled={heroContent.videoEnabled}
		rating={heroContent.rating}
		reviewCount={heroContent.reviewCount}
	/>
	{/* ================================================== */}
	{/* End Travelik Hero section one */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start Destination  Section */}
	{/* ================================================== */}
	{homeContent.sections.destinations && (
	<HomeDestinations content={homeContent.destinations}>
		{homeContent.sections.booking && <HomeBooking content={homeContent.booking} />}
	</HomeDestinations>
	)}
	{/* ================================================== */}
	{/* End Destination  Section */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start about-section-one */}
	{/* ================================================== */}
	{homeContent.sections.about && <HomeAbout content={homeContent.about} />}
	{/* ================================================== */}
	{/* end about-section-one */}
	{/* ================================================== */}

	{homepageFlags.showSamplePackages && (
	<>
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
									<div className="populer-country text-center">{sampleHomePackages[0].location}</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src={homepageMedia.package1} alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">{sampleHomePackages[0].name}</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="var(--color-gold)" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="var(--color-gold)" />
													</g>
													<defs>
														<clipPath id="clip0_30_21">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												{sampleHomePackages[0].region}</span>
										</div>
										<div className="populer-price">
											<h2>Sample package</h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn wow fadeInUp">
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="var(--color-gold)" />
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
									<div className="populer-country text-center">{sampleHomePackages[1].location}</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src={homepageMedia.package2} alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">{sampleHomePackages[1].name}</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="var(--color-gold)" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="var(--color-gold)" />
													</g>
													<defs>
														<clipPath id="clip0_30_22">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												{sampleHomePackages[1].region}</span>
										</div>
										<div className="populer-price">
											<h2>Sample package</h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn wow fadeInUp">
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="var(--color-gold)" />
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
									<div className="populer-country text-center">{sampleHomePackages[2].location}</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src={homepageMedia.package3} alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">{sampleHomePackages[2].name}</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="var(--color-gold)" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="var(--color-gold)" />
													</g>
													<defs>
														<clipPath id="clip0_30_23">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												{sampleHomePackages[2].region}</span>
										</div>
										<div className="populer-price">
											<h2>Sample package</h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn wow fadeInUp">
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="var(--color-gold)" />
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
									<div className="populer-country text-center">{sampleHomePackages[3].location}</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src={homepageMedia.package4} alt="about-thumb" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">{sampleHomePackages[3].name}</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="var(--color-gold)" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="var(--color-gold)" />
													</g>
													<defs>
														<clipPath id="clip0_30_24">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												{sampleHomePackages[3].region}</span>
										</div>
										<div className="populer-price">
											<h2>Sample package</h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn wow fadeInUp">
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="var(--color-gold)" />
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
									<div className="populer-country text-center">{sampleHomePackages[0].location}</div>
									<div className="populer-thumb">
										<figure className="reveal image-anime"><img src={homepageMedia.package1} alt="Kerala tea estate" />
										</figure>
									</div>
									<div className="populer-contnet">
										<h1 className="popular-title">{sampleHomePackages[0].name}</h1>
										<div className="populer-list">
											<span><svg width="20" height="20" viewBox="0 0 20 20" fill="none"
													xmlns="http://www.w3.org/2000/svg">
													<g clipPath="url(#clip0_30_21)">
														<path
															d="M10 0C6.7 0 4 2.7 4 6C4 9.3 10 17 10 17C10 17 16 9.3 16 6C16 2.7 13.3 0 10 0ZM10 8C8.9 8 8 7.1 8 6C8 4.9 8.9 4 10 4C11.1 4 12 4.9 12 6C12 7.1 11.1 8 10 8Z"
															fill="var(--color-gold)" />
														<path
															d="M16.3 11.1C16 11.7 15.7 12.3 15.3 12.9C17 13.5 18 14.3 18 15C18 16.2 14.8 18 10 18C5.2 18 2 16.2 2 15C2 14.3 3 13.5 4.7 12.8C4.3 12.2 4 11.6 3.7 11C1.4 12 0 13.4 0 15C0 17.8 4.2 20 9.8 20C14.8 20 20 18.3 20 15C20 13.4 18.6 12 16.3 11.1Z"
															fill="var(--color-gold)" />
													</g>
													<defs>
														<clipPath id="clip0_30_25">
															<rect width="20" height="20" fill="white" />
														</clipPath>
													</defs>
												</svg>
												{sampleHomePackages[0].region}</span>
										</div>
										<div className="populer-price">
											<h2>Sample package</h2>
										</div>
										<div className="populer-btn-and-days">
											<div className="populer-btn wow fadeInUp">
												<Link href="/tour-list">explore more<svg width="16" height="12" viewBox="0 0 16 12"
														fill="none" xmlns="http://www.w3.org/2000/svg">
														<path fillRule="evenodd" clipRule="evenodd"
															d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z"
															fill="var(--color-gold)" />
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
	</>)}

	{/* ================================================== */}
	{/* Start Galary Section */}
	{/* ================================================== */}
	{homeContent.sections.gallery && <HomeGallery content={homeContent.gallery} />}
	{/* ================================================== */}
	{/* End Galary Section */}
	{/* ================================================== */}


	{homeContent.sections.leadership && <Leadership content={leadershipContent} variant="home" />}
	{/* ================================================== */}
	{/* Start Team Section */}
	{/* ================================================== */}
	<HomeTeam members={homepageTeam} />
	{/* ================================================== */}
	{/* End Team Section */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start Testimonial Section */}
	{/* ================================================== */}
	{homeContent.sections.rating && <HomeTestimonials testimonials={homepageTestimonials} rating={homeContent.rating} />}
	{/* ================================================== */}
	{/* End Testimonial Section */}
	{/* ================================================== */}


	{/* ================================================== */}
	{/* Start Testimonial Section */}
	{/* ================================================== */}
	{homeContent.sections.promo && <HomePromo content={homeContent.promo} />}
	{/* ================================================== */}
	{/* End Testimonial Section */}
	{/* ================================================== */}

	{/* ================================================== */}
	{/* Start main footer Section */}
	
    </>
  );
}
