"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { enquiryToday } from "@/lib/enquiry";
import styles from "./CmsDatePicker.module.css";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const DISPLAY_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const GAP = 8;
const VIEWPORT_PAD = 12;
const DEFAULT_WIDTH = 308;
const DEFAULT_HEIGHT = 356;

interface PopoverCoords {
  top: number;
  left: number;
  maxHeight: number;
  placement: "bottom" | "top";
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7)) - 1;
  const day = Number(iso.slice(8, 10));
  const check = new Date(Date.UTC(year, month, day));
  if (
    !Number.isFinite(check.getTime()) ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatDisplayDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "";
  return DISPLAY_FORMATTER.format(new Date(Date.UTC(parsed.year, parsed.month, parsed.day)));
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(Date.UTC(year, month + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

function buildCalendarGrid(year: number, month: number): CalendarCell[] {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const prev = shiftMonth(year, month, -1);
  const daysInPrevMonth = new Date(Date.UTC(prev.year, prev.month + 1, 0)).getUTCDate();
  const next = shiftMonth(year, month, 1);

  const cells: CalendarCell[] = [];
  for (let i = firstWeekday - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    cells.push({ iso: toIsoDate(prev.year, prev.month, day), day, inCurrentMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ iso: toIsoDate(year, month, day), day, inCurrentMonth: true });
  }
  let nextDay = 1;
  while (cells.length < 42) {
    cells.push({ iso: toIsoDate(next.year, next.month, nextDay), day: nextDay, inCurrentMonth: false });
    nextDay++;
  }
  return cells;
}

function computePopoverCoords(triggerRect: DOMRect, popoverRect: DOMRect | null): PopoverCoords {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const popWidth = Math.min(popoverRect?.width || DEFAULT_WIDTH, vw - VIEWPORT_PAD * 2);
  const popHeight = popoverRect?.height || DEFAULT_HEIGHT;

  // Vertical placement: prefer below, flip above if insufficient room below, constrain height if neither fits.
  const spaceBelow = vh - triggerRect.bottom - VIEWPORT_PAD - GAP;
  const spaceAbove = triggerRect.top - VIEWPORT_PAD - GAP;

  let placement: "bottom" | "top";
  let top: number;
  let maxHeight: number;

  if (spaceBelow >= popHeight) {
    placement = "bottom";
    top = triggerRect.bottom + GAP;
    maxHeight = Math.max(200, vh - top - VIEWPORT_PAD);
  } else if (spaceAbove >= popHeight) {
    placement = "top";
    top = triggerRect.top - GAP - popHeight;
    maxHeight = Math.max(200, triggerRect.top - GAP - VIEWPORT_PAD);
  } else if (spaceBelow >= spaceAbove) {
    placement = "bottom";
    top = triggerRect.bottom + GAP;
    maxHeight = Math.max(180, spaceBelow);
  } else {
    placement = "top";
    maxHeight = Math.max(180, spaceAbove);
    const renderedHeight = Math.min(popHeight, maxHeight);
    top = Math.max(VIEWPORT_PAD, triggerRect.top - GAP - renderedHeight);
  }

  // Horizontal placement: align left edge with input by default; only shift left if overflowing right viewport edge.
  let left = triggerRect.left;
  if (left + popWidth > vw - VIEWPORT_PAD) {
    // Shift just enough to fit inside the right viewport margin (or align with right edge if tighter).
    const rightAligned = triggerRect.right - popWidth;
    left = rightAligned >= VIEWPORT_PAD ? rightAligned : vw - VIEWPORT_PAD - popWidth;
  }
  left = Math.max(VIEWPORT_PAD, Math.min(left, vw - VIEWPORT_PAD - popWidth));

  return {
    top: Math.round(top),
    left: Math.round(left),
    maxHeight: Math.round(maxHeight),
    placement,
  };
}

export function CmsDatePicker({
  name,
  label,
  value,
  onChange,
  minDate = "2000-01-01",
  maxDate,
  placeholder = "Select date",
  disabled = false,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  minDate?: string;
  maxDate?: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  const todayIso = useMemo(() => enquiryToday(), []);
  const initialRef = parseIsoDate(value) ?? parseIsoDate(todayIso) ?? { year: 2026, month: 0, day: 1 };

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialRef.year);
  const [viewMonth, setViewMonth] = useState(initialRef.month);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const dialogId = useId();

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const popoverRect = popoverRef.current?.getBoundingClientRect() ?? null;
    setCoords(computePopoverCoords(triggerRect, popoverRect));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, viewYear, viewMonth, updatePosition]);

  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updatePosition);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const inContainer = containerRef.current?.contains(target) ?? false;
      const inPopover = popoverRef.current?.contains(target) ?? false;
      if (!inContainer && !inPopover) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    // Capture-phase scroll listener responds to both window scrolling and nested workspace scrolling.
    window.addEventListener("scroll", scheduleUpdate, true);
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("orientationchange", scheduleUpdate);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(scheduleUpdate);
      if (triggerRef.current) resizeObserver.observe(triggerRef.current);
      if (popoverRef.current) resizeObserver.observe(popoverRef.current);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate, true);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("orientationchange", scheduleUpdate);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      resizeObserver?.disconnect();
    };
  }, [open, updatePosition]);

  function isDisabledDate(iso: string): boolean {
    if (minDate && iso < minDate) return true;
    if (maxDate && iso > maxDate) return true;
    return false;
  }

  function toggleCalendar() {
    if (disabled) return;
    if (!open) {
      const anchor = parseIsoDate(value) ?? parseIsoDate(todayIso);
      if (anchor) {
        setViewYear(anchor.year);
        setViewMonth(anchor.month);
      }
      if (triggerRef.current) {
        setCoords(computePopoverCoords(triggerRef.current.getBoundingClientRect(), null));
      }
    }
    setOpen((prev) => !prev);
  }

  function selectDate(iso: string) {
    if (isDisabledDate(iso)) return;
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const cells = useMemo(() => buildCalendarGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const monthLabel = MONTH_FORMATTER.format(new Date(Date.UTC(viewYear, viewMonth, 1)));
  const todayDisabled = isDisabledDate(todayIso);
  const displayValue = value ? formatDisplayDate(value) : "";

  const popoverNode =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={popoverRef}
            id={dialogId}
            role="dialog"
            aria-modal="false"
            aria-label={`Choose ${label}`}
            className={styles.popover}
            data-placement={coords?.placement ?? "bottom"}
            style={
              coords
                ? {
                    top: `${coords.top}px`,
                    left: `${coords.left}px`,
                    maxHeight: `${coords.maxHeight}px`,
                  }
                : { visibility: "hidden" }
            }
          >
            <div className={styles.header}>
              <button
                type="button"
                className={styles.navBtn}
                aria-label="Previous month"
                onClick={() => {
                  const prev = shiftMonth(viewYear, viewMonth, -1);
                  setViewYear(prev.year);
                  setViewMonth(prev.month);
                }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <span className={styles.monthTitle} aria-live="polite">
                {monthLabel}
              </span>
              <button
                type="button"
                className={styles.navBtn}
                aria-label="Next month"
                onClick={() => {
                  const next = shiftMonth(viewYear, viewMonth, 1);
                  setViewYear(next.year);
                  setViewMonth(next.month);
                }}
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className={styles.weekdays} aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className={styles.grid} role="grid" aria-label={monthLabel}>
              {cells.map((cell) => {
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                const isDisabled = isDisabledDate(cell.iso);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    className={styles.dayCell}
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    aria-current={isToday ? "date" : undefined}
                    aria-label={formatDisplayDate(cell.iso)}
                    data-outside={!cell.inCurrentMonth ? "true" : undefined}
                    data-selected={isSelected ? "true" : undefined}
                    data-today={isToday ? "true" : undefined}
                    onClick={() => selectDate(cell.iso)}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className={styles.footer}>
              <button
                type="button"
                className={styles.footerBtn}
                disabled={!value}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className={styles.todayBtn}
                disabled={todayDisabled}
                onClick={() => selectDate(todayIso)}
              >
                Today
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={containerRef} className={styles.field}>
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <input type="hidden" name={name} value={value} />

      <div className={styles.triggerWrap}>
        <button
          ref={triggerRef}
          type="button"
          className={styles.trigger}
          aria-labelledby={labelId}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? dialogId : undefined}
          data-empty={!displayValue ? "true" : undefined}
          data-open={open ? "true" : undefined}
          disabled={disabled}
          onClick={toggleCalendar}
        >
          <span className={styles.triggerValue}>{displayValue || placeholder}</span>
          <svg
            className={styles.calendarIcon}
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2.5" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>

        {value && !disabled && (
          <button
            type="button"
            className={styles.inlineClear}
            aria-label={`Clear ${label}`}
            title={`Clear ${label}`}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
          >
            ×
          </button>
        )}
      </div>

      {popoverNode}
    </div>
  );
}
