/**
 * Subtle, non-interactive white/ivory luxury travel ornaments placed in open
 * section margins. Pure inline SVG (zero extra network requests), strictly
 * `aria-hidden="true"` and `pointer-events: none`, animated with gentle scroll
 * parallax by `lib/scroll-animations.ts`.
 */

export type OrnamentVariant = 'compass' | 'routes' | 'contours';
export type OrnamentPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
export type OrnamentTone = 'light' | 'dark';

export default function EditorialOrnament({
  variant,
  position = 'top-right',
  tone = 'light',
  speed = 1,
}: {
  variant: OrnamentVariant;
  position?: OrnamentPosition;
  tone?: OrnamentTone;
  speed?: number;
}) {
  return (
    <span
      className={`rc-ornament rc-ornament--${variant} rc-ornament--${position} rc-ornament--${tone}`}
      data-rc-ornament={variant}
      data-ornament-speed={speed}
      aria-hidden="true"
    >
      {variant === 'compass' && (
        <svg viewBox="0 0 320 320" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="160" cy="160" r="144" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 7" />
          <circle cx="160" cy="160" r="112" stroke="currentColor" strokeWidth="0.75" />
          <circle cx="160" cy="160" r="64" stroke="currentColor" strokeWidth="0.65" strokeDasharray="2 5" />
          <line x1="160" y1="8" x2="160" y2="312" stroke="currentColor" strokeWidth="0.75" />
          <line x1="8" y1="160" x2="312" y2="160" stroke="currentColor" strokeWidth="0.75" />
          <line x1="56" y1="56" x2="264" y2="264" stroke="currentColor" strokeWidth="0.55" opacity="0.65" />
          <line x1="264" y1="56" x2="56" y2="264" stroke="currentColor" strokeWidth="0.55" opacity="0.65" />
          <path d="M160 44L172 148L276 160L172 172L160 276L148 172L44 160L148 148L160 44Z" stroke="currentColor" strokeWidth="0.95" />
          <circle cx="160" cy="160" r="5" fill="var(--rc-ornament-accent)" />
          <circle cx="160" cy="16" r="2.5" fill="var(--rc-ornament-accent)" />
          <circle cx="304" cy="160" r="2.5" fill="var(--rc-ornament-accent)" />
        </svg>
      )}

      {variant === 'routes' && (
        <svg viewBox="0 0 460 240" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M16 196C98 118 202 82 326 112C374 124 414 106 444 62"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="5 7"
          />
          <path
            d="M44 224C144 164 252 152 384 172C412 176 432 164 450 144"
            stroke="currentColor"
            strokeWidth="0.75"
            opacity="0.7"
          />
          <path
            d="M84 44C178 18 272 34 364 88"
            stroke="currentColor"
            strokeWidth="0.7"
            strokeDasharray="2 6"
            opacity="0.65"
          />
          <circle cx="16" cy="196" r="4" stroke="currentColor" strokeWidth="1" />
          <circle cx="16" cy="196" r="1.8" fill="var(--rc-ornament-accent)" />
          <circle cx="212" cy="100" r="3" fill="var(--rc-ornament-accent)" />
          <circle cx="364" cy="88" r="3.5" stroke="currentColor" strokeWidth="0.9" />
          <circle cx="444" cy="62" r="4.5" stroke="currentColor" strokeWidth="1" />
          <circle cx="444" cy="62" r="2" fill="var(--rc-ornament-accent)" />
        </svg>
      )}

      {variant === 'contours' && (
        <svg viewBox="0 0 420 260" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M-10 190C62 146 132 224 218 176C296 132 346 66 430 92"
            stroke="currentColor"
            strokeWidth="0.95"
          />
          <path
            d="M-10 154C74 112 144 190 226 142C302 98 352 36 430 60"
            stroke="currentColor"
            strokeWidth="0.8"
            opacity="0.8"
          />
          <path
            d="M-10 118C84 82 156 154 234 108C306 66 356 14 430 32"
            stroke="currentColor"
            strokeWidth="0.65"
            opacity="0.6"
          />
          <path
            d="M-10 226C52 184 124 256 212 210C292 168 342 104 430 128"
            stroke="currentColor"
            strokeWidth="0.7"
            strokeDasharray="4 6"
            opacity="0.7"
          />
          <circle cx="218" cy="176" r="3" fill="var(--rc-ornament-accent)" />
          <circle cx="326" cy="96" r="2.2" fill="var(--rc-ornament-accent)" />
        </svg>
      )}
    </span>
  );
}
