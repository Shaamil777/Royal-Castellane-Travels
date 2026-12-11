'use client';

import type { TeamMember } from '@/content/agency';
import ResilientImage from './ResilientImage';

const WOW_DELAYS = [undefined, '300ms', '400ms', '600ms'] as const;

/** Homepage team section. Renders nothing until there are real, approved team profiles. */
export default function HomeTeam({ members }: { members: readonly TeamMember[] }) {
  if (members.length === 0) return null;

  return (
    <div className="team-sectoin">
      <div className="auto-container">
        <div className="row">
          <div className="col-lg-12 pb-60">
            <div className="section-main-title text-center">
              <div className="section-title">
                <h1 className="text-effect text-white"><span>guide</span> Discover the expert</h1>
                <h1 className="text-effect text-white">Leading through nature &amp; adventure</h1>
              </div>
            </div>
          </div>
        </div>
        <div className="row advance-wrap">
          {members.slice(0, 4).map((member, index) => (
            <div key={member.name} className="col-xl-3 col-lg-4 col-md-6 advance-item">
              <div className="team-single-box wow fadeInUp" data-wow-delay={WOW_DELAYS[index]}>
                <div className="team-thumb">
                  <figure><ResilientImage src={member.image} alt={member.imageAlt} /></figure>
                  {member.socialLinks && member.socialLinks.length > 0 && (
                    <ul className="team-social">
                      {member.socialLinks.map(({ href, label, iconClass }) => (
                        <li key={href}><a href={href} aria-label={label}><i className={iconClass}></i></a></li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="team-content">
                  <h1 className="team-name">{member.name}</h1>
                  <p className="team-bio">{member.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
