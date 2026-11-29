import Link from "next/link";
import type { ReactNode } from "react";

import { T } from "@/components/bilingual";

export const metadata = {
  title: "Privacy",
  description:
    "How TanyaEkonomi handles questions, browser storage, operational logs and AI provider processing.",
};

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

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
        <T en="Privacy" ms="Privasi" />
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        <T en="Privacy policy" ms="Dasar privasi" />
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        <T
          en="This policy describes the reference deployment. It is written to be read, not to hide behind legal language. Last updated: 29 November 2026."
          ms="Dasar ini menerangkan deployment rujukan. Ia ditulis untuk dibaca, bukan untuk bersembunyi di sebalik bahasa undang-undang. Dikemas kini terakhir: 29 November 2026."
        />
      </p>

      <div className="mt-10 space-y-8">
        <Section id="anonymous" title={<T en="Anonymous by default" ms="Tanpa nama secara lalai" />}>
          <p>
            <T
              en="The MVP has no accounts, sign-in or user profiles. We do not ask for your name, email address, phone number or payment details. The public chat is available without registration."
              ms="MVP tidak mempunyai akaun, log masuk atau profil pengguna. Kami tidak meminta nama, alamat e-mel, nombor telefon atau butiran pembayaran anda. Sembang awam tersedia tanpa pendaftaran."
            />
          </p>
        </Section>

        <Section id="browser-storage" title={<T en="What stays in your browser" ms="Apa yang kekal dalam pelayar anda" />}>
          <p>
            <T
              en="Conversation history is stored in your browser's local storage so it survives a page reload on the same device. It is not synchronised across devices. Anyone with access to the device and browser profile may be able to read it."
              ms="Sejarah perbualan disimpan dalam storan setempat pelayar anda supaya ia kekal selepas muat semula halaman pada peranti yang sama. Ia tidak disegerakkan merentas peranti. Sesiapa yang mempunyai akses kepada peranti dan profil pelayar mungkin boleh membacanya."
            />
          </p>
          <p>
            <T
              en="Use the “Clear history” control in the composer to delete it. You can also clear site data in your browser. TanyaEkonomi does not retain the chat text on the server."
              ms="Gunakan kawalan “Kosongkan sejarah” dalam komposer untuk memadamnya. Anda juga boleh mengosongkan data tapak dalam pelayar. TanyaEkonomi tidak menyimpan teks sembang di pelayan."
            />
          </p>
          <p>
            <T
              en="We also store your theme preference, UI language preference and an anonymous session identifier. These are used only to render the interface and enforce per-session rate limits."
              ms="Kami juga menyimpan pilihan tema, pilihan bahasa antara muka dan pengecam sesi tanpa nama. Ini hanya digunakan untuk memaparkan antara muka dan melaksanakan had kadar setiap sesi."
            />
          </p>
        </Section>

        <Section id="ai-provider" title={<T en="AI provider processing" ms="Pemprosesan pembekal AI" />}>
          <p>
            <T
              en="The production design uses a configurable AI provider (default: Ollama Cloud). When narration is enabled, the service sends only the necessary question text, selected metadata and bounded evidence needed to produce an explanation. It does not send the full raw dataset or your browser history."
              ms="Reka bentuk pengeluaran menggunakan pembekal AI yang boleh dikonfigurasikan (lalai: Ollama Cloud). Apabila narasi diaktifkan, perkhidmatan hanya menghantar teks soalan yang perlu, metadata terpilih dan bukti terbatas yang diperlukan untuk menghasilkan penjelasan. Ia tidak menghantar set data mentah penuh atau sejarah pelayar anda."
            />
          </p>
          <p>
            <T
              en="Provider processing location and retention depend on the configured provider and account. Review the provider's terms before deployment. The deterministic answer, chart, table and source links are generated locally from the validated snapshot; numbers are not produced by the model."
              ms="Lokasi pemprosesan dan penyimpanan pembekal bergantung pada pembekal dan akaun yang dikonfigurasikan. Semak terma pembekal sebelum deployment. Jawapan deterministik, carta, jadual dan pautan sumber dijana secara setempat daripada snapshot yang disahkan; nombor tidak dihasilkan oleh model."
            />
          </p>
          <p>
            <T
              en="Do not enter sensitive personal, financial or confidential information. The assistant is designed for public statistics, not private records."
              ms="Jangan masukkan maklumat peribadi, kewangan atau sulit yang sensitif. Pembantu ini direka untuk statistik awam, bukan rekod peribadi."
            />
          </p>
        </Section>

        <Section id="logs" title={<T en="Operational logs" ms="Log operasi" />}>
          <p>
            <T
              en="We keep minimal operational events such as request counts, latency, HTTP error codes, worker timeouts and rate-limit counters. We do not log full prompts, full responses or raw IP addresses. Identifiers are hashed. The default retention is 14 days and is configurable."
              ms="Kami menyimpan peristiwa operasi minimum seperti bilangan permintaan, kependaman, kod ralat HTTP, tamat masa pekerja dan kaunter had kadar. Kami tidak mencatat gesaan penuh, respons penuh atau alamat IP mentah. Pengecam dicincang. Penyimpanan lalai ialah 14 hari dan boleh dikonfigurasikan."
            />
          </p>
        </Section>

        <Section id="analytics" title={<T en="Analytics and tracking" ms="Analitik dan penjejakan" />}>
          <p>
            <T
              en="There are no third-party analytics or advertising scripts by default. If optional privacy-respecting analytics are added later, this page will name the provider, the events collected and the retention period before they are enabled."
              ms="Tiada skrip analitik atau pengiklanan pihak ketiga secara lalai. Jika analitik pilihan yang menghormati privasi ditambah kemudian, halaman ini akan menyatakan pembekal, peristiwa yang dikumpul dan tempoh penyimpanan sebelum ia diaktifkan."
            />
          </p>
        </Section>

        <Section id="security" title={<T en="Security" ms="Keselamatan" />}>
          <p>
            <T
              en="The service applies rate limits, payload limits, timeouts and concurrency caps. Analytical tools accept only registered identifiers and fixed operations. Secrets are kept server-side and are not sent to the browser. No system can promise perfect security; report vulnerabilities privately rather than publicly."
              ms="Perkhidmatan menggunakan had kadar, had muatan, tamat masa dan had serentak. Alat analitik hanya menerima pengecam berdaftar dan operasi tetap. Rahsia disimpan di sebelah pelayan dan tidak dihantar ke pelayar. Tiada sistem boleh menjanjikan keselamatan sempurna; laporkan kerentanan secara peribadi, bukan secara awam."
            />
          </p>
        </Section>

        <Section id="changes" title={<T en="Changes and contact" ms="Perubahan dan hubungan" />}>
          <p>
            <T
              en="Material changes to this policy will be documented in the repository. For privacy questions, use the repository's private security or maintainer contact rather than posting personal information in a public issue."
              ms="Perubahan material kepada dasar ini akan didokumentasikan dalam repositori. Untuk soalan privasi, gunakan hubungan keselamatan peribadi atau penyelenggara repositori dan jangan siarkan maklumat peribadi dalam isu awam."
            />
          </p>
          <p>
            <Link href="/terms" className="text-accent hover:underline">
              <T en="Read the terms and data attribution" ms="Baca terma dan atribusi data" />
            </Link>
          </p>
        </Section>
      </div>
    </div>
  );
}
