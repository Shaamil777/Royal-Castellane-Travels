"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import type { EnquiryPage } from "@/lib/cms/enquiries";
import { enquiryStatuses, enquiryStatusLabels } from "@/lib/enquiry";
import { CmsDatePicker } from "../CmsDatePicker";
import styles from "../workspace.module.css";

const receivedDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default function EnquiryInbox({ initial }: { initial: EnquiryPage | null }) {
  const [result, setResult] = useState(initial);
  const [page, setPage] = useState(1);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [error, setError] = useState(initial ? "" : "The inbox could not be loaded.");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const lastFilters = useRef(new URLSearchParams());

  async function load(filters: URLSearchParams, nextPage: number) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const body = new URLSearchParams(filters);
      body.set("page", String(nextPage));
      const response = await fetch("/api/admin/enquiries/search", { method: "POST", body, cache: "no-store" });
      if (response.status === 401) {
        window.location.assign("/admin/login?next=%2Fadmin%2Fenquiries");
        return;
      }
      if (response.status === 403) {
        window.location.assign("/admin/access-denied");
        return;
      }
      if (!response.ok) {
        setError(response.status === 400 ? "Check the search and received-date range." : "The inbox could not be loaded.");
        return;
      }
      const data = await response.json() as EnquiryPage;
      setResult(data);
      setPage(nextPage);
      lastFilters.current = filters;
    } catch {
      setError("The inbox could not be loaded.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filters = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string") filters.set(name, value);
    }
    void load(filters, 1);
  }

  const [view, setView] = useState<"active" | "archived">("active");
  const visibleEntries = result
    ? result.entries.filter((entry) => (view === "archived" ? entry.status === "archived" : entry.status !== "archived"))
    : [];

  return (
    <div className={styles.pageStack}>
      <div className={styles.buttonRow} role="tablist" aria-label="Enquiry views">
        <button
          type="button"
          role="tab"
          aria-selected={view === "active"}
          className={view === "active" ? styles.primaryBtn : styles.secondaryBtn}
          disabled={busy}
          onClick={() => {
            setView("active");
            const next = new URLSearchParams(lastFilters.current);
            if (next.get("status") === "archived") next.delete("status");
            void load(next, 1);
          }}
        >
          Active inbox
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "archived"}
          className={view === "archived" ? styles.primaryBtn : styles.secondaryBtn}
          disabled={busy}
          onClick={() => {
            setView("archived");
            const next = new URLSearchParams(lastFilters.current);
            next.set("status", "archived");
            void load(next, 1);
          }}
        >
          Archived
        </button>
      </div>
      <section className={styles.panel} aria-label="Filter enquiries">
        <form className={styles.filterBar} onSubmit={submit} autoComplete="off">
          <label className={styles.filterField}>Search name, phone, email, or destination
            <input name="search" type="search" maxLength={120} />
          </label>
          <label className={styles.filterField}>Status
            <select name="status" value={view === "archived" ? "archived" : undefined} onChange={(e) => {
              if (e.target.value === "archived") setView("archived");
              else setView("active");
            }}>
              <option value="">All statuses</option>
              {enquiryStatuses.map((status) => <option key={status} value={status}>{enquiryStatusLabels[status]}</option>)}
            </select>
          </label>
          <CmsDatePicker
            name="from"
            label="Received from"
            value={fromDate}
            onChange={(nextFrom) => {
              setFromDate(nextFrom);
              if (nextFrom && toDate && toDate < nextFrom) {
                setToDate(nextFrom);
              }
            }}
            minDate="2000-01-01"
            maxDate={toDate || undefined}
            disabled={busy}
          />
          <CmsDatePicker
            name="to"
            label="Received through"
            value={toDate}
            onChange={(nextTo) => {
              setToDate(nextTo);
              if (nextTo && fromDate && fromDate > nextTo) {
                setFromDate(nextTo);
              }
            }}
            minDate={fromDate || "2000-01-01"}
            disabled={busy}
          />
          <button type="submit" className={styles.primaryBtn} disabled={busy}>{busy ? "Loading…" : "Apply filters"}</button>
        </form>
      </section>
      {error && <p className={styles.alertBanner} data-tone="error" role="alert">{error}</p>}
      <section className={styles.panel} aria-label="Enquiry results" aria-busy={busy}>
        {result && (
          <p className={styles.message} role="status">
            {visibleEntries.length
              ? `${view === "archived" ? "Archived enquiries" : "Active enquiries"} · Page ${page}`
              : view === "archived"
                ? "No archived enquiries match these filters."
                : "No active enquiries match these filters."}
          </p>
        )}
        {!!visibleEntries.length && (
          <ul className={styles.activity}>
            {visibleEntries.map((entry) => (
              <li key={entry.id}>
                <Link prefetch={false} className={styles.entry} href={"/admin/enquiries/" + entry.id}>
                  <span className={styles.entryName}>
                    {entry.name}
                    {entry.is_read === false && <span className={styles.unreadPill}>Unread</span>}
                    {entry.destination && <span className={styles.entryDestination}>{entry.destination}</span>}
                  </span>
                  <span className={styles.status} data-status={entry.status}>{enquiryStatusLabels[entry.status]}</span>
                  <time dateTime={entry.received_at}>{receivedDate.format(new Date(entry.received_at))}</time>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {result && (
          <div className={styles.paginationRow} aria-label="Enquiry pages">
            {page > 1 && <button type="button" className={styles.secondaryBtn} disabled={busy} onClick={() => void load(lastFilters.current, page - 1)}>Previous page</button>}
            {result.more && page < 10000 && <button type="button" className={styles.secondaryBtn} disabled={busy} onClick={() => void load(lastFilters.current, page + 1)}>Next page</button>}
          </div>
        )}
      </section>
    </div>
  );
}
