'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import DatePicker from '@/components/DatePicker';
import PhoneLinks from '@/components/PhoneLinks';
import { enquiryEndpoint } from '@/content/agency';
import type { ContactContent } from '@/content/contact';
import { isEndpointConfigured, localToday, submitEnquiry, validateField } from '@/lib/enquiry';
import type { EnquiryField } from '@/lib/enquiry';

type FormContent = ContactContent['form'];
type Status =
  | { kind: 'idle' }
  | { kind: 'invalid' }
  | { kind: 'sending' }
  | { kind: 'unavailable' }
  | { kind: 'sent' }
  | { kind: 'failed' };

const ErrorIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 4.5v4.2M8 11v.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * Enquiry form for the Contact page. Fields, labels and messages come from `content/contact.ts`;
 * validation and submission live in `lib/enquiry.ts`. While `enquiryEndpoint` is empty nothing is
 * sent, stored or logged, and the visitor is told so.
 */
export default function ContactForm({ content }: { content: FormContent }) {
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [today, setToday] = useState<string | undefined>(undefined);
  const connected = isEndpointConfigured(enquiryEndpoint);
  const sending = status.kind === 'sending';

  // The earliest travel date is computed in the browser so the server and client markup match.
  useEffect(() => setToday(localToday()), []);

  // Move focus to the outcome panel so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (status.kind === 'unavailable' || status.kind === 'sent' || status.kind === 'failed') statusRef.current?.focus();
  }, [status]);

  const fieldId = (field: EnquiryField) => `${uid}-${field.name}`;
  const valueOf = (form: HTMLFormElement, field: EnquiryField) => {
    const element = form.elements.namedItem(field.name);
    return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element.value : '';
  };

  const check = (field: EnquiryField, value: string) => validateField(field, value, today);

  const setFieldError = (field: EnquiryField, message: string | null) =>
    setErrors((current) => {
      if (!message && !current[field.name]) return current;
      const next = { ...current };
      if (message) next[field.name] = message;
      else delete next[field.name];
      return next;
    });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const found: Record<string, string> = {};
    for (const field of content.fields) {
      const message = check(field, valueOf(form, field));
      if (message) found[field.name] = message;
    }
    setErrors(found);

    const firstInvalid = content.fields.find((field) => found[field.name]);
    if (firstInvalid) {
      setStatus({ kind: 'invalid' });
      document.getElementById(fieldId(firstInvalid))?.focus();
      return;
    }

    if (!connected) {
      setStatus({ kind: 'unavailable' });
      return;
    }

    setStatus({ kind: 'sending' });
    const result = await submitEnquiry(enquiryEndpoint, form);
    if (result === 'sent') {
      form.reset();
      setStatus({ kind: 'sent' });
    } else {
      setStatus({ kind: 'failed' });
    }
  };

  const phoneLink = <PhoneLinks separator=" or " />;
  const s = content.status;
  const panel =
    status.kind === 'invalid' ? { tone: 'warn', title: null, body: <>{s.invalid}</> }
    : status.kind === 'unavailable' ? { tone: 'info', title: s.unavailableTitle, body: <>{s.unavailableText} {phoneLink}.</> }
    : status.kind === 'sent' ? { tone: 'ok', title: s.sentTitle, body: <>{s.sentText}</> }
    : status.kind === 'failed' ? { tone: 'warn', title: s.failedTitle, body: <>{s.failedText} {phoneLink}.</> }
    : null;

  return (
    <form ref={formRef} className="rc-contact-form" onSubmit={onSubmit} noValidate aria-label={content.heading}>
      <div className="rc-contact-form__grid">
        {content.fields.map((field) => {
          const id = fieldId(field);
          const error = errors[field.name];
          const errorId = `${id}-error`;
          const common = {
            id,
            name: field.name,
            required: field.required,
            'aria-required': field.required ? true : undefined,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': error ? errorId : undefined,
            autoComplete: field.autoComplete,
            placeholder: field.placeholder,
            maxLength: field.maxLength,
            onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => setFieldError(field, check(field, event.currentTarget.value)),
            onChange: error ? (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setFieldError(field, check(field, event.currentTarget.value)) : undefined,
          };
          return (
            <div key={field.name} className={`rc-contact-field rc-contact-field--${field.width ?? 'full'}`}>
              <label htmlFor={id}>
                {field.label}
                {!field.required && <span className="rc-contact-field__optional"> optional</span>}
              </label>
              {field.type === 'date' ? (
                <DatePicker
                  id={id}
                  name={field.name}
                  label={field.label}
                  min={today}
                  placeholder={field.placeholder}
                  required={field.required}
                  invalid={!!error}
                  describedBy={error ? errorId : undefined}
                  onValueChange={error ? (value) => setFieldError(field, check(field, value)) : undefined}
                  onFieldBlur={(value) => setFieldError(field, check(field, value))}
                />
              ) : field.type === 'textarea' ? (
                <textarea {...common} rows={field.rows ?? 4} />
              ) : (
                <input
                  {...common}
                  type={field.type}
                  inputMode={field.inputMode}
                  min={field.min}
                  max={field.max}
                />
              )}
              {error && (
                <p id={errorId} className="rc-contact-field__error">
                  <ErrorIcon />
                  <span>{error}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!connected && (
        <p className="rc-contact-form__note">
          {content.offlineNote} {phoneLink}.
        </p>
      )}

      <div className="rc-contact-form__actions header-btn">
        {/* mousedown would blur the field first; the error message that appears can move the button and swallow the click. */}
        <button type="submit" disabled={sending} aria-busy={sending || undefined} onMouseDown={(event) => event.preventDefault()}>
          {sending ? content.sendingLabel : content.submitLabel}
          <svg width="16" height="12" viewBox="0 0 16 12" fill="none" aria-hidden="true" focusable="false">
            <path fillRule="evenodd" clipRule="evenodd" d="M14.96 4.9808C12.8146 4.9808 10.8592 3.0272 10.8592 0.88V0H9.0992V0.88C9.0992 2.44112 9.78384 3.90544 10.8583 4.9808H0V6.7408H10.8583C9.78384 7.81616 9.0992 9.28048 9.0992 10.8416V11.7216H10.8592V10.8416C10.8592 8.69528 12.8146 6.7408 14.96 6.7408H15.84V4.9808H14.96Z" fill="currentColor" />
          </svg>
        </button>
      </div>

      <div
        ref={statusRef}
        tabIndex={-1}
        className={`rc-contact-status${panel ? ` rc-contact-status--${panel.tone}` : ' rc-contact-status--empty'}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {panel && (
          <>
            {panel.title && <strong>{panel.title}</strong>}
            <span>{panel.body}</span>
          </>
        )}
      </div>
    </form>
  );
}
