import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { agency } from '@/content/agency';

/**
 * Every agency phone number (content/agency.ts `phones`) as a `tel:` link, joined by `separator`.
 * Use this wherever the phone number is shown so all numbers always appear together.
 */
export default function PhoneLinks({ separator = ' / ', onClick }: { separator?: ReactNode; onClick?: () => void }) {
  return (
    <>
      {agency.phones.map((phone, index) => (
        <Fragment key={phone.href}>
          {index > 0 && separator}
          <a href={phone.href} onClick={onClick}>
            {phone.display}
          </a>
        </Fragment>
      ))}
    </>
  );
}
