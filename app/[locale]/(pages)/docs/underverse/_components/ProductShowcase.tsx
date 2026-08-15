import Link from "next/link";
import { getTranslations } from "next-intl/server";
import styles from "./ProductShowcase.module.css";

type ProductShowcaseProps = {
  locale: string;
};

type ShowcaseTranslator = (key: never) => string;

function translationPath(key: string) {
  return key as never;
}

const DATA_TABLE_FEATURES = ["headers", "grouping", "scale"] as const;
const EDITOR_FEATURES = ["structure", "formula", "clipboard"] as const;
const TIMELINE_FEATURES = ["interactions", "lanes", "planning"] as const;

const DATA_ROWS = [
  { id: "UV-20481", customer: "Mai Studio", market: "JP", amount: "$48,220", margin: "31.8%" },
  { id: "UV-20477", customer: "Northline Labs", market: "KR", amount: "$36,840", margin: "27.4%" },
  { id: "UV-20472", customer: "Sora Works", market: "SG", amount: "$29,760", margin: "34.1%" },
] as const;

function FeatureList({
  items,
  getLabel,
}: {
  items: readonly string[];
  getLabel: (item: string) => string;
}) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((item) => (
        <li key={item} className="grid grid-cols-[0.75rem_1fr] gap-3 text-sm leading-6 text-muted-foreground">
          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
          <span>{getLabel(item)}</span>
        </li>
      ))}
    </ul>
  );
}

function DocsLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
      <span aria-hidden="true">↗</span>
    </Link>
  );
}

