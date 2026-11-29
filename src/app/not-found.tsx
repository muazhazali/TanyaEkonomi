import Link from "next/link";

import { T } from "@/components/bilingual";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-start px-4 py-20 sm:px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
        404
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        <T en="That page is not here" ms="Halaman itu tiada di sini" />
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        <T
          en="The page may have moved, or the dataset identifier is not registered. TanyaEkonomi does not guess at unknown datasets."
          ms="Halaman mungkin telah berpindah, atau pengecam set data tidak berdaftar. TanyaEkonomi tidak meneka set data yang tidak diketahui."
        />
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/"
          className="rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-contrast"
        >
          <T en="Back to chat" ms="Kembali ke sembang" />
        </Link>
        <Link
          href="/datasets"
          className="rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
        >
          <T en="Browse datasets" ms="Semak set data" />
        </Link>
      </div>
    </div>
  );
}
