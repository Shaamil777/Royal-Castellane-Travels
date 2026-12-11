import PhoneLinks from '@/components/PhoneLinks';
import type { homeContent } from '@/content/home';
import EnquiryForm from '@/components/EnquiryForm';
import DatePicker from '@/components/DatePicker';

type BookingContent = typeof homeContent.booking;

/** Destination and date enquiry card. Text comes from `homeContent.booking`. */
export default function HomeBooking({ content }: { content: BookingContent }) {
  return (
    <div className="row">
      <div className="col-lg-12">
        <div className="travel-boking wow fadeInUp">
        <EnquiryForm id="dreamit-form">
        <div className="add-bg active" id="travel">
        <div className="booking-box ">
        <div className="bokking-main-card">
        <h1 className="bokking-title"><svg width="15" height="21" viewBox="0 0 15 21"
        fill="none" xmlns="http://www.w3.org/2000/svg">
        <path fillRule="evenodd" clipRule="evenodd"
        d="M7.3125 0C3.27925 0 0 3.3085 0 7.38942C0 8.77175 0.608833 10.4867 1.495 12.1973C3.44608 15.964 6.69608 19.7578 6.69608 19.7578C6.77236 19.8467 6.86693 19.918 6.97333 19.9668C7.07972 20.0157 7.19542 20.041 7.3125 20.041C7.42958 20.041 7.54528 20.0157 7.65167 19.9668C7.75807 19.918 7.85264 19.8467 7.92892 19.7578C7.92892 19.7578 11.1789 15.964 13.13 12.1973C14.0162 10.4867 14.625 8.77175 14.625 7.38942C14.625 3.3085 11.3458 0 7.3125 0ZM7.3125 4.33333C6.53628 4.35427 5.79889 4.67733 5.25728 5.23375C4.71566 5.79017 4.4126 6.536 4.4126 7.3125C4.4126 8.089 4.71566 8.83484 5.25728 9.39125C5.79889 9.94767 6.53628 10.2707 7.3125 10.2917C8.08872 10.2707 8.82611 9.94767 9.36772 9.39125C9.90934 8.83484 10.2124 8.089 10.2124 7.3125C10.2124 6.536 9.90934 5.79017 9.36772 5.23375C8.82611 4.67733 8.08872 4.35427 7.3125 4.33333Z"
        fill="var(--color-gold)" />
        </svg>
        {content.destinationLabel}</h1>
        <div className="booking-input-box">
        <input type="text" id="enquiry-destination" name="destination" maxLength={120} placeholder={content.destinationPlaceholder} autoComplete="off" aria-label={content.destinationLabel} />
        </div>
        </div>
        <div className="bokking-main-card">
        <h1 className="bokking-title">
        <svg width="20" height="18" viewBox="0 0 20 18" fill="none"
        xmlns="http://www.w3.org/2000/svg">
        <path
        d="M0.585067 14.0631H15.8983C16.0356 14.0631 16.1683 14.0151 16.2736 13.9275C16.4207 13.8043 19.7758 10.9181 19.9804 4.68771H3.53434C3.33054 10.3432 0.240637 13.0014 0.208527 13.028C0.020276 13.187 -0.0489849 13.4469 0.0357064 13.678C0.119812 13.9086 0.339001 14.0631 0.585067 14.0631ZM19.414 1.17193H16.4842V0.585964C16.4842 0.257824 16.2264 0 15.8982 0C15.5701 0 15.3123 0.257824 15.3123 0.585964V1.17193H12.3434V0.585964C12.3434 0.257824 12.0855 0 11.7574 0C11.4293 0 11.1714 0.257824 11.1714 0.585964V1.17193H8.24162V0.585964C8.24162 0.257824 7.9838 0 7.65566 0C7.32752 0 7.06969 0.257824 7.06969 0.585964V1.17193H4.13988C3.81174 1.17193 3.55391 1.42975 3.55391 1.75789V3.51578H20V1.75789C20 1.42975 19.7421 1.17193 19.414 1.17193Z"
        fill="var(--color-gold)" />
        <path
        d="M17.0259 14.8259C16.7077 15.0908 16.3083 15.235 15.898 15.235H3.55371V16.9929C3.55371 17.3168 3.81579 17.5789 4.13967 17.5789H19.4138C19.7377 17.5789 19.9998 17.3168 19.9998 16.9929V10.4244C18.87 13.1961 17.2935 14.6019 17.0259 14.8259Z"
        fill="var(--color-gold)" />
        </svg>
        {content.dateLabel}
        </h1>
        <div className="booking-input-box">
        <DatePicker id="arrive1" name="arrive" label={content.dateLabel} />
        </div>
        </div>

        <div className="booking-button">
        <button type="submit">{content.submitLabel} <i className="fa-solid fa-arrow-right"></i></button>
        </div>
        </div>
        </div>
        </EnquiryForm>
        <p className="rc-booking-note">{content.note}{' '}<PhoneLinks separator=" or " />.</p>
        </div>
      </div>
    </div>
  );
}