function DataTablePreview({ t }: { t: ShowcaseTranslator }) {
  return (
    <div className={`${styles.preview} rounded-2xl`} aria-hidden="true">
      <div className={`${styles.windowBar} flex min-h-11 items-center justify-between gap-3 px-4 py-2.5`}>
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden items-center gap-1 sm:flex">
            <span className="h-2 w-2 rounded-full bg-foreground/20" />
            <span className="h-2 w-2 rounded-full bg-foreground/12" />
            <span className="h-2 w-2 rounded-full bg-foreground/8" />
          </div>
          <span className="truncate text-xs font-semibold text-foreground">
            {t(translationPath("dataTable.preview.title"))}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[10px] font-medium text-muted-foreground">
          <span className={`${styles.liveDot} h-1.5 w-1.5 rounded-full bg-primary`} />
          <span>{t(translationPath("dataTable.preview.liveQuery"))}</span>
        </div>
      </div>

      <div className="relative p-3 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${styles.activeControl} rounded-md border border-primary/25 bg-primary/8 px-2.5 py-2 text-[10px] font-semibold text-primary`}>
            {t(translationPath("dataTable.preview.groupControl"))}
          </span>
          <span className="rounded-md border border-border/70 bg-background/72 px-2.5 py-2 text-[10px] font-medium text-muted-foreground">
            {t(translationPath("dataTable.preview.pinnedControl"))}
          </span>
          <span className="rounded-md border border-border/70 bg-background/72 px-2.5 py-2 text-[10px] font-medium text-muted-foreground">
            {t(translationPath("dataTable.preview.columnsControl"))}
          </span>
          <span className="ml-auto rounded-md bg-primary px-2.5 py-2 text-[10px] font-semibold text-primary-foreground">
            {t(translationPath("dataTable.preview.export"))}
          </span>
        </div>

        <div className={`${styles.dataTableShell} mt-3 overflow-hidden rounded-xl border border-border/70 bg-background/82`}>
          <div className={`${styles.advancedDataGrid} ${styles.advancedHeader} text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground`}>
            <span className={`${styles.orderHeader} ${styles.pinnedCell}`}>
              <span className={styles.desktopLabel}>{t(translationPath("dataTable.preview.order"))}</span>
              <span className={styles.mobileLabel}>{t(translationPath("dataTable.preview.orderShort"))}</span>
            </span>
            <span className={styles.customerGroup}>
              <span className={styles.desktopLabel}>{t(translationPath("dataTable.preview.customerGroup"))}</span>
              <span className={styles.mobileLabel}>{t(translationPath("dataTable.preview.customerGroupShort"))}</span>
            </span>
            <span className={styles.performanceGroup}>
              <span className={styles.desktopLabel}>{t(translationPath("dataTable.preview.performanceGroup"))}</span>
              <span className={styles.mobileLabel}>{t(translationPath("dataTable.preview.performanceGroupShort"))}</span>
            </span>
            <span className={styles.customerHeader}>
              <span className={styles.desktopLabel}>{t(translationPath("dataTable.preview.customer"))}</span>
              <span className={styles.mobileLabel}>{t(translationPath("dataTable.preview.customerShort"))}</span>
            </span>
            <span className={styles.marketHeader}>
              <span className={styles.desktopLabel}>{t(translationPath("dataTable.preview.market"))}</span>
              <span className={styles.mobileLabel}>{t(translationPath("dataTable.preview.marketShort"))}</span>
            </span>
            <span className={styles.amountHeader}>
              <span className={styles.desktopLabel}>{t(translationPath("dataTable.preview.amount"))}</span>
              <span className={styles.mobileLabel}>{t(translationPath("dataTable.preview.amountShort"))}</span>
            </span>
            <span className={styles.marginHeader}>{t(translationPath("dataTable.preview.margin"))}</span>
          </div>

          <div className={`${styles.groupRow} flex items-center gap-2 border-t border-border/60 px-3 py-2 text-[10px]`}>
            <span className="font-mono text-primary">▾</span>
            <span className="font-semibold text-foreground">{t(translationPath("dataTable.preview.regionGroup"))}</span>
            <span className="text-muted-foreground">{t(translationPath("dataTable.preview.regionCount"))}</span>
            <span className="ml-auto font-mono font-semibold tabular-nums text-foreground">$184,220</span>
          </div>
          <div className={`${styles.nestedGroupRow} flex items-center gap-2 border-t border-border/55 px-3 py-2 pl-7 text-[10px]`}>
            <span className="font-mono text-muted-foreground">└─ ▾</span>
            <span className="font-medium text-foreground">{t(translationPath("dataTable.preview.segmentGroup"))}</span>
            <span className="text-muted-foreground">18</span>
          </div>

          <div>
            {DATA_ROWS.map((row) => (
              <div key={row.id} className={`${styles.advancedDataGrid} ${styles.tableRow} border-t border-border/50 text-[10px] sm:text-xs`}>
                <span className={`${styles.pinnedCell} px-2 py-2.5 font-mono text-muted-foreground`}>{row.id}</span>
                <span className="truncate px-2.5 py-2.5 font-medium text-foreground">{row.customer}</span>
                <span className="px-2 py-2.5 text-muted-foreground">{row.market}</span>
                <span className="px-2 py-2.5 text-right font-mono tabular-nums text-foreground">{row.amount}</span>
                <span className={`${styles.marginCell} px-2 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300`}>{row.margin}</span>
              </div>
            ))}
          </div>

          <div className={`${styles.advancedDataGrid} ${styles.subtotalRow} border-t border-primary/20 bg-primary/6 text-[10px] font-semibold`}>
            <span className={`${styles.pinnedCell} px-2 py-2.5 text-primary`}>Σ</span>
            <span className="px-2.5 py-2.5 text-foreground">{t(translationPath("dataTable.preview.subtotal"))}</span>
            <span className="px-2 py-2.5 text-muted-foreground">—</span>
            <span className="px-2 py-2.5 text-right font-mono tabular-nums text-foreground">$114,820</span>
            <span className={`${styles.marginCell} px-2 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300`}>31.1%</span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 font-mono text-[10px] text-muted-foreground">
          <span>{t(translationPath("dataTable.preview.resultCount"))}</span>
          <span>{t(translationPath("dataTable.preview.viewport"))}</span>
        </div>
      </div>
    </div>
  );
}

