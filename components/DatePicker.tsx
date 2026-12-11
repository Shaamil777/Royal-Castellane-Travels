'use client';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { KeyboardEvent } from 'react';
import { localToday } from '@/lib/enquiry';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Three-letter display labels for weekday column headers. */
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const EXIT_MS = 180;
/** Minimum gap between the popup and the viewport edge, and between the popup bottom of the field. */
const EDGE = 8;
const GAP = 8;
const MIN_WIDTH = 312;
const MAX_WIDTH = 352;
type Ymd = { y: number; m: number; d: number };
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = ({ y, m, d }: Ymd) => `${y}-${pad(m + 1)}-${pad(d)}`;
/** Parses YYYY-MM-DD. Returns null for anything else, including impossible dates. */
const parseIso = (iso: string | undefined): Ymd | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!match) return null;
  const value = { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]) };
  const check = new Date(value.y, value.m, value.d);
  return check.getFullYear() === value.y && check.getMonth() === value.m && check.getDate() === value.d ? value : null;
};
/** Moves by whole days or months using the local calendar, never by milliseconds. */
const shiftDays = ({ y, m, d }: Ymd, days: number): Ymd => {
  const next = new Date(y, m, d + days);
  return { y: next.getFullYear(), m: next.getMonth(), d: next.getDate() };
};
const shiftMonths = ({ y, m, d }: Ymd, months: number): Ymd => {
  const first = new Date(y, m + months, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return { y: first.getFullYear(), m: first.getMonth(), d: Math.min(d, last) };
};
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const formatDisplay = (iso: string) => {
  const v = parseIso(iso);
  return v ? `${v.d} ${MONTHS[v.m]} ${v.y}` : '';
};
const formatLong = (v: Ymd) => `${WEEKDAYS[new Date(v.y, v.m, v.d).getDay()]}, ${v.d} ${MONTHS[v.m]} ${v.y}`;
const CalendarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
);
const Chevron = ({ dir }: { dir: 'prev' | 'next' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);
export type DatePickerProps = {
  id: string;
  /** Name of the hidden input that carries the YYYY-MM-DD value, so FormData and form lookups work as with a native date input. */
  name: string;
  /** Accessible name of the field (and of the dialog). */
  label: string;
  /** Earliest selectable date, YYYY-MM-DD. Earlier days are shown muted and cannot be chosen. */
  min?: string;
  placeholder?: string;
  initialValue?: string;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  /** Called with the new YYYY-MM-DD value (or '') when the visitor changes it. */
  onValueChange?: (value: string) => void;
  /** Called with the current value when focus leaves the whole control. */
  onFieldBlur?: (value: string) => void;
};
/**
 * Royal Castellane calendar that replaces the browser's native date popup.
 * The visible field is a read-only text input showing "5 March 2026"; a hidden input named `name`
 * holds the YYYY-MM-DD value, which is what forms, FormData and validation read.
 *
 * The popup is portalled to <body> and positioned with `position: fixed`, so no ancestor
 * overflow, transform or stacking context can clip or trap it, and opening/closing never
 * shifts the page layout.
 */
export default function DatePicker({ id, name, label, min, initialValue = '', placeholder = 'Select a date', required, invalid, describedBy, onValueChange, onFieldBlur }: DatePickerProps) {
  const uid = useId();
  const popupId = `${uid}-popup`;
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const exitTimer = useRef<number | undefined>(undefined);
  const valueRef = useRef('');
  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<{ y: number; m: number }>({ y: 2000, m: 0 });
  const [focusDay, setFocusDay] = useState<Ymd | null>(null);
  const [today, setToday] = useState('');
  const moveFocus = useRef(false);
  valueRef.current = value;
  const minYmd = parseIso(min);
  const minIso = minYmd ? toIso(minYmd) : '';
  const isDisabled = (iso: string) => !!minIso && iso < minIso;
  const clearExitTimer = () => window.clearTimeout(exitTimer.current);
  useEffect(() => clearExitTimer, []);
  // The popup lives in a portal, so 'inside the control' means inside the root element
  // OR inside the floating popup itself.
  const within = useCallback((node: Node | null) => {
    return !!node && (!!rootRef.current?.contains(node) || !!popupRef.current?.contains(node));
  }, []);
  /**
   * Positions the portalled popup using `position:fixed` coordinates so it stays
   * fully inside the viewport regardless of ancestor overflow, transforms, or stacking contexts.
   * Runs on mount, on month change, on resize and on scroll.
   */
  const position = useCallback(() => {
    const popup = popupRef.current;
    const field = fieldRef.current;
    if (!popup || !field) return;
    const box = field.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    // Width: at least as wide as the field, clamped to MIN/MAX and to the viewport.
    const width = Math.min(Math.max(box.width, MIN_WIDTH), MAX_WIDTH, vw - 2 * EDGE);
    // Left edge: prefer aligning with the field, but clamp so the popup never bleeds off screen.
    const left = Math.min(Math.max(box.left, EDGE), vw - width - EDGE);
    popup.style.width = `${width}px`;
    popup.style.left = `${left}px`;
    popup.style.maxHeight = '';
    const height = popup.offsetHeight;
    // Estimate the popup height for a 6-week month (the tallest possible) so the popup does not
    // flip between above/below when the visitor pages through months.
    const rowEls = popup.querySelectorAll('tbody tr');
    const rowHeight = rowEls[0]?.getBoundingClientRect().height ?? 0;
    const extraRows = Math.max(0, 6 - rowEls.length);
    const tallest = height + extraRows * rowHeight;
    const spaceBelow = vh - box.bottom - GAP - EDGE;
    const spaceAbove = box.top - GAP - EDGE;
    let top: number;
    let side: 'bottom' | 'top';
    if (tallest <= spaceBelow) {
      // Fits below — preferred placement.
      side = 'bottom';
      top = box.bottom + GAP;
    } else if (tallest <= spaceAbove) {
      // Fits above.
      side = 'top';
      top = box.top - GAP - height;
    } else {
      // Neither side fits the tallest possible month.
      // Pick the roomier side, then constrain/scroll.
      side = spaceBelow >= spaceAbove ? 'bottom' : 'top';
      const room = vh - 2 * EDGE;
      if (height > room) {
        popup.style.maxHeight = `${room}px`;
        top = EDGE;
      } else {
        const naive = side === 'bottom' ? box.bottom + GAP : box.top - GAP - height;
        top = Math.min(Math.max(naive, EDGE), vh - height - EDGE);
      }
    }
    popup.style.top = `${top}px`;
    popup.dataset.placement = side;
  }, []);

  useLayoutEffect(() => {
    if (mounted) position();
  }, [mounted, view, position]);

  useEffect(() => {
    if (!mounted) return;
    let frame = 0;
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(position);
    };
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      viewport?.removeEventListener('resize', schedule);
    };
  }, [mounted, position]);

  const openPopup = useCallback(() => {
    clearExitTimer();
    const now = localToday();
    const start = parseIso(valueRef.current) ?? (minIso && minIso > now ? parseIso(minIso) : null) ?? parseIso(now)!;
    setToday(now);
    setView({ y: start.y, m: start.m });
    setFocusDay(start);
    moveFocus.current = true;
    setMounted(true);
    setOpen(true);
  }, [minIso]);
  const closePopup = useCallback((returnFocus: boolean) => {
    if (returnFocus) fieldRef.current?.focus();
    setOpen(false);
    clearExitTimer();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) setMounted(false);
    else exitTimer.current = window.setTimeout(() => setMounted(false), EXIT_MS);
  }, []);
  const commit = useCallback((next: string) => {
    setValue(next);
    valueRef.current = next;
    onValueChange?.(next);
  }, [onValueChange]);

  // Move focus onto the day grid after opening, and keep it on the day being navigated.
  useEffect(() => {
    if (!open || !moveFocus.current || !focusDay) return;
    const target = popupRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${toIso(focusDay)}"]`);
    if (target) {
      target.focus({ preventScroll: true });
      moveFocus.current = false;
    }
  }, [open, focusDay, view]);

  // Close on a press outside the control. Pointer events cover mouse, pen and touch.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!within(event.target as Node)) closePopup(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, closePopup, within]);

  // form.reset() does not touch hidden inputs, so clear our state when the form resets.
  useEffect(() => {
    const form = hiddenRef.current?.form;
    if (!form) return;
    const onReset = () => {
      setValue('');
      valueRef.current = '';
      setOpen(false);
      setMounted(false);
    };
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, []);
  const onRootBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && within(event.relatedTarget)) return;
    // relatedTarget is null when focus goes to the page background or another window; treat a real
    // focus move away as leaving. A click inside the popup on non-focusable padding is handled by pointerdown.
    if (event.relatedTarget === null && document.hasFocus() && within(document.activeElement)) return;
    if (open) closePopup(false);
    onFieldBlur?.(valueRef.current);
  };
  const goTo = (target: Ymd) => {
    let next = target;
    if (minYmd && toIso(next) < minIso) next = minYmd;
    moveFocus.current = true;
    setFocusDay(next);
    setView({ y: next.y, m: next.m });
  };
  const onFieldKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) openPopup();
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      if (valueRef.current) commit('');
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      closePopup(false);
    }
  };
  const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const current = focusDay;
    if (!current) return;
    const steps: Record<string, () => Ymd> = {
      ArrowLeft: () => shiftDays(current, -1),
      ArrowRight: () => shiftDays(current, 1),
      ArrowUp: () => shiftDays(current, -7),
      ArrowDown: () => shiftDays(current, 7),
      Home: () => shiftDays(current, -new Date(current.y, current.m, current.d).getDay()),
      End: () => shiftDays(current, 6 - new Date(current.y, current.m, current.d).getDay()),
      PageUp: () => shiftMonths(current, event.shiftKey ? -12 : -1),
      PageDown: () => shiftMonths(current, event.shiftKey ? 12 : 1),
    };
    const step = steps[event.key];
    if (step) {
      event.preventDefault();
      goTo(step());
    }
  };
  const onPopupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closePopup(true);
    }
  };
  const choose = (v: Ymd) => {
    const iso = toIso(v);
    if (isDisabled(iso)) return;
    commit(iso);
    closePopup(true);
  };
  const monthStart = new Date(view.y, view.m, 1).getDay();
  const total = daysInMonth(view.y, view.m);
  const cells: (Ymd | null)[] = [];
  for (let i = 0; i < monthStart; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push({ y: view.y, m: view.m, d });
  while (cells.length % 7) cells.push(null);
  const weeks: (Ymd | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  const prevMonthEnd = shiftDays({ y: view.y, m: view.m, d: 1 }, -1);
  const prevBlocked = !!minIso && toIso(prevMonthEnd) < minIso;
  const gridFocus = focusDay && focusDay.y === view.y && focusDay.m === view.m ? focusDay.d : 1;
  const heading = `${MONTHS[view.m]} ${view.y}`;
  const stepMonth = (delta: number) => {
    const moved = shiftMonths({ y: view.y, m: view.m, d: gridFocus }, delta);
    setView({ y: moved.y, m: moved.m });
    setFocusDay(moved);
  };
  const popup = mounted ? (
    <div
      ref={popupRef}
      id={popupId}
      role="dialog"
      aria-label={`Choose ${label.toLowerCase()}`}
      className="rc-datepicker__popup"
      data-state={open ? 'open' : 'closed'}
      onKeyDown={onPopupKeyDown}
    >
      <div className="rc-datepicker__header">
        <button type="button" className="rc-datepicker__nav" aria-label="Previous month" aria-disabled={prevBlocked || undefined} onClick={() => !prevBlocked && stepMonth(-1)}>
          <Chevron dir="prev" />
        </button>
        <div className="rc-datepicker__title" aria-live="polite">{heading}</div>
        <button type="button" className="rc-datepicker__nav" aria-label="Next month" onClick={() => stepMonth(1)}>
          <Chevron dir="next" />
        </button>
      </div>
      <table className="rc-datepicker__grid" role="grid" aria-label={heading} onKeyDown={onGridKeyDown}>
        <thead>
          <tr>
            {WEEKDAYS.map((day, i) => (
              <th key={day} scope="col" abbr={day}>{WEEKDAY_SHORT[i]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((cell, c) => {
                if (!cell) return <td key={c} role="presentation" />;
                const iso = toIso(cell);
                const disabled = isDisabled(iso);
                const selected = iso === value;
                return (
                  <td key={c} role="gridcell" aria-selected={selected || undefined}>
                    <button
                      type="button"
                      data-iso={iso}
                      className="rc-datepicker__day"
                      data-today={iso === today || undefined}
                      data-selected={selected || undefined}
                      aria-disabled={disabled || undefined}
                      aria-current={iso === today ? 'date' : undefined}
                      aria-label={formatLong(cell) + (disabled ? ', unavailable' : '')}
                      tabIndex={cell.d === gridFocus ? 0 : -1}
                      onFocus={() => setFocusDay(cell)}
                      onClick={() => choose(cell)}
                    >
                      {cell.d}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="rc-datepicker__footer">
        <button
          type="button"
          onClick={() => {
            const now = parseIso(localToday())!;
            if (isDisabled(toIso(now))) return;
            choose(now);
          }}
          disabled={isDisabled(localToday())}
        >
          Today
        </button>
        <button type="button" onClick={() => { commit(''); closePopup(true); }} disabled={!value}>
          Clear
        </button>
      </div>
    </div>
  ) : null;
  return (
    <div ref={rootRef} className="rc-datepicker" onBlur={onRootBlur}>
      <input
        ref={fieldRef}
        id={id}
        type="text"
        readOnly
        className="rc-datepicker__field"
        value={value ? formatDisplay(value) : ''}
        placeholder={placeholder}
        aria-label={label}
        aria-required={required ? true : undefined}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={mounted ? popupId : undefined}
        autoComplete="off"
        onClick={() => (open ? closePopup(false) : openPopup())}
        onKeyDown={onFieldKeyDown}
      />
      <input ref={hiddenRef} type="hidden" name={name} value={value} />
      <button
        type="button"
        className="rc-datepicker__trigger"
        tabIndex={-1}
        aria-label={`${open ? 'Close' : 'Open'} calendar for ${label}`}
        onClick={() => (open ? closePopup(false) : (fieldRef.current?.focus(), openPopup()))}
      >
        <CalendarIcon />
      </button>
      {typeof window !== 'undefined' ? createPortal(popup, document.body) : null}
    </div>
  );
}
