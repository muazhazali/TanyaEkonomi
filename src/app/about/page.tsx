import Link from "next/link";
import type { ReactNode } from "react";

import { T } from "@/components/bilingual";
import { ArrowRightIcon, GithubIcon } from "@/components/icons";

export const metadata = {
  title: "About",
  description:
    "TanyaEkonomi is an independent, bilingual, open-source assistant for validated Bank Negara Malaysia datasets.",
};

const REPOSITORY_URL =
  process.env.NEXT_PUBLIC_REPOSITORY_URL || "https://github.com/";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border pt-8">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-6 text-muted">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
        <T en="About" ms="Tentang" />
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
        <T
          en="Official data, understandable answers"
          ms="Data rasmi, jawapan yang mudah difahami"
        />
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">
        <T
          en="TanyaEkonomi is an independent, open-source Malaysian financial data assistant. It helps people find and understand official statistics without needing SQL, Python or specialist knowledge. Every number is computed from a validated local snapshot and linked back to its source."
          ms="TanyaEkonomi ialah pembantu data kewangan Malaysia yang bebas dan sumber terbuka. Ia membantu orang ramai mencari dan memahami statistik rasmi tanpa perlu SQL, Python atau pengetahuan pakar. Setiap nombor dikira daripada snapshot setempat yang disahkan dan dipautkan kembali kepada sumbernya."
        />
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          {
            en: "Deterministic numbers",
            ms: "Nombor deterministik",
            detail: {
              en: "The model does not do arithmetic. Typed tools run fixed queries against approved data.",
              ms: "Model tidak melakukan aritmetik. Alat bertaip menjalankan pertanyaan tetap terhadap data yang diluluskan.",
            },
          },
          {
            en: "Bilingual by design",
            ms: "Dwibahasa secara reka bentuk",
            detail: {
              en: "Bahasa Melayu and English questions are supported, with an independent UI language control.",
              ms: "Soalan Bahasa Melayu dan Inggeris disokong, dengan kawalan bahasa antara muka yang bebas.",
            },
          },
          {
            en: "Verifiable",
            ms: "Boleh disahkan",
            detail: {
              en: "Answers carry units, periods, snapshot IDs, source links and BNM attribution.",
              ms: "Jawapan membawa unit, tempoh, ID snapshot, pautan sumber dan atribusi BNM.",
            },
          },
        ].map((item) => (
          <div key={item.en} className="rounded-lg border border-border bg-surface p-4">
            <p className="text-sm font-semibold">
              <T en={item.en} ms={item.ms} />
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              <T en={item.detail.en} ms={item.detail.ms} />
            </p>
          </div>
        ))}
      </div>

      <div className="mt-10 space-y-8">
        <Section id="mission" title={<T en="Mission and scope" ms="Misi dan skop" />}>
          <p>
            <T
              en="The goal is to make Malaysia's public financial statistics discoverable and interpretable while keeping the analytical path transparent. The reference deployment covers eight validated datasets: OPR decisions, annual federal finance, payment channels, international reserves, Kijang Emas prices, SRR decisions, monthly exchange rates and monetary aggregates."
              ms="Matlamatnya adalah menjadikan statistik kewangan awam Malaysia mudah ditemui dan difahami sambil mengekalkan laluan analitik yang telus. Deployment rujukan merangkumi lapan set data yang disahkan: keputusan OPR, kewangan persekutuan tahunan, saluran pembayaran, rizab antarabangsa, harga Kijang Emas, keputusan SRR, kadar pertukaran bulanan dan agregat monetari."
            />
          </p>
          <p>
            <T
              en="The assistant answers descriptive questions: latest values, values at a date, trends, simple statistics and compatible comparisons. It does not forecast, give investment advice, or answer from topics outside the validated snapshot. Those limits are deliberate."
              ms="Pembantu ini menjawab soalan deskriptif: nilai terkini, nilai pada tarikh tertentu, trend, statistik ringkas dan perbandingan yang serasi. Ia tidak meramal, memberi nasihat pelaburan, atau menjawab daripada topik di luar snapshot yang disahkan. Had ini adalah sengaja."
            />
          </p>
        </Section>

        <Section id="architecture" title={<T en="Architecture" ms="Seni bina" />}>
          <p>
            <T
              en="The public frontend is Next.js. The production API is a FastAPI service in backend/, which owns request validation, rate limiting, deterministic query execution, provenance and CSV export. The Next.js API routes proxy to FastAPI when it is configured and provide an offline deterministic fallback for local UI development."
              ms="Bahagian hadapan awam ialah Next.js. API pengeluaran ialah perkhidmatan FastAPI dalam backend/, yang memegang pengesahan permintaan, had kadar, pelaksanaan pertanyaan deterministik, asal usul dan eksport CSV. Laluan API Next.js memproksi ke FastAPI apabila dikonfigurasikan dan menyediakan alternatif deterministik luar talian untuk pembangunan UI setempat."
            />
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <T
                en="A scheduled ingestion job fetches only registered BNM CSV URLs, validates schema, dates, numbers and row counts, and publishes an immutable snapshot with checksums."
                ms="Kerja ingest berjadual hanya mengambil URL CSV BNM yang berdaftar, mengesahkan skema, tarikh, nombor dan bilangan baris, serta menerbitkan snapshot tidak berubah dengan jumlah semak."
              />
            </li>
            <li>
              <T
                en="The API retrieves metadata, resolves a registered series and runs a fixed, parameterised query. It never executes arbitrary SQL or Python from a user or model."
                ms="API mendapatkan metadata, menyelesaikan siri berdaftar dan menjalankan pertanyaan berparameter yang tetap. Ia tidak pernah melaksanakan SQL atau Python sewenang-wenangnya daripada pengguna atau model."
              />
            </li>
            <li>
              <T
                en="The response is assembled from typed evidence, charts and accessible tables. Sources, units, observation dates and snapshot IDs are attached before rendering."
                ms="Respons dibina daripada bukti bertaip, carta dan jadual boleh akses. Sumber, unit, tarikh pemerhatian dan ID snapshot dilampirkan sebelum dipaparkan."
              />
            </li>
          </ol>
          <p>
            <T
              en="The reference snapshot is small enough to run offline. Production hardening would add a restricted query worker, DuckDB or equivalent analytical engine, OS-level resource limits and a read-only snapshot mount."
              ms="Snapshot rujukan cukup kecil untuk dijalankan luar talian. Pengukuhan pengeluaran akan menambah pekerja pertanyaan terhad, DuckDB atau enjin analitik setara, had sumber peringkat OS dan lekapan snapshot baca sahaja."
            />
          </p>
        </Section>

        <Section id="data" title={<T en="Data and attribution" ms="Data dan atribusi" />}>
          <p>
            <T
              en="Source: Bank Negara Malaysia (data.bnm.gov.my). Data and information are subject to the Terms of Use for BNM Datasets. TanyaEkonomi does not reproduce BNM logos or imply endorsement. The software is independent of the data licence."
              ms="Sumber: Bank Negara Malaysia (data.bnm.gov.my). Data dan maklumat tertakluk kepada Terma Penggunaan Set Data BNM. TanyaEkonomi tidak meniru logo BNM atau mengandaikan sokongan. Perisian ini bebas daripada lesen data."
            />
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href="https://data.bnm.gov.my/terms-of-use"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-surface"
            >
              <T en="BNM Terms of Use" ms="Terma Penggunaan BNM" />
            </a>
            <Link
              href="/datasets"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-surface"
            >
              <T en="Browse datasets" ms="Semak set data" />
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Section>

        <Section id="limitations" title={<T en="Limitations" ms="Had" />}>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <T
                en="Coverage is intentionally small. A dataset is only queryable after its schema, units and series dimensions have been reviewed."
                ms="Liputan adalah kecil secara sengaja. Set data hanya boleh ditanya selepas skema, unit dan dimensi siri disemak."
              />
            </li>
            <li>
              <T
                en="The assistant describes data. It does not establish causality, forecast future values or provide personalised financial advice."
                ms="Pembantu ini menerangkan data. Ia tidak membuktikan sebab akibat, meramal nilai masa depan atau memberi nasihat kewangan peribadi."
              />
            </li>
            <li>
              <T
                en="Upstream revisions, publication delays and missing values are preserved honestly. The latest observation may not be today's value."
                ms="Semakan sumber, kelewatan penerbitan dan nilai hilang dipelihara secara jujur. Pemerhatian terkini mungkin bukan nilai hari ini."
              />
            </li>
            <li>
              <T
                en="The reference deployment is a specification implementation, not a security-audited production service. Review the security documentation before a public launch."
                ms="Deployment rujukan ialah pelaksanaan spesifikasi, bukan perkhidmatan pengeluaran yang telah diaudit keselamatan. Semak dokumentasi keselamatan sebelum pelancaran awam."
              />
            </li>
          </ul>
        </Section>

        <Section id="security" title={<T en="Security" ms="Keselamatan" />}>
          <p>
            <T
              en="Public requests are bounded by rate limits, payload limits, concurrency caps and timeouts. The analytical engine accepts only registered dataset and series identifiers, fixed operations and bounded dates. There is no raw SQL, Python, shell or arbitrary URL tool. Responses are rendered from typed blocks, not raw model HTML."
              ms="Permintaan awam dihadkan oleh had kadar, had muatan, had serentak dan tamat masa. Enjin analitik hanya menerima pengecam set data dan siri berdaftar, operasi tetap dan tarikh terbatas. Tiada alat SQL, Python, shell atau URL sewenang-wenangnya. Respons dipaparkan daripada blok bertaip, bukan HTML mentah model."
            />
          </p>
          <p>
            <T
              en="Report vulnerabilities privately through the repository's security policy. Do not include production data, credentials or personal information in public issues."
              ms="Laporkan kerentanan secara peribadi melalui dasar keselamatan repositori. Jangan sertakan data pengeluaran, kelayakan atau maklumat peribadi dalam isu awam."
            />
          </p>
        </Section>

        <Section id="licence" title={<T en="Licence" ms="Lesen" />}>
          <p>
            <T
              en="The software is licensed under GNU AGPL v3.0. Network use carries source-availability obligations; see the repository LICENSE and README. The upstream data is not relicensed by the software licence and remains subject to BNM's terms."
              ms="Perisian dilesenkan di bawah GNU AGPL v3.0. Penggunaan rangkaian membawa kewajipan ketersediaan sumber; lihat LICENSE dan README repositori. Data sumber tidak dilesenkan semula oleh lesen perisian dan kekal tertakluk kepada terma BNM."
            />
          </p>
        </Section>

        <Section id="source" title={<T en="Source code" ms="Kod sumber" />}>
          <p>
            <T
              en="The repository contains the Next.js frontend, the FastAPI backend in backend/, the ingestion scripts, shared registry, tests and deployment documentation."
              ms="Repositori mengandungi bahagian hadapan Next.js, backend FastAPI dalam backend/, skrip ingest, pendaftaran kongsi, ujian dan dokumentasi deployment."
            />
          </p>
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs font-semibold text-background"
          >
            <GithubIcon className="h-4 w-4" />
            <T en="Open the repository" ms="Buka repositori" />
          </a>
        </Section>
      </div>

      <p className="mt-10 rounded-lg border border-border bg-surface p-4 text-xs leading-5 text-muted">
        <T
          en="TanyaEkonomi is an independent project and is not affiliated with, operated by or endorsed by Bank Negara Malaysia. AI-generated explanations may contain errors. Information is provided for educational and analytical purposes, not personalised financial or investment advice."
          ms="TanyaEkonomi ialah projek bebas dan tidak bergabung dengan, dikendalikan oleh atau disokong oleh Bank Negara Malaysia. Penjelasan yang dijana AI mungkin mengandungi kesilapan. Maklumat disediakan untuk tujuan pendidikan dan analitik, bukan nasihat kewangan atau pelaburan peribadi."
        />
      </p>
    </div>
  );
}
