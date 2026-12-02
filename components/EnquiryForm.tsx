'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FormEvent, FormHTMLAttributes } from 'react';
import PhoneLinks from '@/components/PhoneLinks';
import { enquiryEndpoint } from '@/content/agency';
import { isEndpointConfigured, submitEnquiry } from '@/lib/enquiry';
type Notice = { tone: 'info' | 'success' | 'error'; text: string };
type EnquiryFormProps = Omit<FormHTMLAttributes<HTMLFormElement>, 'action' | 'method' | 'onSubmit'> & {
  /** Shown when no form service is connected yet. */
  unavailableMessage?: string;
};
const DEFAULT_UNAVAILABLE = 'Online enquiries are not available yet, so nothing was sent.';
/**
 * Drop-in replacement for the template's <form>. Native validation still runs first.
 * Until `enquiryEndpoint` (content/agency.ts) is set, nothing leaves the browser and the
 * visitor is told so. Once an endpoint is set, the form posts to it with fetch.
 */
export default function EnquiryForm({ children, unavailableMessage = DEFAULT_UNAVAILABLE, ...formProps }: EnquiryFormProps) {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 12000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!isEndpointConfigured(enquiryEndpoint)) {
      setNotice({ tone: 'info', text: unavailableMessage });
      return;
    }
    const result = await submitEnquiry(enquiryEndpoint, form);
    if (result === 'sent') {
      form.reset();
      setNotice({ tone: 'success', text: 'Thank you. Your message has been sent.' });
    } else {
      setNotice({ tone: 'error', text: 'Your message could not be sent.' });
    }
  };
  return (
    <>
      <form {...formProps} onSubmit={onSubmit}>
        {children}
      </form>
      {notice && createPortal(
        <div className={`enquiry-notice enquiry-notice--${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>
          <p>
            {notice.text}{' '}
            {notice.tone !== 'success' && (
              <>
                Please call <PhoneLinks separator=" or " />.
              </>
            )}
          </p>
          <button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)}>
            &times;
          </button>
        </div>,
        document.body
      )}
    </>
  );
}
