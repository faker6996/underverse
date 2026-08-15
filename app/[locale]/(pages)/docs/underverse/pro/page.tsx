import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Database,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import proPackageJson from "@/packages/underverse-pro/package.json";
import CodeBlock from "../_components/CodeBlock";
import DocsLayout from "../_components/DocsLayout";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://underverse-ui.com";

type UnderverseProPageProps = {
  params: Promise<{ locale: string }>;
};

function translationPath(key: string) {
  return key as never;
}

const PRO_MODULES = [
  {
    key: "dataTable",
    importPath: "@underverse-ui/pro/data-table",
    feature: "data-table-pro",
    status: "beta",
  },
  {
    key: "calendarTimeline",
    importPath: "@underverse-ui/pro/calendar-timeline",
    feature: "calendar-timeline-pro",
    status: "beta",
  },
  {
    key: "ueditor",
    importPath: "@underverse-ui/pro/ueditor",
    feature: "ueditor-pro",
    status: "backendRequired",
  },
] as const;

const DEPLOYMENT_CHECKS = [
  "database",
  "stripe",
  "secrets",
  "proxy",
  "origins",
  "access",
] as const;

const LICENSE_EXAMPLE = `"use client";

import { ProLicense } from "@underverse-ui/pro/license";
import type { ReactNode } from "react";

type ProBoundaryProps = {
  children: ReactNode;
  licenseKey: string;
};

export function ProBoundary({ children, licenseKey }: ProBoundaryProps) {
  return (
    <ProLicense.Provider licenseKey={licenseKey}>
      <ProLicense.Feature
        feature="data-table-pro"
        pending={<p>Checking license…</p>}
        fallback={<p>Pro access required.</p>}
      >
        {children}
      </ProLicense.Feature>
    </ProLicense.Provider>
  );
}`;

export async function generateMetadata({ params }: UnderverseProPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "DocsUnderverse.pro" });
  const canonical = `${SITE_URL}/${locale}/docs/underverse/pro`;

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical },
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: canonical,
      type: "article",
    },
  };
}