function EditorTablePreview({ t }: { t: ShowcaseTranslator }) {
  return (
    <div className={`${styles.preview} rounded-2xl`} aria-hidden="true">
      <div className={`${styles.windowBar} flex min-h-11 items-center justify-between gap-3 px-4 py-2.5`}>
        <span className="truncate text-xs font-semibold text-foreground">
          {t(translationPath("editor.preview.documentTitle"))}
        </span>
        <div className="flex shrink-0 items-center gap-2 text-[10px] text-muted-foreground">
          <span className="rounded border border-border/70 px-1.5 py-0.5 font-mono">6 × 5</span>
          <span>{t(translationPath("editor.preview.saved"))}</span>
        </div>
      </div>

      <div className="relative p-3 sm:p-5">
        <div className={`${styles.editorToolbar} flex items-center gap-1 overflow-hidden rounded-t-xl border border-border/70 bg-background/76 p-1.5 text-[10px] font-semibold text-muted-foreground`}>
          {['↶', '↷', 'B', 'I', '▦', '⇆', '╱'].map((item, index) => (
            <span key={item} className={index === 4 ? styles.toolbarActive : undefined}>{item}</span>
          ))}
          <span className="ml-auto hidden border-l border-border/70 pl-3 font-normal sm:inline">
            {t(translationPath("editor.preview.tableMode"))}
          </span>
        </div>

        <div className={`${styles.formulaBar} flex items-center gap-2 border-x border-b border-border/70 bg-muted/25 px-2 py-2`}>
          <span className="flex h-7 min-w-11 items-center justify-center rounded-md border border-border/60 bg-background font-mono text-[10px] font-semibold text-foreground">D5</span>
          <span className="text-sm font-semibold text-primary">Σ</span>
          <span className="min-w-0 flex-1 truncate rounded-md border border-primary/30 bg-background px-2 py-1.5 font-mono text-[10px] text-foreground">
            =SUM(D2:D4)<span className={styles.formulaCaret} />
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">✓</span>
          <span className="hidden h-7 w-7 items-center justify-center rounded-md border border-border/60 bg-background font-mono text-xs text-muted-foreground sm:flex">#</span>
        </div>

        <div className={`${styles.editorCanvas} relative overflow-hidden rounded-b-xl border-x border-b border-border/70 bg-background/88 px-3 pb-6 pt-10 sm:px-8 sm:pb-8 sm:pt-12`}>
          <div className={`${styles.cellInspector} absolute left-1/2 top-2 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-border/70 bg-background/96 p-1 shadow-lg`}>
            <span>▨</span><span>▦</span><span>Σ</span><span className={styles.inspectorActive}>⇆</span><span>↕</span>
          </div>

          <div className={styles.tableStage}>
            <div className={styles.columnRails}>
              <span /><span /><span /><span />
            </div>
            <div className={styles.rowRails}>
              <span /><span /><span /><span /><span />
            </div>

            <table className={styles.editorTable}>
              <thead>
                <tr>
                  <th colSpan={4} className={styles.mergedHeader}>
                    {t(translationPath("editor.preview.mergedTitle"))}
                    <span>{t(translationPath("editor.preview.mergedBadge"))}</span>
                  </th>
                </tr>
                <tr>
                  <th>{t(translationPath("editor.preview.workstream"))}</th>
                  <th>{t(translationPath("editor.preview.owner"))}</th>
                  <th>{t(translationPath("editor.preview.budget"))}</th>
                  <th>{t(translationPath("editor.preview.variance"))}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Identity</td><td>Mai</td><td className={styles.rangeCell}>$24,800</td><td className={styles.positiveCell}>+4.2%</td>
                </tr>
                <tr>
                  <td>Billing</td><td>Linh</td><td className={styles.rangeCell}>$18,400</td><td className={styles.negativeCell}>−1.8%</td>
                </tr>
                <tr>
                  <td colSpan={2} className={styles.mergedTotal}>{t(translationPath("editor.preview.total"))}</td>
                  <td className={`${styles.rangeCell} ${styles.formulaCell}`}>$43,200 <span>fx</span></td>
                  <td>+1.2%</td>
                </tr>
              </tbody>
            </table>

            <span className={styles.columnResizeGuide} />
            <span className={styles.tableResizeHandle}>↘</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[9px] font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-primary" />{t(translationPath("editor.preview.rangeHint"))}</span>
            <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{t(translationPath("editor.preview.recalculated"))}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function TimelinePreview({ t }: { t: ShowcaseTranslator }) {
  return (
    <div className={`${styles.preview} rounded-2xl`} aria-hidden="true">
      <div className={`${styles.windowBar} flex min-h-11 items-center justify-between gap-3 px-4 py-2.5`}>
        <span className="truncate text-xs font-semibold text-foreground">
          {t(translationPath("timeline.preview.title"))}
        </span>
        <div className="flex shrink-0 items-center rounded-md border border-border/70 bg-background/60 p-0.5 text-[9px] font-medium text-muted-foreground">
          <span className="px-2 py-1">M</span>
          <span className="rounded bg-primary px-2 py-1 text-primary-foreground">W</span>
          <span className="px-2 py-1">D</span>
        </div>
      </div>

      <div className="relative p-3 sm:p-5">
        <div className="grid grid-cols-3 divide-x divide-border/60 rounded-lg border border-border/70 bg-background/72 text-center">
          <div className="px-2 py-2.5"><span className="block font-mono text-sm font-semibold text-foreground">87%</span><span className="text-[9px] text-muted-foreground">{t(translationPath("timeline.preview.utilization"))}</span></div>
          <div className="px-2 py-2.5"><span className="block font-mono text-sm font-semibold text-destructive">02</span><span className="text-[9px] text-muted-foreground">{t(translationPath("timeline.preview.conflicts"))}</span></div>
          <div className="px-2 py-2.5"><span className="block font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-300">03</span><span className="text-[9px] text-muted-foreground">{t(translationPath("timeline.preview.available"))}</span></div>
        </div>

        <div className={`${styles.timelineShell} mt-3 overflow-hidden rounded-xl border border-border/70 bg-background/82`}>
          <div className={`${styles.timelineAdvancedGrid} bg-muted/45 text-center text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground`}>
            <span className="border-r border-border/70 px-2 py-2.5 text-left">{t(translationPath("timeline.preview.team"))}</span>
            {(["mon", "tue", "wed", "thu", "fri"] as const).map((day) => (
              <span key={day} className="border-r border-border/55 px-1 py-2.5 last:border-r-0">
                {t(translationPath(`timeline.preview.days.${day}`))}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2 border-t border-border/60 bg-primary/6 px-3 py-2 text-[10px]">
            <span className="font-mono text-primary">▾</span>
            <span className="font-semibold text-foreground">{t(translationPath("timeline.preview.productGroup"))}</span>
            <span className="text-muted-foreground">3</span>
            <span className="ml-auto font-mono text-muted-foreground">32h / 40h</span>
          </div>

          <div className={`${styles.timelineAdvancedGrid} ${styles.timelineResourceRow} border-t border-border/55`}>
            <span className={styles.resourceCell}><b>{t(translationPath("timeline.preview.design"))}</b><i><em className={styles.capacityDesign} /></i></span>
            <span className={`${styles.timelineTask} ${styles.taskDesignA} bg-primary/14 text-primary`}>{t(translationPath("timeline.preview.discovery"))}</span>
            <span className={`${styles.timelineTask} ${styles.taskDesignB} bg-primary text-primary-foreground`}>{t(translationPath("timeline.preview.prototype"))}<i /></span>
          </div>

          <div className={`${styles.timelineAdvancedGrid} ${styles.timelineResourceRow} ${styles.doubleLane} border-t border-border/55`}>
            <span className={styles.resourceCell}><b>{t(translationPath("timeline.preview.engineering"))}</b><i><em className={styles.capacityEngineering} /></i></span>
            <span className={`${styles.timelineTask} ${styles.taskEngineeringA} bg-primary/16 text-primary`}>{t(translationPath("timeline.preview.api"))}</span>
            <span className={`${styles.timelineTask} ${styles.timelineConflict} ${styles.taskEngineeringB} text-destructive`}>{t(translationPath("timeline.preview.migration"))}<i /></span>
          </div>

          <div className={`${styles.timelineAdvancedGrid} ${styles.timelineResourceRow} border-t border-border/55`}>
            <span className={styles.resourceCell}><b>{t(translationPath("timeline.preview.qa"))}</b><i><em className={styles.capacityQa} /></i></span>
            <span className={`${styles.timelineTask} ${styles.taskQaA} bg-foreground/8 text-foreground`}>{t(translationPath("timeline.preview.regression"))}</span>
            <span className={`${styles.timelineTask} ${styles.recommendedTask} ${styles.taskQaB} text-emerald-700 dark:text-emerald-300`}>{t(translationPath("timeline.preview.release"))}</span>
          </div>
        </div>

        <div className={`${styles.timelineInspector} mt-3 grid gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3 sm:grid-cols-[1fr_auto] sm:items-center`}>
          <div>
            <p className="text-[10px] font-semibold text-destructive">{t(translationPath("timeline.preview.conflict"))}</p>
            <p className="mt-1 text-[9px] leading-4 text-muted-foreground">{t(translationPath("timeline.preview.conflictDetail"))}</p>
          </div>
          <span className="w-fit rounded-md border border-emerald-500/25 bg-emerald-500/8 px-2 py-1.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
            {t(translationPath("timeline.preview.recommendation"))}
          </span>
        </div>
      </div>
    </div>
  );
}

export default async function ProductShowcase({ locale }: ProductShowcaseProps) {
  const t = await getTranslations({ locale, namespace: "DocsUnderverse.showcase" });

  return (
    <section id="featured-workflows" aria-labelledby="featured-workflows-title" className="scroll-m-24">
      <header className="grid gap-6 border-b border-border/70 pb-7 2xl:grid-cols-[minmax(0,1fr)_16rem] 2xl:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{t("eyebrow")}</p>
          <h2 id="featured-workflows-title" data-doc-heading className="mt-3 max-w-3xl text-balance text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-2xl text-pretty text-base leading-7 text-muted-foreground">{t("description")}</p>
        </div>
        <Link href={`/${locale}/docs/underverse/pro`} className="inline-flex w-fit items-center gap-2 border-b border-primary/35 pb-1 text-sm font-semibold text-primary transition-colors hover:border-primary hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t("proGuide")}<span aria-hidden="true">→</span>
        </Link>
      </header>

      <div className="mt-9 space-y-20">
        <article className={`${styles.story} grid gap-8 2xl:grid-cols-[minmax(0,0.58fr)_minmax(0,1.42fr)] 2xl:items-center`}>
          <div>
            <p className="font-mono text-xs text-primary">01 / DATA TABLE PRO</p>
            <h3 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("dataTable.title")}</h3>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{t("dataTable.description")}</p>
            <FeatureList items={DATA_TABLE_FEATURES} getLabel={(item) => t(translationPath(`dataTable.features.${item}`))} />
            <DocsLink href={`/${locale}/docs/underverse/data-table`} label={t("baseDocs")} />
          </div>
          <DataTablePreview t={t} />
        </article>

        <article className={`${styles.story} grid gap-8 border-t border-border/70 pt-16 2xl:grid-cols-[minmax(0,1.42fr)_minmax(0,0.58fr)] 2xl:items-center`}>
          <div className="2xl:order-1"><EditorTablePreview t={t} /></div>
          <div className="2xl:order-2">
            <p className="font-mono text-xs text-primary">02 / UEDITOR TABLE ENGINE</p>
            <h3 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("editor.title")}</h3>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{t("editor.description")}</p>
            <FeatureList items={EDITOR_FEATURES} getLabel={(item) => t(translationPath(`editor.features.${item}`))} />
            <DocsLink href={`/${locale}/docs/underverse/ueditor`} label={t("baseDocs")} />
          </div>
        </article>

        <article className={`${styles.story} grid gap-8 border-t border-border/70 pt-16 2xl:grid-cols-[minmax(0,0.58fr)_minmax(0,1.42fr)] 2xl:items-center`}>
          <div>
            <p className="font-mono text-xs text-primary">03 / CALENDAR TIMELINE PRO</p>
            <h3 className="mt-3 text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("timeline.title")}</h3>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{t("timeline.description")}</p>
            <FeatureList items={TIMELINE_FEATURES} getLabel={(item) => t(translationPath(`timeline.features.${item}`))} />
            <DocsLink href={`/${locale}/docs/underverse/calendar-timeline`} label={t("baseDocs")} />
          </div>
          <TimelinePreview t={t} />
        </article>
      </div>
    </section>
  );
}
