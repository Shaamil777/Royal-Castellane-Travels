import type { ReactNode } from 'react';
import type { SectionHeadingContent } from '@/content/home';

/** Section title: a small outlined label followed by one or more heading lines. */
export default function SectionHeading({ heading, children }: { heading: SectionHeadingContent; children?: ReactNode }) {
  const [first, ...rest] = heading.lines;
  return (
    <div className="section-main-title">
      <div className="section-title">
        <h1 className="text-effect text-white"><span>{heading.eyebrow}</span> {first}</h1>
        {rest.map((line) => (
          <h1 key={line} className="text-effect text-white">{line}</h1>
        ))}
      </div>
      {children}
    </div>
  );
}
