import styles from "./skeleton.module.css";

function Bone({
  width,
  height,
  className = "",
  warm = false,
}: {
  width: string;
  height: string;
  className?: string;
  warm?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${warm ? styles.boneWarm : styles.bone} ${className}`.trim()}
      style={{ width, height }}
    />
  );
}

export function OverviewStatsSkeleton() {
  return (
    <div className={styles.overviewGrid} role="status" aria-busy="true">
      <span className={styles.srOnly}>Loading workspace overview…</span>
      {[0, 1, 2].map((i) => (
        <div className={styles.statCard} key={i} aria-hidden="true">
          <Bone width="2.55rem" height="2.55rem" />
          <div className={styles.statText}>
            <Bone width={i === 2 ? "62%" : "55%"} height="0.82rem" />
            <Bone width={i === 2 ? "76%" : "34%"} height="1.5rem" />
            {i === 2 && <Bone width="86%" height="0.72rem" />}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ContentCardsSkeleton() {
  return (
    <div className={styles.statsGrid} role="status" aria-busy="true">
      <span className={styles.srOnly}>Loading content summary…</span>
      {[0, 1, 2, 3].map((i) => (
        <div className={styles.statCard} key={i} aria-hidden="true">
          <Bone width="2.55rem" height="2.55rem" />
          <div className={styles.statText}>
            <Bone width="64%" height="0.82rem" />
            <Bone width="30%" height="1.5rem" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RecentEnquiriesSkeleton() {
  return (
    <div className={styles.listRows} role="status" aria-busy="true">
      <span className={styles.srOnly}>Loading recent enquiries…</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <div className={styles.listRow} key={i} aria-hidden="true">
          <div className={styles.listRowMain}>
            <Bone width={`${48 + (i % 3) * 12}%`} height="0.9rem" />
            <Bone width={`${30 + (i % 2) * 14}%`} height="0.72rem" />
          </div>
          <Bone width="4.2rem" height="1.35rem" className={styles.pill} />
          <Bone width="4.5rem" height="0.78rem" />
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <main className={styles.page} role="status" aria-busy="true" aria-label="Loading dashboard">
      <span className={styles.srOnly}>Loading Royal Castellane dashboard…</span>

      <section className={styles.welcome} aria-hidden="true">
        <div className={styles.welcomeText}>
          <Bone warm width="9.5rem" height="0.72rem" />
          <Bone warm width="68%" height="2.4rem" />
          <Bone warm width="82%" height="0.95rem" />
          <Bone warm width="60%" height="0.95rem" />
        </div>
        <div className={`${styles.boneWarm} ${styles.welcomePhoto}`} />
      </section>

      <section className={styles.sectionBlock} aria-hidden="true">
        <div className={styles.sectionHeading}>
          <Bone width="11.5rem" height="1.5rem" />
          <Bone width="13rem" height="0.85rem" />
        </div>
        <OverviewStatsSkeleton />
      </section>

      <section className={styles.sectionBlock} aria-hidden="true">
        <div className={styles.sectionHeading}>
          <Bone width="10.5rem" height="1.5rem" />
          <Bone width="12rem" height="0.85rem" />
        </div>
        <ContentCardsSkeleton />
      </section>

      <div className={styles.lowerGrid} aria-hidden="true">
        <section className={styles.card}>
          <div className={styles.headerRow}>
            <Bone width="10rem" height="1.45rem" />
            <Bone width="5.5rem" height="0.85rem" />
          </div>
          <RecentEnquiriesSkeleton />
        </section>

        <section className={styles.card}>
          <div className={styles.headerRow}>
            <Bone width="8.5rem" height="1.45rem" />
          </div>
          <div className={styles.listRows}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div className={styles.listRow} key={i}>
                <Bone width="1.1rem" height="1.1rem" />
                <div className={styles.listRowMain}>
                  <Bone width={`${45 + (i % 3) * 14}%`} height="0.9rem" />
                </div>
                <Bone width="0.9rem" height="0.9rem" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

export function CollectionSkeleton({
  label = "Loading workspace…",
  rows = 5,
  showFilters = true,
}: {
  label?: string;
  rows?: number;
  showFilters?: boolean;
}) {
  return (
    <main className={styles.page} role="status" aria-busy="true" aria-label={label}>
      <span className={styles.srOnly}>{label}</span>

      <header className={styles.headerRow} aria-hidden="true">
        <div className={styles.headerText}>
          <Bone width="14rem" height="2.25rem" />
          <Bone width="24rem" height="0.92rem" />
        </div>
        <Bone width="8.5rem" height="2.6rem" />
      </header>

      {showFilters && (
        <section className={styles.card} aria-hidden="true">
          <div className={styles.filterRow}>
            <Bone width="100%" height="2.65rem" />
            <Bone width="100%" height="2.65rem" />
            <Bone width="100%" height="2.65rem" />
            <Bone width="6.5rem" height="2.65rem" />
          </div>
        </section>
      )}

      <section className={styles.card} aria-hidden="true">
        <div className={styles.listRows}>
          {Array.from({ length: rows }).map((_, i) => (
            <div className={styles.listRow} key={i}>
              <div className={styles.listRowMain}>
                <Bone width={`${42 + (i % 4) * 11}%`} height="0.98rem" />
                <Bone width={`${28 + (i % 3) * 10}%`} height="0.78rem" />
              </div>
              <Bone width="4.8rem" height="1.45rem" className={styles.pill} />
              <Bone width="5.2rem" height="0.82rem" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export function ContentEditorSkeleton({
  label = "Loading content editor…",
  showTabs = true,
}: {
  label?: string;
  showTabs?: boolean;
}) {
  return (
    <main className={styles.page} role="status" aria-busy="true" aria-label={label}>
      <span className={styles.srOnly}>{label}</span>

      {showTabs && (
        <div className={styles.tabsRow} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} width={`${6.2 + (i % 2) * 1.4}rem`} height="2.3rem" className={styles.pill} />
          ))}
        </div>
      )}

      <header className={styles.headerText} aria-hidden="true">
        <Bone width="15rem" height="2.25rem" />
        <Bone width="26rem" height="0.92rem" />
      </header>

      <section className={styles.card} aria-hidden="true">
        <div className={styles.headerRow}>
          <div className={styles.headerText}>
            <Bone width="12rem" height="1.4rem" />
            <Bone width="22rem" height="0.84rem" />
          </div>
          <Bone width="6.5rem" height="1.45rem" className={styles.pill} />
        </div>
        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <Bone width="6rem" height="0.82rem" />
            <Bone width="100%" height="2.65rem" />
          </div>
          <div className={styles.field}>
            <Bone width="7rem" height="0.82rem" />
            <Bone width="100%" height="2.65rem" />
          </div>
          <div className={`${styles.field} ${styles.fieldFull}`}>
            <Bone width="8.5rem" height="0.82rem" />
            <Bone width="100%" height="5.5rem" />
          </div>
          <div className={`${styles.field} ${styles.fieldFull}`}>
            <Bone width="6.5rem" height="0.82rem" />
            <div className={styles.mediaBox}>
              <Bone width="5rem" height="3.5rem" />
              <div className={styles.statText}>
                <Bone width="11rem" height="0.88rem" />
                <Bone width="7rem" height="0.75rem" />
              </div>
              <Bone width="7rem" height="2.4rem" />
            </div>
          </div>
        </div>
        <div className={styles.pillRow}>
          <Bone width="9.5rem" height="2.65rem" />
        </div>
      </section>
    </main>
  );
}

export function MediaGridSkeleton() {
  return (
    <section className={styles.card} role="status" aria-busy="true" aria-label="Loading media library">
      <span className={styles.srOnly}>Loading media library…</span>
      <Bone width="6rem" height="1.4rem" />
      <div className={styles.pillRow} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <Bone key={i} width={`${4.2 + (i % 3) * 1.1}rem`} height="2.1rem" className={styles.pill} />
        ))}
      </div>
      <div className={styles.filterRow} aria-hidden="true">
        <Bone width="100%" height="2.65rem" />
        <Bone width="100%" height="2.65rem" />
        <Bone width="100%" height="2.65rem" />
        <Bone width="6.5rem" height="2.65rem" />
      </div>
      <div className={styles.mediaGrid} aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div className={styles.mediaTile} key={i}>
            <div className={`${styles.bone} ${styles.mediaThumb}`} />
            <div className={styles.mediaMeta}>
              <Bone width="78%" height="0.92rem" />
              <div className={styles.pillRow}>
                <Bone width="4.2rem" height="1.25rem" className={styles.pill} />
                <Bone width="3.6rem" height="1.25rem" className={styles.pill} />
              </div>
              <Bone width="66%" height="0.76rem" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function MediaLibrarySkeleton() {
  return (
    <main className={styles.page} role="status" aria-busy="true" aria-label="Loading media library">
      <span className={styles.srOnly}>Loading media library…</span>
      <header className={styles.headerText} aria-hidden="true">
        <Bone width="13rem" height="2.25rem" />
        <Bone width="23rem" height="0.92rem" />
      </header>
      <section className={styles.card} aria-hidden="true">
        <Bone width="9rem" height="1.4rem" />
        <div className={styles.fieldGrid}>
          <Bone width="100%" height="2.65rem" />
          <Bone width="100%" height="2.65rem" />
        </div>
        <Bone width="8.5rem" height="2.65rem" />
      </section>
      <MediaGridSkeleton />
    </main>
  );
}

export function PublishingSkeleton() {
  return (
    <main className={styles.page} role="status" aria-busy="true" aria-label="Loading publishing workspace">
      <span className={styles.srOnly}>Loading publishing workspace…</span>
      <header className={styles.headerRow} aria-hidden="true">
        <div className={styles.headerText}>
          <Bone width="11rem" height="2.25rem" />
          <Bone width="26rem" height="0.92rem" />
        </div>
        <Bone width="8rem" height="2.6rem" />
      </header>

      <section className={styles.card} aria-hidden="true">
        <div className={styles.headerRow}>
          <Bone width="12rem" height="1.45rem" />
          <Bone width="4.8rem" height="1.45rem" className={styles.pill} />
        </div>
        <div className={styles.overviewGrid}>
          {[0, 1, 2].map((i) => (
            <div className={styles.field} key={i}>
              <Bone width="6.5rem" height="0.78rem" />
              <Bone width="11rem" height="1rem" />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.card} aria-hidden="true">
        <div className={styles.headerRow}>
          <Bone width="13rem" height="1.45rem" />
          <Bone width="7.5rem" height="1.45rem" className={styles.pill} />
        </div>
        <div className={styles.listRows}>
          {[0, 1, 2].map((i) => (
            <div className={styles.listRow} key={i}>
              <Bone width="1.1rem" height="1.1rem" />
              <div className={styles.listRowMain}>
                <Bone width={`${45 + i * 10}%`} height="0.92rem" />
              </div>
              <Bone width="5rem" height="1.35rem" className={styles.pill} />
            </div>
          ))}
        </div>
        <div className={styles.pillRow}>
          <Bone width="8.5rem" height="2.65rem" />
          <Bone width="9.5rem" height="2.65rem" />
        </div>
      </section>
    </main>
  );
}

export function CatalogueInnerSkeleton({
  label = "Loading items…",
  previewCount = 5,
  rowCount = 5,
}: {
  label?: string;
  previewCount?: number;
  rowCount?: number;
}) {
  return (
    <div className={styles.sectionBlock} role="status" aria-busy="true" aria-label={label}>
      <span className={styles.srOnly}>{label}</span>

      <section className={styles.card} aria-hidden="true">
        <div className={styles.headerRow}>
          <div className={styles.headerText}>
            <Bone width="15rem" height="1.4rem" />
            <Bone width="24rem" height="0.86rem" />
          </div>
          <Bone width="11.5rem" height="2.5rem" />
        </div>
        <div className={styles.previewGrid}>
          {Array.from({ length: previewCount }).map((_, i) => (
            <div className={styles.previewTile} key={i}>
              <div className={`${styles.bone} ${styles.previewThumb}`} />
              <div className={styles.previewInfo}>
                <Bone width="62%" height="0.85rem" />
                <Bone width="22%" height="0.72rem" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.card} aria-hidden="true">
        <div className={styles.headerText}>
          <Bone width="12.5rem" height="1.4rem" />
          <Bone width="26rem" height="0.86rem" />
        </div>
        <div className={styles.listRows}>
          {Array.from({ length: rowCount }).map((_, i) => (
            <div className={styles.listRow} key={i}>
              <Bone width="3rem" height="3rem" />
              <div className={styles.listRowMain}>
                <Bone width={`${38 + (i % 3) * 14}%`} height="0.95rem" />
                <Bone width={`${52 + (i % 2) * 18}%`} height="0.76rem" />
              </div>
              <Bone width="3.2rem" height="1.35rem" className={styles.pill} />
              <Bone width="5.2rem" height="1.35rem" className={styles.pill} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function CataloguePageSkeleton({
  label = "Loading collection…",
  previewCount = 5,
  rowCount = 5,
}: {
  label?: string;
  previewCount?: number;
  rowCount?: number;
}) {
  return (
    <main className={styles.page} role="status" aria-busy="true" aria-label={label}>
      <span className={styles.srOnly}>{label}</span>
      <header className={styles.headerText} aria-hidden="true">
        <Bone width="13rem" height="2.2rem" />
        <Bone width="28rem" height="0.92rem" />
      </header>
      <CatalogueInnerSkeleton label={label} previewCount={previewCount} rowCount={rowCount} />
    </main>
  );
}
