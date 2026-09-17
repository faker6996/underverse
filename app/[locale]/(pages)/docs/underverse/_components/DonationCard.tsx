"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  Heart,
  Copy,
  Check,
  Building2,
  User,
  CreditCard,
  QrCode,
  Sparkles,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import { cn } from "@/lib/utils/cn";

export const BANK_INFO = {
  name: "Trần Văn Bách",
  bank: "Techcombank",
  accountNumber: "19071075977013",
  qrImage: "/images/donate-qr.png",
};

interface DonationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DonationModal({ isOpen, onClose }: DonationModalProps) {
  const t = useTranslations("DocsUnderverse.docs");
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(BANK_INFO.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t("sponsorTitle")}
      size="sm"
    >
      <div className="space-y-4 pt-1">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("sponsorDescription")}
        </p>

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-border/80 bg-muted/20 p-4">
          <div className="relative overflow-hidden rounded-lg border border-border/80 bg-white p-2 shadow-sm dark:bg-zinc-950">
            <Image
              src={BANK_INFO.qrImage}
              alt="Techcombank Donation QR Code"
              width={200}
              height={200}
              className="h-48 w-48 object-contain"
              priority
            />
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            {t("scanQrHint")}
          </p>
        </div>

        {/* Bank Information */}
        <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card p-3 text-xs">
          <div className="flex items-center justify-between pb-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t("bank")}
            </span>
            <span className="font-semibold text-foreground">{BANK_INFO.bank}</span>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t("accountHolder")}
            </span>
            <span className="font-semibold text-foreground">{BANK_INFO.name}</span>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <CreditCard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t("accountNumber")}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                copied
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-muted text-foreground hover:bg-accent hover:text-primary",
              )}
              title={t("copyAccount")}
            >
              <span>{BANK_INFO.accountNumber}</span>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Thank You Note */}
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
          <Heart className="h-4 w-4 shrink-0 fill-rose-500 text-rose-500" aria-hidden="true" />
          <span className="font-medium">{t("sponsorThanks")}</span>
        </div>
      </div>
    </Modal>
  );
}

interface DonationCardProps {
  variant?: "sidebar" | "section" | "compact";
  className?: string;
}

export default function DonationCard({
  variant = "sidebar",
  className,
}: DonationCardProps) {
  const t = useTranslations("DocsUnderverse.docs");
  const [copied, setCopied] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(BANK_INFO.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  if (variant === "section") {
    return (
      <>
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-500/5 via-card to-primary/5 p-6 sm:p-8 shadow-sm",
            className,
          )}
        >
          <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-center">
            {/* QR Code Container */}
            <div className="flex flex-col items-center text-center">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="group relative block overflow-hidden rounded-xl border border-border/80 bg-white p-2.5 shadow-md transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-zinc-950"
                title={t("scanQrHint")}
              >
                <Image
                  src={BANK_INFO.qrImage}
                  alt="Donation QR Code"
                  width={200}
                  height={200}
                  className="h-48 w-48 object-contain"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-zinc-900 shadow">
                    <QrCode className="mr-1 inline-block h-3.5 w-3.5" />
                    Zoom
                  </span>
                </div>
              </button>
              <p className="mt-2.5 text-xs text-muted-foreground">
                {t("scanQrHint")}
              </p>
            </div>

            {/* Information & Details */}
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>{t("sponsor")}</span>
              </div>

              <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t("sponsorTitle")}
              </h2>

              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {t("sponsorDescription")}
              </p>

              <div className="mt-5 grid max-w-xl gap-3 rounded-xl border border-border/70 bg-card/80 p-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t("bank")}
                  </span>
                  <p className="font-semibold text-foreground">{BANK_INFO.bank}</p>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t("accountHolder")}
                  </span>
                  <p className="font-semibold text-foreground">{BANK_INFO.name}</p>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t("accountNumber")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopy}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 font-mono text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        copied && "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                      )}
                    >
                      <span>{BANK_INFO.accountNumber}</span>
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("sponsorThanks")}</span>
              </div>
            </div>
          </div>
        </div>

        <DonationModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      </>
    );
  }

  // Sidebar / compact variant (for PageToc or sidebar placement)
  return (
    <>
      <section
        className={cn(
          "rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 transition-colors hover:border-rose-500/30 dark:bg-rose-500/5",
          className,
        )}
        aria-labelledby="sidebar-donation-title"
      >
        <div className="flex items-center justify-between">
          <h2
            id="sidebar-donation-title"
            className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
          >
            <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-hidden="true" />
            <span>{t("sponsor")}</span>
          </h2>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="text-[10px] font-medium text-rose-600 underline-offset-2 hover:underline dark:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            QR Zoom
          </button>
        </div>

        {/* QR Code thumbnail */}
        <div className="mt-2.5 flex justify-center">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="group relative overflow-hidden rounded-lg border border-border/80 bg-white p-1.5 shadow-sm transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-zinc-950"
            title={t("scanQrHint")}
          >
            <Image
              src={BANK_INFO.qrImage}
              alt="Donation QR Code"
              width={140}
              height={140}
              className="h-32 w-32 object-contain"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="rounded bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-zinc-900">
                <QrCode className="mr-1 inline-block h-3 w-3" />
                {t("sponsor")}
              </span>
            </div>
          </button>
        </div>

        {/* Bank details */}
        <div className="mt-2.5 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{t("bank")}:</span>
            <span className="font-semibold text-foreground">{BANK_INFO.bank}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">{t("accountHolder")}:</span>
            <span className="font-semibold text-foreground truncate max-w-[110px]" title={BANK_INFO.name}>
              {BANK_INFO.name}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 pt-0.5">
            <span className="text-muted-foreground">{t("accountNumber")}:</span>
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                copied
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-muted text-foreground hover:bg-accent",
              )}
              title={t("copyAccount")}
            >
              <span>{BANK_INFO.accountNumber}</span>
              {copied ? (
                <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <p className="mt-2 text-center text-[10px] font-medium text-muted-foreground">
          {t("sponsorThanks")}
        </p>
      </section>

      <DonationModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}