export default async function UnderverseProPage({ params }: UnderverseProPageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "DocsUnderverse.pro" });

  return (
    <DocsLayout>
      <article className="mx-auto w-full max-w-4xl pb-20">
        <header className="border-b border-border/70 pb-10">
          <Link
            href={`/${locale}/docs/underverse`}
            className="mb-7 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("backToOverview")}
          </Link>

          <div className="grid gap-8 2xl:grid-cols-[minmax(0,1fr)_15rem] 2xl:items-end">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                {t("eyebrow")}
              </p>
              <h1 className="mt-4 text-balance text-4xl font-bold tracking-[-0.045em] text-foreground sm:text-5xl">
                {t("title")}
              </h1>
              <p className="mt-5 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
                {t("description")}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#installation"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {t("installAction")}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#production-boundary"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {t("productionAction")}
                </a>
              </div>
            </div>

            <div className="border-t border-border/70 pt-5 2xl:border-l 2xl:border-t-0 2xl:pl-5 2xl:pt-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {t("releaseStatus")}
              </p>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
                {t("controlledBeta")}
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("statusDescription")}
              </p>
              <p className="mt-4 font-mono text-xs text-primary" translate="no">
                v{proPackageJson.version}
              </p>
            </div>
          </div>
        </header>

        <div className="space-y-16 pt-12">
          <section id="access" aria-labelledby="access-title" className="scroll-m-24">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div>
                <p className="text-sm font-semibold text-primary">01</p>
                <h2 id="access-title" data-doc-heading className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                  {t("accessTitle")}
                </h2>
                <p className="mt-3 text-base leading-7 text-muted-foreground">
                  {t("accessDescription")}
                </p>
              </div>

              <dl className="divide-y divide-border/70 border-y border-border/70 text-sm">
                <div className="grid grid-cols-[7.5rem_1fr] gap-4 py-4">
                  <dt className="text-muted-foreground">{t("packageLabel")}</dt>
                  <dd className="font-mono font-medium text-foreground" translate="no">
                    @underverse-ui/pro
                  </dd>
                </div>
                <div className="grid grid-cols-[7.5rem_1fr] gap-4 py-4">
                  <dt className="text-muted-foreground">{t("npmAccessLabel")}</dt>
                  <dd className="font-medium text-foreground">{t("restrictedAccess")}</dd>
                </div>
                <div className="grid grid-cols-[7.5rem_1fr] gap-4 py-4">
                  <dt className="text-muted-foreground">{t("licenseLabel")}</dt>
                  <dd className="font-medium text-foreground">{t("commercialTerms")}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section id="installation" aria-labelledby="installation-title" className="scroll-m-24">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div>
                <p className="text-sm font-semibold text-primary">02</p>
                <h2 id="installation-title" data-doc-heading className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                  {t("installTitle")}
                </h2>
                <p className="mt-3 text-base leading-7 text-muted-foreground">
                  {t("installDescription")}
                </p>
                <p className="mt-4 border-l-2 border-amber-500/60 pl-4 text-sm leading-6 text-muted-foreground">
                  {t("authNote")}
                </p>
              </div>
              <CodeBlock
                code="npm install @underverse-ui/pro"
                language="shell"
                filename="Terminal"
              />
            </div>
          </section>

          <section id="license-provider" aria-labelledby="license-provider-title" className="scroll-m-24">
            <div className="border-b border-border/70 pb-6">
              <p className="text-sm font-semibold text-primary">03</p>
              <h2 id="license-provider-title" data-doc-heading className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                {t("licenseTitle")}
              </h2>
              <p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">
                {t("licenseDescription")}
              </p>
            </div>
            <div className="mt-6">
              <CodeBlock code={LICENSE_EXAMPLE} language="tsx" filename="ProBoundary.tsx" />
            </div>
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-border/70 bg-muted/25 p-4 text-sm leading-6 text-muted-foreground">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <p>{t("licenseNote")}</p>
            </div>
          </section>

          <section id="modules" aria-labelledby="modules-title" className="scroll-m-24">
            <div className="border-b border-border/70 pb-6">
              <p className="text-sm font-semibold text-primary">04</p>
              <h2 id="modules-title" data-doc-heading className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                {t("modulesTitle")}
              </h2>
              <p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">
                {t("modulesDescription")}
              </p>
            </div>

            <div className="divide-y divide-border/70">
              {PRO_MODULES.map((module, index) => (
                <article key={module.key} className="grid gap-4 py-6 sm:grid-cols-[2rem_minmax(0,1fr)_auto] sm:items-start">
                  <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">
                      {t(translationPath(`modules.${module.key}.title`))}
                    </h3>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                      {t(translationPath(`modules.${module.key}.description`))}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-primary">
                      <span translate="no">{module.importPath}</span>
                      <span translate="no">{module.feature}</span>
                    </div>
                  </div>
                  <span className="w-fit rounded-full border border-border bg-muted/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t(translationPath(`moduleStatus.${module.status}`))}
                  </span>
                </article>
              ))}
            </div>
          </section>

          <section id="production-boundary" aria-labelledby="production-boundary-title" className="scroll-m-24">
            <p className="text-sm font-semibold text-primary">05</p>
            <h2 id="production-boundary-title" data-doc-heading className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
              {t("productionTitle")}
            </h2>
            <p className="mt-3 max-w-3xl text-base leading-7 text-muted-foreground">
              {t("productionDescription")}
            </p>

            <div className="mt-7 grid border-y border-border/70 md:grid-cols-2 md:divide-x md:divide-border/70">
              <div className="py-6 md:pr-7">
                <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-foreground">{t("readyTitle")}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("readyDescription")}</p>
              </div>
              <div className="border-t border-border/70 py-6 md:border-t-0 md:pl-7">
                <TriangleAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold text-foreground">{t("blockedTitle")}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("blockedDescription")}</p>
              </div>
            </div>
          </section>

          <section id="deployment" aria-labelledby="deployment-title" className="scroll-m-24">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)]">
              <div>
                <p className="text-sm font-semibold text-primary">06</p>
                <h2 id="deployment-title" data-doc-heading className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
                  {t("deploymentTitle")}
                </h2>
                <p className="mt-3 text-base leading-7 text-muted-foreground">
                  {t("deploymentDescription")}
                </p>
              </div>

              <ol className="space-y-4">
                {DEPLOYMENT_CHECKS.map((item, index) => (
                  <li key={item} className="flex gap-4 border-b border-border/60 pb-4 last:border-b-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/8 font-mono text-[11px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <p className="pt-0.5 text-sm leading-6 text-muted-foreground">
                      {t(translationPath(`deployment.${item}`))}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-8 flex items-start gap-3 border-l-2 border-primary/60 bg-primary/5 px-5 py-4">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-semibold text-foreground">{t("securityNoteTitle")}</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("securityNote")}</p>
              </div>
            </div>
          </section>

          <div className="border-t border-border/70 pt-8">
            <Link
              href={`/${locale}/docs/underverse#components`}
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {t("browseFreeComponents")}
            </Link>
          </div>
        </div>
      </article>
    </DocsLayout>
  );
}
