'use client';
import type { FormEvent, ReactNode } from 'react';

export default function EnquiryForm({ children, id }: { children: ReactNode; id: string }) {
  const startContact = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams({ from: 'home' });
    for (const key of ['destination', 'arrive']) {
      const value = data.get(key);
      if (typeof value === 'string' && value.trim()) params.set(key, value.trim());
    }
    window.location.assign('/contact#send-enquiry?' + params.toString());
  };

  return (
    <form id={id} action="/contact#send-enquiry" method="get" onSubmit={startContact}>
      <input type="hidden" name="from" value="home" />
      {children}
    </form>
  );
}
