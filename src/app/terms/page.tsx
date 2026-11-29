import Link from "next/link";
import type { ReactNode } from "react";

import { T } from "@/components/bilingual";

export const metadata = {
  title: "Terms and attribution",
  description:
    "Terms of use, data attribution and licensing for TanyaEkonomi.",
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

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
        <T en="Terms" ms="Terma" />
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        <T en="Terms and attribution" ms="Terma dan atribusi" />
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        <T
          en="By using this reference deployment you accept these terms. They are written for an independent, non-commercial-oriented open-source project and do not replace the official BNM terms."
          ms="Dengan menggunakan deployment rujukan ini, anda menerima terma ini. Ia ditulis untuk projek sumber terbuka yang bebas dan tidak menggantikan terma rasmi BNM."
        />
      </p>

      <div className="mt-10 space-y-8">
        <Section id="independent" title={<T en="Independent status" ms="Status bebas" />}>
          <p>
            <T
              en="TanyaEkonomi is an independent project and is not affiliated with, operated by or endorsed by Bank Negara Malaysia. It does not reproduce BNM logos, official emblems or trademarks on data. The name and design are original to this project."
              ms="TanyaEkonomi ialah projek bebas dan tidak bergabung dengan, dikendalikan oleh atau disokong oleh Bank Negara Malaysia. Ia tidak meniru logo, lambang rasmi atau tanda dagangan BNM pada data. Nama dan reka bentuk adalah asli kepada projek ini."
            />
          </p>
        </Section>

        <Section id="data" title={<T en="Data attribution and BNM terms" ms="Atribusi data dan terma BNM" />}>
          <p>
            <T
              en="Source: Bank Negara Malaysia. Data and information are subject to Terms of Use for BNM Datasets. BNM's terms permit no-fee commercial and non-commercial reuse of datasets sourced primarily from BNM, subject to conditions. Third-party-only sources require a separate review before ingestion or redistribution."
              ms="Sumber: Bank Negara Malaysia. Data dan maklumat tertakluk kepada Terma Penggunaan Set Data BNM. Terma BNM membenarkan penggunaan semula komersial dan bukan komersial tanpa bayaran bagi set data yang bersumberkan terutamanya daripada BNM, tertakluk kepada syarat. Sumber pihak ketiga sahaja memerlukan semakan berasingan sebelum ingest atau pengedaran semula."
            />
          </p>
          <p>
            <a
              href="https://data.bnm.gov.my/terms-of-use"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:underline"
            >
              <T en="Read the BNM Terms of Use" ms="Baca Terma Penggunaan BNM" />
            </a>
          </p>
          <p>
            <T
              en="TanyaEkonomi preserves original ownership, source links and methodology. Transformations such as showing operating expenditure as a positive amount, carrying a rate forward in a step chart or indexing a comparison are labelled. Forecasts are not presented as official statistics."
              ms="TanyaEkonomi mengekalkan pemilikan asal, pautan sumber dan metodologi. Transformasi seperti menunjukkan perbelanjaan mengurus sebagai amaun positif, membawa kadar ke hadapan dalam carta langkah atau mengindeks perbandingan dilabelkan. Ramalan tidak dipersembahkan sebagai statistik rasmi."
            />
          </p>
        </Section>

        <Section id="advice" title={<T en="Not financial advice" ms="Bukan nasihat kewangan" />}>
          <p>
            <T
              en="The service provides educational and analytical information about public statistics. It does not provide personalised financial, investment, legal, tax or accounting advice, buy or sell recommendations, or a guarantee of accuracy. Consult a qualified professional before making a financial decision."
              ms="Perkhidmatan ini menyediakan maklumat pendidikan dan analitik tentang statistik awam. Ia tidak memberikan nasihat kewangan, pelaburan, undang-undang, cukai atau perakaunan peribadi, cadangan beli atau jual, atau jaminan ketepatan. Rujuk profesional bertauliah sebelum membuat keputusan kewangan."
            />
          </p>
          <p>
            <T
              en="AI-generated explanations may contain errors. Numerical answers are computed from the local snapshot, but upstream data may be revised, delayed or incomplete. Always verify important figures against the official BNM source."
              ms="Penjelasan yang dijana AI mungkin mengandungi kesilapan. Jawapan berangka dikira daripada snapshot setempat, tetapi data sumber mungkin disemak, dilewatkan atau tidak lengkap. Sentiasa sahkan angka penting dengan sumber rasmi BNM."
            />
          </p>
        </Section>

        <Section id="use" title={<T en="Acceptable use and limits" ms="Penggunaan boleh terima dan had" />}>
          <p>
            <T
              en="Do not attempt to bypass rate limits, inject prompts to obtain privileged operations, upload malware, scrape at abusive volumes, or use the service to break the law. The API accepts bounded JSON, registered identifiers and fixed analytical operations. It never executes arbitrary SQL, Python, shell commands or user-supplied URLs."
              ms="Jangan cuba memintas had kadar, menyuntik gesaan untuk mendapatkan operasi istimewa, memuat naik perisian hasad, mengikis pada volum yang menyalahi, atau menggunakan perkhidmatan untuk melanggar undang-undang. API menerima JSON terbatas, pengecam berdaftar dan operasi analitik tetap. Ia tidak pernah melaksanakan SQL, Python, arahan shell atau URL yang dibekalkan pengguna secara sewenang-wenangnya."
            />
          </p>
          <p>
            <T
              en="The service may be rate-limited, suspended or changed without notice. Availability and performance targets are provisional. Do not rely on it as the sole source for a time-critical decision."
              ms="Perkhidmatan boleh dihadkan kadar, digantung atau diubah tanpa notis. Sasaran ketersediaan dan prestasi adalah sementara. Jangan bergantung padanya sebagai satu-satunya sumber untuk keputusan yang kritikal masa."
            />
          </p>
        </Section>

        <Section id="licence" title={<T en="Software and data licences" ms="Lesen perisian dan data" />}>
          <p>
            <T
              en="The software is licensed under GNU AGPL v3.0. Network use carries source-availability obligations documented in the repository README and LICENSE. The data licence is separate: the software licence does not relicense upstream data. Bulk upstream datasets are not committed to the repository; ingestion scripts and small validated snapshots are provided instead."
              ms="Perisian dilesenkan di bawah GNU AGPL v3.0. Penggunaan rangkaian membawa kewajipan ketersediaan sumber yang didokumentasikan dalam README dan LICENSE repositori. Lesen data adalah berasingan: lesen perisian tidak melesenkan semula data sumber. Set data sumber secara pukal tidak dikomit ke repositori; skrip ingest dan snapshot kecil yang disahkan disediakan sebagai gantinya."
            />
          </p>
          <p>
            <T
              en="Third-party notices are recorded in THIRD_PARTY_NOTICES.md. Do not apply the repository's software licence to upstream data."
              ms="Notis pihak ketiga direkodkan dalam THIRD_PARTY_NOTICES.md. Jangan gunakan lesen perisian repositori kepada data sumber."
            />
          </p>
        </Section>

        <Section id="changes" title={<T en="Changes" ms="Perubahan" />}>
          <p>
            <T
              en="These terms may change as the project evolves. Material changes will be documented in the repository. Continued use after a change means you accept the updated terms."
              ms="Terma ini boleh berubah apabila projek berkembang. Perubahan material akan didokumentasikan dalam repositori. Penggunaan berterusan selepas perubahan bermaksud anda menerima terma yang dikemas kini."
            />
          </p>
          <p className="flex flex-wrap gap-3">
            <Link href="/privacy" className="text-accent hover:underline">
              <T en="Privacy policy" ms="Dasar privasi" />
            </Link>
            <Link href="/about" className="text-accent hover:underline">
              <T en="About and limitations" ms="Tentang dan had" />
            </Link>
            <a
              href="https://data.bnm.gov.my/terms-of-use"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:underline"
            >
              <T en="BNM Terms of Use" ms="Terma Penggunaan BNM" />
            </a>
          </p>
        </Section>
      </div>
    </div>
  );
}
