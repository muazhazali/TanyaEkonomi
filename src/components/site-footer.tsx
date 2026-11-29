import Link from "next/link";

import { T } from "./bilingual";
import { getSnapshotInfo } from "@/lib/snapshot";

const TERMS_URL = "https://data.bnm.gov.my/terms-of-use";
const SOURCE_URL = "https://data.bnm.gov.my/";

export function SiteFooter() {
  const snapshot = getSnapshotInfo();
  const year = snapshot.generated_at.slice(0, 4);

  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="text-sm font-bold tracking-tight">TanyaEkonomi</p>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted">
              <T
                en="From official Malaysian financial data to understandable insights in one conversation. Independent, open source and built for verification."
                ms="Daripada data kewangan rasmi Malaysia kepada pandangan yang mudah difahami dalam satu perbualan. Bebas, sumber terbuka dan dibina untuk pengesahan."
              />
            </p>
            <p className="mt-4 text-xs leading-5 text-muted">
              <T
                en="Source: Bank Negara Malaysia. Data and information are subject to Terms of Use for BNM Datasets."
                ms="Sumber: Bank Negara Malaysia. Data dan maklumat tertakluk kepada Terma Penggunaan untuk Set Data BNM."
              />{" "}
              <a
                href={TERMS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                <T en="Terms of Use" ms="Terma Penggunaan" />
              </a>
            </p>
            <p className="mt-2 font-mono text-[11px] text-muted">
              <T en="Data snapshot" ms="Snapshot data" />: {snapshot.snapshot_id} ·{" "}
              {snapshot.dataset_count} <T en="datasets" ms="set data" />
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-col gap-2 text-sm">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">
              <T en="Explore" ms="Jelajah" />
            </p>
            <Link href="/" className="text-muted hover:text-foreground">
              <T en="Chat" ms="Sembang" />
            </Link>
            <Link href="/datasets" className="text-muted hover:text-foreground">
              <T en="Validated datasets" ms="Set data disahkan" />
            </Link>
            <Link href="/about" className="text-muted hover:text-foreground">
              <T en="About and limitations" ms="Tentang dan had" />
            </Link>
            <a
              href={SOURCE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted hover:text-foreground"
            >
              <T en="BNM open data" ms="Data terbuka BNM" />
            </a>
          </nav>

          <nav aria-label="Legal" className="flex flex-col gap-2 text-sm">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">
              <T en="Legal" ms="Perundangan" />
            </p>
            <Link href="/privacy" className="text-muted hover:text-foreground">
              <T en="Privacy" ms="Privasi" />
            </Link>
            <Link href="/terms" className="text-muted hover:text-foreground">
              <T en="Terms and attribution" ms="Terma dan atribusi" />
            </Link>
            <Link href="/about#licence" className="text-muted hover:text-foreground">
              <T en="Software licence (AGPL-3.0)" ms="Lesen perisian (AGPL-3.0)" />
            </Link>
            <Link href="/about#security" className="text-muted hover:text-foreground">
              <T en="Security" ms="Keselamatan" />
            </Link>
          </nav>
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <p className="text-xs leading-5 text-muted">
            <T
              en="TanyaEkonomi is an independent project and is not affiliated with, operated by or endorsed by Bank Negara Malaysia. AI-generated explanations may contain errors. Information is provided for educational and analytical purposes, not personalised financial or investment advice."
              ms="TanyaEkonomi ialah projek bebas dan tidak bergabung dengan, dikendalikan oleh atau disokong oleh Bank Negara Malaysia. Penjelasan yang dijana AI mungkin mengandungi kesilapan. Maklumat disediakan untuk tujuan pendidikan dan analitik, bukan nasihat kewangan atau pelaburan peribadi."
            />
          </p>
          <p className="mt-3 text-xs text-muted">
            © {year} TanyaEkonomi.{" "}
            <T
              en="Software under GNU AGPL v3.0; upstream data is separately licensed and attributed."
              ms="Perisian di bawah GNU AGPL v3.0; data sumber dilesenkan dan diatribusikan secara berasingan."
            />
          </p>
        </div>
      </div>
    </footer>
  );
}
