import type {
  DatasetDef,
  DimensionDef,
  Frequency,
  GlossaryEntry,
  LocalizedText,
  MeasureKind,
  SeriesDef,
  UnitId,
} from "./types";

const L = (en: string, ms: string): LocalizedText => ({ en, ms });

const TERMS_URL = "https://data.bnm.gov.my/terms-of-use";
const SOURCE_URL = "https://data.bnm.gov.my/";
const catalogueUrl = (id: string) => `https://data.bnm.gov.my/data-catalogue/${id}`;
const csvUrl = (id: string) => `https://data.bnm.gov.my/dataset/${id}.csv`;
const parquetUrl = (id: string) => `https://data.bnm.gov.my/dataset/${id}.parquet`;

function S(
  datasetId: string,
  id: string,
  label: LocalizedText,
  measure: string,
  unit: UnitId,
  kind: MeasureKind,
  aliases: string[],
  extra: Partial<SeriesDef> = {},
): SeriesDef {
  return {
    id,
    datasetId,
    label,
    description: label,
    filters: {},
    measure,
    unit,
    kind,
    aggregation: "none",
    chart: kind === "rate" ? "step" : "line",
    aliases,
    keywords: [],
    ...extra,
  };
}

function dim(
  name: string,
  label: LocalizedText,
  values: Array<[string, LocalizedText]>,
): DimensionDef {
  return {
    name,
    label,
    values: values.map(([value, valueLabel]) => ({ value, label: valueLabel })),
  };
}

type DatasetInput = Omit<
  DatasetDef,
  | "id"
  | "sourceUrl"
  | "catalogueUrl"
  | "csvUrl"
  | "parquetUrl"
  | "termsUrl"
  | "status"
  | "queryable"
> & {
  status?: DatasetDef["status"];
  queryable?: boolean;
};

function D(id: string, input: DatasetInput): DatasetDef {
  return {
    id,
    sourceUrl: SOURCE_URL,
    catalogueUrl: catalogueUrl(id),
    csvUrl: csvUrl(id),
    parquetUrl: parquetUrl(id),
    termsUrl: TERMS_URL,
    status: "validated",
    queryable: true,
    ...input,
  };
}

const frequencyLabel: Record<Frequency, LocalizedText> = {
  event: L("Irregular / event", "Tidak tetap / peristiwa"),
  monthly: L("Monthly", "Bulanan"),
  annual: L("Annual", "Tahunan"),
  quarterly: L("Quarterly", "Suku tahunan"),
  daily: L("Daily", "Harian"),
  snapshot: L("Latest only", "Hanya terkini"),
};

const OPR = "opr_decisions";
const FINANCE = "federal_finance_annual";
const PAYMENTS = "payment_channels_monthly";
const RESERVES = "external_reserves_monthly";
const GOLD = "kijang_emas_monthly";
const SRR = "srr_decisions";
const FX = "exchangerates";
const MONEY = "monetary_aggregates_monthly";

const oprDataset = D(OPR, {
  title: L(
    "Overnight Policy Rate (OPR) Decisions",
    "Keputusan Kadar Dasar Semalaman (OPR)",
  ),
  description: L(
    "Every decision of the Monetary Policy Committee of Bank Negara Malaysia on the Overnight Policy Rate since May 2004, including the ceiling and floor rates of the interest rate corridor.",
    "Setiap keputusan Jawatankuasa Dasar Monetari Bank Negara Malaysia mengenai Kadar Dasar Semalaman sejak Mei 2004, termasuk kadar siling dan lantai koridor kadar faedah.",
  ),
  topic: L("Monetary policy", "Dasar monetari"),
  subtopic: L("Policy interest rate", "Kadar faedah dasar"),
  frequency: "event",
  methodology: L(
    "This dataset records every OPR decision by the Monetary Policy Committee from 26 May 2004, including decisions where the OPR was maintained. Each decision is recorded on the date it was announced, together with the resulting OPR level. The ceiling and floor of the interest rate corridor are set 25 basis points above and below the OPR.",
    "Set data ini merekodkan setiap keputusan OPR oleh Jawatankuasa Dasar Monetari dari 26 Mei 2004, termasuk keputusan untuk mengekalkan OPR. Setiap keputusan direkodkan pada tarikh ia diumumkan, bersama tahap OPR yang terhasil. Siling dan lantai koridor kadar faedah ditetapkan 25 mata asas di atas dan di bawah OPR.",
  ),
  variables: [
    dim("date", L("Decision date", "Tarikh keputusan"), []),
    dim("opr", L("Overnight Policy Rate", "Kadar Dasar Semalaman"), []),
    dim("corridor_ceiling", L("Corridor ceiling", "Siling koridor"), []),
    dim("corridor_floor", L("Corridor floor", "Lantai koridor"), []),
  ],
  measures: [
    { name: "opr", label: L("OPR", "OPR"), unit: "percent" },
    { name: "corridor_ceiling", label: L("Corridor ceiling", "Siling koridor"), unit: "percent" },
    { name: "corridor_floor", label: L("Corridor floor", "Lantai koridor"), unit: "percent" },
  ],
  series: [
    S(
      OPR,
      "opr",
      L("Overnight Policy Rate (OPR)", "Kadar Dasar Semalaman (OPR)"),
      "opr",
      "percent",
      "rate",
      [
        "opr",
        "overnight policy rate",
        "kadar dasar semalaman",
        "kadar dasar",
        "policy rate",
        "kadar faedah dasar",
        "opr decisions",
      ],
      { default: true },
    ),
    S(
      OPR,
      "opr_corridor_ceiling",
      L("OPR corridor ceiling", "Siling koridor OPR"),
      "corridor_ceiling",
      "percent",
      "rate",
      ["corridor ceiling", "siling koridor", "ceiling rate", "kadar siling"],
      { chart: "step" },
    ),
    S(
      OPR,
      "opr_corridor_floor",
      L("OPR corridor floor", "Lantai koridor OPR"),
      "corridor_floor",
      "percent",
      "rate",
      ["corridor floor", "lantai koridor", "floor rate", "kadar lantai"],
      { chart: "step" },
    ),
  ],
  aliases: ["opr", "monetary policy", "dasar monetari", "interest rate", "kadar faedah"],
  keywords: ["opr", "policy rate", "kadar dasar", "monetary policy", "interest rate"],
  defaultSeriesId: "opr",
  notes: [
    L(
      "OPR decisions are irregular events. The step chart carries a rate forward for display only; the table lists the actual decisions.",
      "Keputusan OPR ialah peristiwa tidak tetap. Carta langkah membawa kadar ke hadapan untuk paparan sahaja; jadual menyenaraikan keputusan sebenar.",
    ),
  ],
});

const financeItems: Array<[string, LocalizedText]> = [
  ["overall_balance", L("Overall surplus / deficit(-)", "Lebihan / defisit(-) keseluruhan")],
  ["overall_balance_current", L("Current balance", "Imbangan semasa")],
  ["overall_balance_current_revenue", L("Revenue", "Hasil")],
  ["overall_balance_current_opex", L("Operating expenditure", "Perbelanjaan mengurus")],
  ["overall_balance_net_devex", L("Net development expenditure", "Perbelanjaan pembangunan bersih")],
  ["overall_balance_net_devex_gross", L("Gross development expenditure", "Perbelanjaan pembangunan kasar")],
  ["overall_balance_net_devex_loan_recoveries", L("Loan recoveries", "Pemulihan pinjaman")],
  ["overall_balance_covid19_fund", L("COVID-19 Fund", "Kumpulan Wang COVID-19")],
  ["net_domestic_borrowing", L("Net domestic borrowing", "Pinjaman domestik bersih")],
  ["net_domestic_borrowing_gross", L("Gross domestic borrowing", "Pinjaman domestik kasar")],
  ["net_domestic_borrowing_repayment", L("Domestic repayments", "Bayaran balik domestik")],
  ["net_foreign_borrowing", L("Net foreign borrowing", "Pinjaman asing bersih")],
  ["net_foreign_borrowing_gross", L("Gross foreign borrowing", "Pinjaman asing kasar")],
  ["net_foreign_borrowing_repayment", L("Foreign repayments", "Bayaran balik asing")],
  ["use_of_assets", L("Use of assets", "Penggunaan aset")],
];

const financeDataset = D(FINANCE, {
  title: L(
    "Annual Federal Government Finance",
    "Kewangan Kerajaan Persekutuan Tahunan",
  ),
  description: L(
    "Federal Government revenue, expenditure, overall surplus or deficit and its financing for each year.",
    "Hasil, perbelanjaan, lebihan atau defisit keseluruhan dan pembiayaan Kerajaan Persekutuan bagi setiap tahun.",
  ),
  topic: L("Public finance", "Kewangan awam"),
  subtopic: L("Federal government finance", "Kewangan kerajaan persekutuan"),
  frequency: "annual",
  coverage: L("Federal Government", "Kerajaan Persekutuan"),
  methodology: L(
    "Federal Government finance is compiled on a modified cash basis from accounting records provided by the Accountant General's Department. It covers budgetary units including ministries, departments and the judiciary, and excludes state and local governments and statutory bodies. Expenditure, repayments and the COVID-19 Fund are stored as negative values so components aggregate consistently; the TanyaEkonomi view shows operating and development expenditure as positive amounts and labels that transformation.",
    "Kewangan Kerajaan Persekutuan disusun atas dasar tunai terubah suai daripada rekod perakaunan Jabatan Akauntan Negara. Ia merangkumi unit belanjawan termasuk kementerian, jabatan dan kehakiman, dan tidak termasuk kerajaan negeri, kerajaan tempatan dan badan berkanun. Perbelanjaan, bayaran balik dan Kumpulan Wang COVID-19 disimpan sebagai nilai negatif supaya komponen dapat dijumlahkan secara konsisten; paparan TanyaEkonomi menunjukkan perbelanjaan mengurus dan pembangunan sebagai nilai positif dan melabelkan transformasi tersebut.",
  ),
  variables: [
    dim("date", L("Year", "Tahun"), []),
    dim("item", L("Fiscal item", "Item fiskal"), financeItems),
    dim("item_level", L("Item hierarchy level", "Tahap hierarki item"), [
      ["0", L("Total", "Jumlah")],
      ["1", L("Part of total", "Bahagian jumlah")],
      ["2", L("Part of subtotal", "Bahagian subtotal")],
    ]),
    dim("value", L("Amount (RM)", "Amaun (RM)"), []),
  ],
  measures: [{ name: "value", label: L("Amount", "Amaun"), unit: "rm" }],
  series: [
    S(
      FINANCE,
      "federal_revenue",
      L("Federal government revenue", "Hasil kerajaan persekutuan"),
      "value",
      "rm",
      "flow",
      [
        "federal revenue",
        "federal government revenue",
        "government revenue",
        "hasil kerajaan persekutuan",
        "hasil persekutuan",
        "hasil kerajaan",
        "revenue",
      ],
      { filters: { item: "overall_balance_current_revenue" }, chart: "bar", default: true },
    ),
    S(
      FINANCE,
      "federal_opex",
      L("Federal operating expenditure", "Perbelanjaan mengurus persekutuan"),
      "value",
      "rm",
      "flow",
      [
        "operating expenditure",
        "federal operating expenditure",
        "opex",
        "perbelanjaan mengurus",
        "perbelanjaan operasi",
      ],
      {
        filters: { item: "overall_balance_current_opex" },
        chart: "bar",
        displayMultiplier: -1,
        transform: "absolute_outflow",
        notes: [
          L(
            "The source records outflows as negative. This series is shown as a positive amount for readability.",
            "Sumber merekodkan aliran keluar sebagai negatif. Siri ini dipaparkan sebagai amaun positif untuk keterbacaan.",
          ),
        ],
      },
    ),
    S(
      FINANCE,
      "federal_devex",
      L("Gross federal development expenditure", "Perbelanjaan pembangunan kasar persekutuan"),
      "value",
      "rm",
      "flow",
      [
        "development expenditure",
        "gross development expenditure",
        "devex",
        "perbelanjaan pembangunan",
        "perbelanjaan pembangunan kasar",
      ],
      {
        filters: { item: "overall_balance_net_devex_gross" },
        chart: "bar",
        displayMultiplier: -1,
        transform: "absolute_outflow",
        notes: [
          L(
            "The source records outflows as negative. This series is shown as a positive amount for readability.",
            "Sumber merekodkan aliran keluar sebagai negatif. Siri ini dipaparkan sebagai amaun positif untuk keterbacaan.",
          ),
        ],
      },
    ),
    S(
      FINANCE,
      "federal_balance",
      L("Overall federal balance", "Imbangan keseluruhan persekutuan"),
      "value",
      "rm",
      "flow",
      [
        "overall balance",
        "fiscal balance",
        "fiscal deficit",
        "deficit",
        "surplus",
        "imbangan keseluruhan",
        "defisit fiskal",
        "lebihan",
        "defisit",
      ],
      { filters: { item: "overall_balance" }, chart: "bar" },
    ),
    S(
      FINANCE,
      "federal_current_balance",
      L("Federal current balance", "Imbangan semasa persekutuan"),
      "value",
      "rm",
      "flow",
      ["current balance", "imbangan semasa"],
      { filters: { item: "overall_balance_current" }, chart: "bar" },
    ),
    S(
      FINANCE,
      "federal_domestic_borrowing",
      L("Net domestic borrowing", "Pinjaman domestik bersih"),
      "value",
      "rm",
      "flow",
      ["domestic borrowing", "net domestic borrowing", "pinjaman domestik", "pinjaman domestik bersih"],
      { filters: { item: "net_domestic_borrowing" }, chart: "bar" },
    ),
    S(
      FINANCE,
      "federal_foreign_borrowing",
      L("Net foreign borrowing", "Pinjaman asing bersih"),
      "value",
      "rm",
      "flow",
      ["foreign borrowing", "net foreign borrowing", "pinjaman asing", "pinjaman asing bersih"],
      { filters: { item: "net_foreign_borrowing" }, chart: "bar" },
    ),
    S(
      FINANCE,
      "federal_use_of_assets",
      L("Use of assets", "Penggunaan aset"),
      "value",
      "rm",
      "flow",
      ["use of assets", "penggunaan aset"],
      { filters: { item: "use_of_assets" }, chart: "bar" },
    ),
    S(
      FINANCE,
      "federal_covid19_fund",
      L("COVID-19 Fund", "Kumpulan Wang COVID-19"),
      "value",
      "rm",
      "flow",
      ["covid", "covid-19 fund", "kumpulan wang covid-19"],
      { filters: { item: "overall_balance_covid19_fund" }, chart: "bar" },
    ),
  ],
  aliases: [
    "federal finance",
    "government finance",
    "kewangan persekutuan",
    "kewangan kerajaan",
    "fiscal",
    "hasil",
    "perbelanjaan",
  ],
  keywords: ["revenue", "expenditure", "deficit", "surplus", "hasil", "perbelanjaan", "defisit", "fiscal"],
  defaultSeriesId: "federal_revenue",
  notes: [
    L(
      "Totals and components are stored together. Do not sum rows across item levels; summing would double count.",
      "Jumlah dan komponen disimpan bersama. Jangan jumlahkan baris merentas tahap item; penjumlahan akan mengira dua kali.",
    ),
    L(
      "Values are in ringgit and are not scaled to thousands or millions. The display uses compact RM billion or million labels.",
      "Nilai dalam ringgit dan tidak diskalakan kepada ribuan atau jutaan. Paparan menggunakan label RM bilion atau juta yang ringkas.",
    ),
  ],
});

const paymentChannels: Array<[string, LocalizedText]> = [
  ["atm_cash_withdrawals", L("ATM cash withdrawals", "Pengeluaran tunai ATM")],
  ["atm_financial_transactions", L("ATM financial transactions", "Transaksi kewangan ATM")],
  ["internet_banking", L("Internet banking", "Perbankan internet")],
  ["internet_banking_corporate", L("Internet banking (corporate)", "Perbankan internet (korporat)")],
  ["internet_banking_individual", L("Internet banking (individual)", "Perbankan internet (individu)")],
  ["mobile_banking", L("Mobile banking", "Perbankan mudah alih")],
];

const paymentsDataset = D(PAYMENTS, {
  title: L("Payment Channels", "Saluran Pembayaran"),
  description: L(
    "Monthly volume and value of selected payment channels: ATM, internet banking and mobile banking.",
    "Jumlah dan nilai bulanan saluran pembayaran terpilih: ATM, perbankan internet dan perbankan mudah alih.",
  ),
  topic: L("Payments", "Pembayaran"),
  subtopic: L("Payment channels", "Saluran pembayaran"),
  frequency: "monthly",
  methodology: L(
    "Monthly transaction volume and value are reported by payment channel. Level 0 channels are headline series; level 1 rows split internet banking into corporate and individual. The levels overlap and must not be summed together.",
    "Jumlah dan nilai transaksi bulanan dilaporkan mengikut saluran pembayaran. Saluran tahap 0 ialah siri utama; baris tahap 1 memecahkan perbankan internet kepada korporat dan individu. Tahap ini bertindih dan tidak boleh dijumlahkan bersama.",
  ),
  variables: [
    dim("date", L("Month", "Bulan"), []),
    dim("channel", L("Payment channel", "Saluran pembayaran"), paymentChannels),
    dim("channel_level", L("Channel hierarchy level", "Tahap hierarki saluran"), [
      ["0", L("Headline channel", "Saluran utama")],
      ["1", L("Sub-channel", "Sub-saluran")],
    ]),
    dim("volume", L("Volume (transactions)", "Jumlah (transaksi)"), []),
    dim("value", L("Value (RM)", "Nilai (RM)"), []),
  ],
  measures: [
    { name: "volume", label: L("Volume", "Jumlah"), unit: "transactions" },
    { name: "value", label: L("Value", "Nilai"), unit: "rm" },
  ],
  series: [
    S(
      PAYMENTS,
      "mobile_banking_volume",
      L("Mobile banking transactions", "Transaksi perbankan mudah alih"),
      "volume",
      "transactions",
      "count",
      [
        "mobile banking volume",
        "mobile banking transactions",
        "mobile banking",
        "jumlah transaksi perbankan mudah alih",
        "transaksi perbankan mudah alih",
        "perbankan mudah alih",
      ],
      { filters: { channel: "mobile_banking" }, default: true },
    ),
    S(
      PAYMENTS,
      "mobile_banking_value",
      L("Mobile banking transaction value", "Nilai transaksi perbankan mudah alih"),
      "value",
      "rm",
      "flow",
      ["mobile banking value", "nilai perbankan mudah alih", "nilai transaksi mobile banking"],
      { filters: { channel: "mobile_banking" } },
    ),
    S(
      PAYMENTS,
      "internet_banking_volume",
      L("Internet banking transactions", "Transaksi perbankan internet"),
      "volume",
      "transactions",
      "count",
      [
        "internet banking volume",
        "internet banking transactions",
        "online banking volume",
        "jumlah transaksi perbankan internet",
        "transaksi perbankan internet",
      ],
      { filters: { channel: "internet_banking" } },
    ),
    S(
      PAYMENTS,
      "internet_banking_value",
      L("Internet banking transaction value", "Nilai transaksi perbankan internet"),
      "value",
      "rm",
      "flow",
      ["internet banking value", "online banking value", "nilai perbankan internet"],
      { filters: { channel: "internet_banking" } },
    ),
    S(
      PAYMENTS,
      "internet_banking_individual_volume",
      L("Individual internet banking transactions", "Transaksi perbankan internet individu"),
      "volume",
      "transactions",
      "count",
      ["individual internet banking", "internet banking individual", "perbankan internet individu"],
      { filters: { channel: "internet_banking_individual" } },
    ),
    S(
      PAYMENTS,
      "internet_banking_corporate_volume",
      L("Corporate internet banking transactions", "Transaksi perbankan internet korporat"),
      "volume",
      "transactions",
      "count",
      ["corporate internet banking", "internet banking corporate", "perbankan internet korporat"],
      { filters: { channel: "internet_banking_corporate" } },
    ),
    S(
      PAYMENTS,
      "atm_cash_withdrawals_value",
      L("ATM cash withdrawals value", "Nilai pengeluaran tunai ATM"),
      "value",
      "rm",
      "flow",
      [
        "atm cash withdrawals",
        "atm withdrawals",
        "cash withdrawals",
        "nilai pengeluaran tunai atm",
        "pengeluaran tunai atm",
      ],
      { filters: { channel: "atm_cash_withdrawals" } },
    ),
    S(
      PAYMENTS,
      "atm_cash_withdrawals_volume",
      L("ATM cash withdrawal transactions", "Transaksi pengeluaran tunai ATM"),
      "volume",
      "transactions",
      "count",
      ["atm withdrawal volume", "jumlah pengeluaran tunai atm", "transaksi pengeluaran tunai"],
      { filters: { channel: "atm_cash_withdrawals" } },
    ),
    S(
      PAYMENTS,
      "atm_financial_transactions_volume",
      L("ATM financial transactions", "Transaksi kewangan ATM"),
      "volume",
      "transactions",
      "count",
      ["atm financial transactions", "atm transactions", "transaksi kewangan atm", "transaksi atm"],
      { filters: { channel: "atm_financial_transactions" } },
    ),
  ],
  aliases: [
    "payments",
    "payment channels",
    "digital payments",
    "pembayaran",
    "saluran pembayaran",
    "perbankan internet",
    "mobile banking",
  ],
  keywords: ["atm", "internet banking", "mobile banking", "payment", "transaksi", "pembayaran"],
  defaultSeriesId: "mobile_banking_volume",
  notes: [
    L(
      "Channel hierarchy levels overlap. The engine will not sum a headline channel and its sub-channels.",
      "Tahap hierarki saluran bertindih. Enjin tidak akan menjumlahkan saluran utama dengan sub-salarannya.",
    ),
  ],
});

const reservesItems: Array<[string, LocalizedText]> = [
  ["net_official_reserves", L("Net official reserves", "Rizab rasmi bersih")],
  ["net_international_reserves", L("Net international reserves", "Rizab antarabangsa bersih")],
  ["net_international_reserves_gross", L("Gross international reserves", "Rizab antarabangsa kasar")],
  ["net_international_reserves_gross_sdr", L("SDR holdings", "Pegangan SDR")],
  ["net_international_reserves_gross_gold_fx", L("Gold and foreign exchange", "Emas dan pertukaran asing")],
  ["net_international_reserves_gross_imf_position", L("IMF reserve position", "Kedudukan rizab IMF")],
  ["net_international_reserves_liabilities", L("Reserve liabilities", "Liabiliti rizab")],
  ["other_official_reserves", L("Other official reserves", "Rizab rasmi lain")],
];

const reservesDataset = D(RESERVES, {
  title: L("International Reserves", "Rizab Antarabangsa"),
  description: L(
    "Monthly international reserves and their components.",
    "Rizab antarabangsa bulanan dan komponennya.",
  ),
  topic: L("Reserves", "Rizab"),
  subtopic: L("International reserves", "Rizab antarabangsa"),
  frequency: "monthly",
  methodology: L(
    "Monthly reserve assets and liabilities are reported in ringgit. Net and gross concepts are distinct; components are stored in a hierarchy and must not be added across levels.",
    "Aset dan liabiliti rizab bulanan dilaporkan dalam ringgit. Konsep bersih dan kasar adalah berbeza; komponen disimpan dalam hierarki dan tidak boleh ditambah merentas tahap.",
  ),
  variables: [
    dim("date", L("Month", "Bulan"), []),
    dim("item", L("Reserve item", "Item rizab"), reservesItems),
    dim("item_level", L("Item hierarchy level", "Tahap hierarki item"), [
      ["0", L("Total", "Jumlah")],
      ["1", L("Part of total", "Bahagian jumlah")],
      ["2", L("Part of subtotal", "Bahagian subtotal")],
      ["3", L("Part of component", "Bahagian komponen")],
    ]),
    dim("value", L("Amount (RM)", "Amaun (RM)"), []),
  ],
  measures: [{ name: "value", label: L("Amount", "Amaun"), unit: "rm" }],
  series: [
    S(
      RESERVES,
      "net_international_reserves",
      L("Net international reserves", "Rizab antarabangsa bersih"),
      "value",
      "rm",
      "stock",
      [
        "international reserves",
        "net international reserves",
        "reserves",
        "rizab antarabangsa",
        "rizab antarabangsa bersih",
        "rizab",
      ],
      { filters: { item: "net_international_reserves" }, default: true },
    ),
    S(
      RESERVES,
      "gross_international_reserves",
      L("Gross international reserves", "Rizab antarabangsa kasar"),
      "value",
      "rm",
      "stock",
      ["gross international reserves", "rizab antarabangsa kasar", "gross reserves"],
      { filters: { item: "net_international_reserves_gross" } },
    ),
    S(
      RESERVES,
      "net_official_reserves",
      L("Net official reserves", "Rizab rasmi bersih"),
      "value",
      "rm",
      "stock",
      ["official reserves", "net official reserves", "rizab rasmi", "rizab rasmi bersih"],
      { filters: { item: "net_official_reserves" } },
    ),
    S(
      RESERVES,
      "reserves_gold_fx",
      L("Gold and foreign exchange reserves", "Rizab emas dan pertukaran asing"),
      "value",
      "rm",
      "stock",
      [
        "gold and foreign exchange",
        "gold reserves",
        "foreign exchange reserves",
        "rizab emas",
        "rizab pertukaran asing",
      ],
      { filters: { item: "net_international_reserves_gross_gold_fx" } },
    ),
    S(
      RESERVES,
      "reserves_imf_position",
      L("IMF reserve position", "Kedudukan rizab IMF"),
      "value",
      "rm",
      "stock",
      ["imf position", "imf reserve position", "kedudukan imf"],
      { filters: { item: "net_international_reserves_gross_imf_position" } },
    ),
    S(
      RESERVES,
      "reserves_sdr",
      L("SDR holdings", "Pegangan SDR"),
      "value",
      "rm",
      "stock",
      ["sdr", "sdr holdings", "pegangan sdr"],
      { filters: { item: "net_international_reserves_gross_sdr" } },
    ),
    S(
      RESERVES,
      "reserves_liabilities",
      L("Reserve liabilities", "Liabiliti rizab"),
      "value",
      "rm",
      "stock",
      ["reserve liabilities", "liabiliti rizab"],
      { filters: { item: "net_international_reserves_liabilities" } },
    ),
    S(
      RESERVES,
      "other_official_reserves",
      L("Other official reserves", "Rizab rasmi lain"),
      "value",
      "rm",
      "stock",
      ["other official reserves", "rizab rasmi lain"],
      { filters: { item: "other_official_reserves" } },
    ),
  ],
  aliases: ["reserves", "rizab", "international reserves", "rizab antarabangsa", "foreign exchange reserves"],
  keywords: ["reserves", "rizab", "gold", "sdr", "imf", "liabilities"],
  defaultSeriesId: "net_international_reserves",
  notes: [
    L(
      "Reserves are stock levels, not flows. Do not sum net and gross concepts.",
      "Rizab ialah tahap stok, bukan aliran. Jangan jumlahkan konsep bersih dan kasar.",
    ),
  ],
});

const goldWeights: Array<[string, LocalizedText]> = [
  ["one_oz", L("1 ounce", "1 auns")],
  ["half_oz", L("1/2 ounce", "1/2 auns")],
  ["quarter_oz", L("1/4 ounce", "1/4 auns")],
];

const goldDataset = D(GOLD, {
  title: L("Kijang Emas Prices", "Harga Kijang Emas"),
  description: L(
    "Monthly Kijang Emas buying and selling prices by coin weight.",
    "Harga belian dan jualan Kijang Emas bulanan mengikut berat syiling.",
  ),
  topic: L("Gold", "Emas"),
  subtopic: L("Kijang Emas", "Kijang Emas"),
  frequency: "monthly",
  methodology: L(
    "Kijang Emas is Bank Negara Malaysia's gold bullion coin. Prices are quoted in ringgit for each coin weight, with end-of-period and monthly average buying and selling prices. A one-ounce coin price is per ounce; fractional coins are priced per coin.",
    "Kijang Emas ialah syiling emas jongkong Bank Negara Malaysia. Harga disebut dalam ringgit bagi setiap berat syiling, dengan harga belian dan jualan akhir tempoh serta purata bulanan. Harga syiling satu auns ialah per auns; syiling pecahan dihargai per syiling.",
  ),
  variables: [
    dim("date", L("Month", "Bulan"), []),
    dim("weight", L("Coin weight", "Berat syiling"), goldWeights),
    dim("selling_end_of_period", L("Selling price, end of period", "Harga jualan, akhir tempoh"), []),
    dim("selling_average", L("Selling price, monthly average", "Harga jualan, purata bulanan"), []),
    dim("buying_end_of_period", L("Buying price, end of period", "Harga belian, akhir tempoh"), []),
    dim("buying_average", L("Buying price, monthly average", "Harga belian, purata bulanan"), []),
  ],
  measures: [
    { name: "selling_end_of_period", label: L("Selling price", "Harga jualan"), unit: "myr_per_ounce" },
    { name: "buying_end_of_period", label: L("Buying price", "Harga belian"), unit: "myr_per_ounce" },
  ],
  series: [
    S(
      GOLD,
      "kijang_emas_one_oz_selling",
      L("Kijang Emas 1 oz selling price", "Harga jualan Kijang Emas 1 auns"),
      "selling_end_of_period",
      "myr_per_ounce",
      "price",
      [
        "gold price",
        "gold",
        "kijang emas",
        "harga emas",
        "emas",
        "1 oz gold",
        "gold 1 oz",
        "harga kijang emas",
      ],
      {
        filters: { weight: "one_oz" },
        unitLabel: L("RM per 1 oz coin", "RM per syiling 1 auns"),
        default: true,
      },
    ),
    S(
      GOLD,
      "kijang_emas_one_oz_buying",
      L("Kijang Emas 1 oz buying price", "Harga belian Kijang Emas 1 auns"),
      "buying_end_of_period",
      "myr_per_ounce",
      "price",
      ["gold buying price", "harga belian emas", "kijang emas buying"],
      {
        filters: { weight: "one_oz" },
        unitLabel: L("RM per 1 oz coin", "RM per syiling 1 auns"),
      },
    ),
    S(
      GOLD,
      "kijang_emas_half_oz_selling",
      L("Kijang Emas 1/2 oz selling price", "Harga jualan Kijang Emas 1/2 auns"),
      "selling_end_of_period",
      "myr_per_ounce",
      "price",
      ["half oz gold", "1/2 oz gold", "kijang emas half", "emas setengah auns"],
      {
        filters: { weight: "half_oz" },
        unitLabel: L("RM per 1/2 oz coin", "RM per syiling 1/2 auns"),
      },
    ),
    S(
      GOLD,
      "kijang_emas_quarter_oz_selling",
      L("Kijang Emas 1/4 oz selling price", "Harga jualan Kijang Emas 1/4 auns"),
      "selling_end_of_period",
      "myr_per_ounce",
      "price",
      ["quarter oz gold", "1/4 oz gold", "kijang emas quarter", "emas suku auns"],
      {
        filters: { weight: "quarter_oz" },
        unitLabel: L("RM per 1/4 oz coin", "RM per syiling 1/4 auns"),
      },
    ),
  ],
  aliases: ["gold", "emas", "kijang emas", "gold price", "harga emas"],
  keywords: ["gold", "emas", "kijang", "bullion", "harga emas"],
  defaultSeriesId: "kijang_emas_one_oz_selling",
  notes: [
    L(
      "Fractional Kijang Emas coins are priced per coin, not per ounce. The one-ounce series is the per-ounce price.",
      "Syiling Kijang Emas pecahan dihargai per syiling, bukan per auns. Siri satu auns ialah harga per auns.",
    ),
  ],
});

const srrInstitutions: Array<[string, LocalizedText]> = [
  ["commercial_banks", L("Commercial banks", "Bank perdagangan")],
  ["finance_companies", L("Finance companies", "Syarikat kewangan")],
  ["merchant_banks", L("Merchant banks", "Bank saudagar")],
];

const srrDataset = D(SRR, {
  title: L(
    "Statutory Reserve Requirement (SRR) Decisions",
    "Keputusan Nisbah Rizab Berkanun (SRR)",
  ),
  description: L(
    "Statutory Reserve Requirement decisions by institution, including liquidity ratios.",
    "Keputusan Nisbah Rizab Berkanun mengikut institusi, termasuk nisbah mudah tunai.",
  ),
  topic: L("Monetary policy", "Dasar monetari"),
  subtopic: L("Statutory reserve requirement", "Nisbah rizab berkanun"),
  frequency: "event",
  methodology: L(
    "The SRR is the minimum proportion of eligible liabilities that banking institutions must hold as reserves with Bank Negara Malaysia. This dataset records SRR decisions and related liquidity ratios by institution type. It is not the same as the OPR.",
    "SRR ialah bahagian minimum liabiliti layak yang mesti dipegang oleh institusi perbankan sebagai rizab dengan Bank Negara Malaysia. Set data ini merekodkan keputusan SRR dan nisbah mudah tunai berkaitan mengikut jenis institusi. Ia berbeza daripada OPR.",
  ),
  variables: [
    dim("date", L("Decision date", "Tarikh keputusan"), []),
    dim("institution", L("Institution type", "Jenis institusi"), srrInstitutions),
    dim("srr", L("Statutory reserve requirement", "Nisbah rizab berkanun"), []),
    dim("liquidity_ratio", L("Liquidity ratio", "Nisbah mudah tunai"), []),
    dim("liquidity_ratio_upper", L("Liquidity ratio upper bound", "Had atas nisbah mudah tunai"), []),
    dim("primary_liquidity_ratio", L("Primary liquidity ratio", "Nisbah mudah tunai utama"), []),
  ],
  measures: [{ name: "srr", label: L("SRR", "SRR"), unit: "percent" }],
  series: [
    S(
      SRR,
      "srr_commercial_banks",
      L("SRR for commercial banks", "SRR bank perdagangan"),
      "srr",
      "percent",
      "rate",
      [
        "srr",
        "statutory reserve requirement",
        "reserve requirement",
        "nisbah rizab berkanun",
        "kadar srr",
        "srr commercial banks",
      ],
      { filters: { institution: "commercial_banks" }, default: true },
    ),
    S(
      SRR,
      "srr_finance_companies",
      L("SRR for finance companies", "SRR syarikat kewangan"),
      "srr",
      "percent",
      "rate",
      ["srr finance companies", "srr syarikat kewangan"],
      { filters: { institution: "finance_companies" } },
    ),
    S(
      SRR,
      "srr_merchant_banks",
      L("SRR for merchant banks", "SRR bank saudagar"),
      "srr",
      "percent",
      "rate",
      ["srr merchant banks", "srr bank saudagar"],
      { filters: { institution: "merchant_banks" } },
    ),
  ],
  aliases: ["srr", "statutory reserve requirement", "nisbah rizab berkanun", "reserve requirement"],
  keywords: ["srr", "reserve requirement", "rizab berkanun", "liquidity ratio"],
  defaultSeriesId: "srr_commercial_banks",
  notes: [
    L(
      "SRR decisions are irregular events. The step chart carries the rate forward for display only.",
      "Keputusan SRR ialah peristiwa tidak tetap. Carta langkah membawa kadar ke hadapan untuk paparan sahaja.",
    ),
  ],
});

type FxCurrency = {
  code: string;
  name: LocalizedText;
  aliases: string[];
  precision: number;
  includeEnd?: boolean;
  includeHighLow?: boolean;
};

const FX_CURRENCIES: FxCurrency[] = [
  {
    code: "USD",
    name: L("US dollar", "dolar Amerika Syarikat"),
    aliases: ["usd", "us dollar", "dolar amerika", "dolar as", "greenback"],
    precision: 4,
    includeEnd: true,
    includeHighLow: true,
  },
  {
    code: "SGD",
    name: L("Singapore dollar", "dolar Singapura"),
    aliases: ["sgd", "singapore dollar", "dolar singapura"],
    precision: 4,
    includeEnd: true,
  },
  {
    code: "EUR",
    name: L("euro", "euro"),
    aliases: ["eur", "euro"],
    precision: 4,
    includeEnd: true,
  },
  {
    code: "GBP",
    name: L("pound sterling", "paun sterling"),
    aliases: ["gbp", "pound", "sterling", "paun"],
    precision: 4,
    includeEnd: true,
  },
  {
    code: "CNY",
    name: L("Chinese yuan", "yuan China"),
    aliases: ["cny", "yuan", "renminbi", "rmb"],
    precision: 4,
    includeEnd: true,
  },
  {
    code: "JPY",
    name: L("Japanese yen", "yen Jepun"),
    aliases: ["jpy", "yen", "japanese yen", "yen jepun"],
    precision: 5,
    includeEnd: true,
  },
];

const fxIndicators: Array<{
  code: string;
  label: LocalizedText;
  aliases: string[];
}> = [
  { code: "avg", label: L("monthly average", "purata bulanan"), aliases: ["average", "avg", "mean", "purata"] },
  { code: "end", label: L("end of period", "akhir tempoh"), aliases: ["end", "end of period", "akhir tempoh"] },
  { code: "high", label: L("monthly high", "tertinggi bulanan"), aliases: ["high", "tertinggi"] },
  { code: "low", label: L("monthly low", "terendah bulanan"), aliases: ["low", "terendah"] },
  { code: "start", label: L("start of period", "awal tempoh"), aliases: ["start", "awal tempoh"] },
];

function fxSeries(currency: FxCurrency): SeriesDef[] {
  const indicators = fxIndicators.filter((indicator) => {
    if (indicator.code === "end") return currency.includeEnd;
    if (indicator.code === "high" || indicator.code === "low" || indicator.code === "start") {
      return currency.includeHighLow;
    }
    return true;
  });
  return indicators.map((indicator) => {
    const isPrimary = indicator.code === "avg";
    const id = `${currency.code.toLowerCase()}_myr_${indicator.code}`;
    const label = L(
      `${currency.code}/MYR, ${indicator.label.en} (RM per ${currency.code})`,
      `${currency.code}/MYR, ${indicator.label.ms} (RM per ${currency.code})`,
    );
    const baseAliases = [
      `${currency.code.toLowerCase()} myr`,
      `${currency.code.toLowerCase()}/myr`,
      `myr ${currency.code.toLowerCase()}`,
      ...currency.aliases,
    ];
    const aliases = isPrimary
      ? [
          ...baseAliases,
          `kadar ${currency.code.toLowerCase()}`,
          `kadar pertukaran ${currency.code.toLowerCase()}`,
          `${currency.code.toLowerCase()} exchange rate`,
        ]
      : [
          ...baseAliases.map((alias) => `${alias} ${indicator.code}`),
          ...indicator.aliases.flatMap((alias) =>
            baseAliases.map((base) => `${base} ${alias}`),
          ),
          `${currency.code.toLowerCase()} ${indicator.code}`,
          `${indicator.code} ${currency.code.toLowerCase()}`,
        ];
    return S(
      FX,
      id,
      label,
      currency.code,
      "myr_per_fx",
      "price",
      aliases,
      {
        filters: { indicator: indicator.code },
        unitLabel: L(`RM per ${currency.code}`, `RM per ${currency.code}`),
        precision: currency.precision,
        default: currency.code === "USD" && isPrimary,
        description: L(
          `${currency.name.en} against the ringgit, ${indicator.label.en}. Quoted as ringgit per one ${currency.code}.`,
          `${currency.name.ms} berbanding ringgit, ${indicator.label.ms}. Disebut sebagai ringgit per satu ${currency.code}.`,
        ),
      },
    );
  });
}

const fxDataset = D(FX, {
  title: L("Exchange Rates", "Kadar Pertukaran"),
  description: L(
    "Monthly exchange rates for selected currencies against the ringgit, with average, end, high, low and start indicators.",
    "Kadar pertukaran bulanan bagi mata wang terpilih berbanding ringgit, dengan penunjuk purata, akhir, tertinggi, terendah dan awal.",
  ),
  topic: L("Exchange rates", "Kadar pertukaran"),
  subtopic: L("Ringgit exchange rates", "Kadar pertukaran ringgit"),
  frequency: "monthly",
  methodology: L(
    "Monthly exchange rates are published by Bank Negara Malaysia. Values are quoted as ringgit per one unit of foreign currency. A request written as MYR/USD is ambiguous; TanyaEkonomi states the quote direction explicitly and does not silently invert it.",
    "Kadar pertukaran bulanan diterbitkan oleh Bank Negara Malaysia. Nilai disebut sebagai ringgit per satu unit mata wang asing. Permintaan yang ditulis sebagai MYR/USD adalah kabur; TanyaEkonomi menyatakan arah sebutan secara jelas dan tidak menyongsangkannya secara senyap.",
  ),
  variables: [
    dim("date", L("Month", "Bulan"), []),
    dim("indicator", L("Indicator", "Penunjuk"), fxIndicators.map((i) => [i.code, i.label])),
    dim(
      "currency",
      L("Currency", "Mata wang"),
      FX_CURRENCIES.map((c) => [c.code, c.name]),
    ),
  ],
  measures: FX_CURRENCIES.map((currency) => ({
    name: currency.code,
    label: currency.name,
    unit: "myr_per_fx" as UnitId,
  })),
  series: FX_CURRENCIES.flatMap(fxSeries),
  aliases: [
    "exchange rate",
    "exchange rates",
    "forex",
    "fx",
    "kadar pertukaran",
    "currency",
    "mata wang",
    "ringgit",
  ],
  keywords: ["usd", "sgd", "eur", "gbp", "cny", "jpy", "ringgit", "kadar pertukaran", "forex"],
  defaultSeriesId: "usd_myr_avg",
  notes: [
    L(
      "Quote direction matters: USD/MYR in this dataset means ringgit per US dollar. A request phrased as MYR/USD is clarified in the answer.",
      "Arah sebutan penting: USD/MYR dalam set data ini bermaksud ringgit per dolar AS. Permintaan yang ditulis MYR/USD akan dijelaskan dalam jawapan.",
    ),
    L(
      "Monthly averages, highs, lows and period-end values are BNM's published indicators, not TanyaEkonomi aggregations.",
      "Purata, tertinggi, terendah dan nilai akhir tempoh bulanan ialah penunjuk terbitan BNM, bukan agregasi TanyaEkonomi.",
    ),
  ],
});

const aggregates: Array<[string, LocalizedText]> = [
  ["m1", L("M1", "M1")],
  ["m2", L("M2", "M2")],
  ["m3", L("M3", "M3")],
];

const moneyDataset = D(MONEY, {
  title: L("Monetary Aggregates", "Aggregat Monetari"),
  description: L(
    "Monthly M1, M2 and M3 monetary aggregates.",
    "Aggregat monetari M1, M2 dan M3 bulanan.",
  ),
  topic: L("Money and credit", "Wang dan kredit"),
  subtopic: L("Monetary aggregates", "Aggregat monetari"),
  frequency: "monthly",
  methodology: L(
    "M1, M2 and M3 are stock measures of money. M2 includes M1, and M3 includes M2, so the aggregates overlap and must not be summed. Values are reported in ringgit.",
    "M1, M2 dan M3 ialah ukuran stok wang. M2 termasuk M1, dan M3 termasuk M2, jadi agregat ini bertindih dan tidak boleh dijumlahkan. Nilai dilaporkan dalam ringgit.",
  ),
  variables: [
    dim("date", L("Month", "Bulan"), []),
    dim("aggregate", L("Aggregate", "Agregat"), aggregates),
    dim("value", L("Amount (RM)", "Amaun (RM)"), []),
  ],
  measures: [{ name: "value", label: L("Amount", "Amaun"), unit: "rm" }],
  series: [
    S(
      MONEY,
      "m3",
      L("M3 money supply", "Penawaran wang M3"),
      "value",
      "rm",
      "stock",
      ["m3", "money supply", "broad money", "penawaran wang", "wang beredar", "m3 money supply"],
      { filters: { aggregate: "m3" }, default: true },
    ),
    S(
      MONEY,
      "m2",
      L("M2 money supply", "Penawaran wang M2"),
      "value",
      "rm",
      "stock",
      ["m2", "m2 money supply", "penawaran wang m2"],
      { filters: { aggregate: "m2" } },
    ),
    S(
      MONEY,
      "m1",
      L("M1 money supply", "Penawaran wang M1"),
      "value",
      "rm",
      "stock",
      ["m1", "narrow money", "m1 money supply", "penawaran wang m1", "wang sempit"],
      { filters: { aggregate: "m1" } },
    ),
  ],
  aliases: ["money supply", "monetary aggregates", "penawaran wang", "m1", "m2", "m3", "wang beredar"],
  keywords: ["money supply", "m1", "m2", "m3", "penawaran wang", "wang beredar"],
  defaultSeriesId: "m3",
  notes: [
    L(
      "M1, M2 and M3 overlap. Do not sum them.",
      "M1, M2 dan M3 bertindih. Jangan jumlahkannya.",
    ),
  ],
});

function pending(
  id: string,
  title: LocalizedText,
  description: LocalizedText,
  topic: LocalizedText,
  subtopic: LocalizedText,
  frequency: Frequency,
  aliases: string[],
  keywords: string[],
): DatasetDef {
  return D(id, {
    title,
    description,
    topic,
    subtopic,
    frequency,
    status: "discovered",
    queryable: false,
    methodology: {
      en: "This dataset is catalogued from the official BNM catalogue but has not been ingested, schema-validated or mapped to queryable series. It is listed for transparency and is not used in answers.",
      ms: "Set data ini dikatalogkan daripada katalog rasmi BNM tetapi belum diingest, disahkan skemanya atau dipetakan kepada siri yang boleh ditanya. Ia disenaraikan untuk ketelusan dan tidak digunakan dalam jawapan.",
    },
    variables: [],
    measures: [],
    series: [],
    aliases,
    keywords,
    notes: [
      {
        en: "Pending review: no local snapshot is included. Use the official BNM catalogue and terms before adding it.",
        ms: "Menunggu semakan: tiada snapshot setempat disertakan. Gunakan katalog dan terma rasmi BNM sebelum menambahnya.",
      },
    ],
  });
}

const pendingDatasets: DatasetDef[] = [
  pending(
    "interest_rates_monthly",
    L("Interest Rates", "Kadar Faedah"),
    L(
      "Monthly interest rates for deposits and loans by institution.",
      "Kadar faedah bulanan untuk deposit dan pinjaman mengikut institusi.",
    ),
    L("Banking", "Perbankan"),
    L("Interest rates", "Kadar faedah"),
    "monthly",
    ["interest rates", "kadar faedah", "deposit rates", "loan rates"],
    ["interest", "deposit", "loan", "kadar faedah"],
  ),
  pending(
    "exchangerates_daily_1700",
    L("Daily Exchange Rates (5:00 pm)", "Kadar Pertukaran Harian (5:00 petang)"),
    L(
      "Daily buying, selling and middle exchange rates at the 5:00 pm fixing.",
      "Kadar pertukaran belian, jualan dan pertengahan harian pada penetapan 5:00 petang.",
    ),
    L("Exchange rates", "Kadar pertukaran"),
    L("Daily exchange rates", "Kadar pertukaran harian"),
    "daily",
    ["daily exchange rate", "kadar pertukaran harian", "daily fx"],
    ["daily", "exchange rate", "kadar pertukaran"],
  ),
  pending(
    "federal_revenue_annual",
    L("Annual Federal Government Revenue", "Hasil Kerajaan Persekutuan Tahunan"),
    L(
      "Annual Federal Government revenue by source.",
      "Hasil Kerajaan Persekutuan tahunan mengikut sumber.",
    ),
    L("Public finance", "Kewangan awam"),
    L("Federal revenue", "Hasil persekutuan"),
    "annual",
    ["federal revenue annual", "hasil persekutuan tahunan", "revenue by source"],
    ["revenue", "hasil", "federal"],
  ),
  pending(
    "payment_instruments_monthly",
    L("Payment Instruments", "Instrumen Pembayaran"),
    L(
      "Monthly payment instrument statistics, including cards and e-money.",
      "Statistik instrumen pembayaran bulanan, termasuk kad dan wang elektronik.",
    ),
    L("Payments", "Pembayaran"),
    L("Payment instruments", "Instrumen pembayaran"),
    "monthly",
    ["payment instruments", "instrumen pembayaran", "e-money", "wang elektronik"],
    ["payment", "instruments", "card", "e-money"],
  ),
];

export const DATASETS: DatasetDef[] = [
  oprDataset,
  financeDataset,
  paymentsDataset,
  reservesDataset,
  goldDataset,
  srrDataset,
  fxDataset,
  moneyDataset,
  ...pendingDatasets,
];

export const DATASET_BY_ID = new Map(DATASETS.map((dataset) => [dataset.id, dataset]));

export const SERIES_BY_ID = new Map(
  DATASETS.flatMap((dataset) =>
    dataset.series.map((series) => [`${dataset.id}:${series.id}`, series] as const),
  ),
);

export const ALL_SERIES = DATASETS.flatMap((dataset) => dataset.series);

export function getDataset(id: string): DatasetDef | undefined {
  return DATASET_BY_ID.get(id);
}

export function getSeries(datasetId: string, seriesId: string): SeriesDef | undefined {
  return SERIES_BY_ID.get(`${datasetId}:${seriesId}`);
}

export function getDefaultSeries(dataset: DatasetDef): SeriesDef | undefined {
  return (
    dataset.series.find((series) => series.id === dataset.defaultSeriesId) ??
    dataset.series.find((series) => series.default) ??
    dataset.series[0]
  );
}

export function frequencyText(frequency: Frequency): LocalizedText {
  return frequencyLabel[frequency];
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: "opr",
    term: L("Overnight Policy Rate (OPR)", "Kadar Dasar Semalaman (OPR)"),
    definition: L(
      "The OPR is the policy interest rate decided by Bank Negara Malaysia's Monetary Policy Committee to signal the stance of monetary policy. It is an overnight rate for interbank lending and is not a retail loan or deposit rate.",
      "OPR ialah kadar faedah dasar yang diputuskan oleh Jawatankuasa Dasar Monetari Bank Negara Malaysia untuk menandakan pendirian dasar monetari. Ia kadar semalaman untuk pinjaman antara bank dan bukan kadar pinjaman atau deposit runcit.",
    ),
    aliases: ["opr", "overnight policy rate", "kadar dasar semalaman", "policy rate"],
    datasetId: OPR,
    seriesId: "opr",
    related: ["mpc", "corridor", "basis_point"],
  },
  {
    id: "mpc",
    term: L("Monetary Policy Committee (MPC)", "Jawatankuasa Dasar Monetari (MPC)"),
    definition: L(
      "The MPC is the committee of Bank Negara Malaysia responsible for formulating monetary policy and the policies for the conduct of monetary policy operations. It announces OPR decisions on a published schedule.",
      "MPC ialah jawatankuasa Bank Negara Malaysia yang bertanggungjawab merumuskan dasar monetari dan dasar bagi pelaksanaan operasi dasar monetari. Ia mengumumkan keputusan OPR mengikut jadual yang diterbitkan.",
    ),
    aliases: ["mpc", "monetary policy committee", "jawatankuasa dasar monetari"],
    datasetId: OPR,
    related: ["opr"],
  },
  {
    id: "srr",
    term: L(
      "Statutory Reserve Requirement (SRR)",
      "Nisbah Rizab Berkanun (SRR)",
    ),
    definition: L(
      "The SRR is the minimum proportion of eligible liabilities that banking institutions must hold as reserves with Bank Negara Malaysia. A change in the SRR affects the amount of liquidity banks can lend; it is a separate instrument from the OPR.",
      "SRR ialah bahagian minimum liabiliti layak yang mesti dipegang oleh institusi perbankan sebagai rizab dengan Bank Negara Malaysia. Perubahan SRR mempengaruhi jumlah mudah tunai yang boleh dipinjamkan oleh bank; ia instrumen berasingan daripada OPR.",
    ),
    aliases: ["srr", "statutory reserve requirement", "nisbah rizab berkanun", "reserve requirement"],
    datasetId: SRR,
    seriesId: "srr_commercial_banks",
    related: ["opr", "liquidity_ratio"],
  },
  {
    id: "basis_point",
    term: L("Basis point (bps)", "Mata asas (bps)"),
    definition: L(
      "One basis point is one hundredth of a percentage point (0.01 percentage point). A 25 basis point increase takes a 3.00% rate to 3.25%.",
      "Satu mata asas ialah satu perseratus mata peratus (0.01 mata peratus). Kenaikan 25 mata asas membawa kadar 3.00% kepada 3.25%.",
    ),
    aliases: ["basis point", "basis points", "bps", "mata asas"],
    related: ["percentage_point", "opr"],
  },
  {
    id: "percentage_point",
    term: L("Percentage point vs percent", "Mata peratus vs peratus"),
    definition: L(
      "A change in a rate is usually expressed in percentage points: moving from 3.00% to 2.75% is a fall of 0.25 percentage points. A percent change compares a value with its previous value (for example, RM110 from RM100 is a 10% increase). TanyaEkonomi labels the two separately.",
      "Perubahan kadar biasanya dinyatakan dalam mata peratus: bergerak dari 3.00% ke 2.75% ialah penurunan 0.25 mata peratus. Perubahan peratus membandingkan nilai dengan nilai sebelumnya (contohnya, RM110 daripada RM100 ialah kenaikan 10%). TanyaEkonomi melabelkan kedua-duanya secara berasingan.",
    ),
    aliases: ["percentage point", "percentage points", "percent change", "mata peratus", "perubahan peratus"],
  },
  {
    id: "exchange_rate_quote",
    term: L("Exchange rate quote direction", "Arah sebutan kadar pertukaran"),
    definition: L(
      "A quote such as USD/MYR normally means the amount of ringgit per one US dollar. Writing MYR/USD can mean the inverse. TanyaEkonomi reports exchange rates as ringgit per one unit of foreign currency and states the direction explicitly.",
      "Sebutan seperti USD/MYR biasanya bermaksud jumlah ringgit per satu dolar AS. Penulisan MYR/USD boleh bermaksud songsangan. TanyaEkonomi melaporkan kadar pertukaran sebagai ringgit per satu unit mata wang asing dan menyatakan arahnya secara jelas.",
    ),
    aliases: ["exchange rate", "quote direction", "usd/myr", "myr/usd", "kadar pertukaran"],
    datasetId: FX,
    seriesId: "usd_myr_avg",
  },
  {
    id: "money_supply",
    term: L("Money supply (M1, M2, M3)", "Penawaran wang (M1, M2, M3)"),
    definition: L(
      "M1 is narrow money, M2 is a broader measure that includes M1, and M3 is broader still and includes M2. The aggregates overlap, so their values should not be added together.",
      "M1 ialah wang sempit, M2 ialah ukuran lebih luas yang termasuk M1, dan M3 lebih luas lagi dan termasuk M2. Agregat ini bertindih, jadi nilainya tidak boleh dijumlahkan.",
    ),
    aliases: ["money supply", "m1", "m2", "m3", "penawaran wang", "wang beredar"],
    datasetId: MONEY,
    seriesId: "m3",
  },
  {
    id: "international_reserves",
    term: L("International reserves", "Rizab antarabangsa"),
    definition: L(
      "International reserves are external assets available to the monetary authority. They are stock levels, not annual flows, and net and gross concepts differ because liabilities are deducted in the net measure.",
      "Rizab antarabangsa ialah aset luaran yang tersedia kepada pihak berkuasa monetari. Ia tahap stok, bukan aliran tahunan, dan konsep bersih serta kasar berbeza kerana liabiliti ditolak dalam ukuran bersih.",
    ),
    aliases: ["international reserves", "reserves", "rizab", "rizab antarabangsa"],
    datasetId: RESERVES,
    seriesId: "net_international_reserves",
  },
  {
    id: "fiscal_deficit",
    term: L("Fiscal deficit", "Defisit fiskal"),
    definition: L(
      "A fiscal deficit occurs when federal government expenditure exceeds revenue in a period. The overall balance is a surplus if positive and a deficit if negative. It is a flow for the year, not a debt stock.",
      "Defisit fiskal berlaku apabila perbelanjaan kerajaan persekutuan melebihi hasil dalam sesuatu tempoh. Imbangan keseluruhan ialah lebihan jika positif dan defisit jika negatif. Ia aliran bagi tahun tersebut, bukan stok hutang.",
    ),
    aliases: ["fiscal deficit", "deficit", "surplus", "overall balance", "defisit fiskal", "defisit"],
    datasetId: FINANCE,
    seriesId: "federal_balance",
  },
  {
    id: "kijang_emas",
    term: L("Kijang Emas", "Kijang Emas"),
    definition: L(
      "Kijang Emas is Bank Negara Malaysia's gold bullion coin. Prices are quoted in ringgit for each coin weight; fractional coins are not simply the one-ounce price divided by weight.",
      "Kijang Emas ialah syiling emas jongkong Bank Negara Malaysia. Harga disebut dalam ringgit bagi setiap berat syiling; syiling pecahan bukan sekadar harga satu auns dibahagikan dengan berat.",
    ),
    aliases: ["kijang emas", "gold", "emas", "gold coin", "syiling emas"],
    datasetId: GOLD,
    seriesId: "kijang_emas_one_oz_selling",
  },
  {
    id: "corridor",
    term: L("Interest rate corridor", "Koridor kadar faedah"),
    definition: L(
      "The interest rate corridor is the range between the ceiling and floor rates around the OPR, within which the overnight interbank rate fluctuates. The ceiling and floor are set 25 basis points above and below the OPR.",
      "Koridor kadar faedah ialah julat antara kadar siling dan lantai di sekitar OPR, di mana kadar antara bank semalaman berubah-ubah. Siling dan lantai ditetapkan 25 mata asas di atas dan di bawah OPR.",
    ),
    aliases: ["corridor", "interest rate corridor", "koridor", "koridor kadar faedah", "ceiling", "floor"],
    datasetId: OPR,
    seriesId: "opr_corridor_ceiling",
    related: ["opr"],
  },
  {
    id: "digital_payments",
    term: L("Digital payments", "Pembayaran digital"),
    definition: L(
      "Digital payments are transactions made through electronic channels such as internet banking, mobile banking and cards. Channel statistics can overlap, so TanyaEkonomi reports individual validated channels rather than silently adding them.",
      "Pembayaran digital ialah transaksi melalui saluran elektronik seperti perbankan internet, perbankan mudah alih dan kad. Statistik saluran boleh bertindih, jadi TanyaEkonomi melaporkan saluran individu yang telah disahkan dan tidak menjumlahkannya secara senyap.",
    ),
    aliases: ["digital payments", "digital payment", "pembayaran digital", "online banking", "mobile banking"],
    datasetId: PAYMENTS,
    seriesId: "mobile_banking_volume",
  },
  {
    id: "liquidity_ratio",
    term: L("Liquidity ratio", "Nisbah mudah tunai"),
    definition: L(
      "A liquidity ratio measures a banking institution's liquid assets relative to its eligible liabilities. The SRR dataset records liquidity ratio decisions alongside SRR decisions; the two ratios are not interchangeable.",
      "Nisbah mudah tunai mengukur aset mudah tunai institusi perbankan berbanding liabiliti layaknya. Set data SRR merekodkan keputusan nisbah mudah tunai bersama keputusan SRR; kedua-dua nisbah ini tidak boleh saling menggantikan.",
    ),
    aliases: ["liquidity ratio", "nisbah mudah tunai", "liquidity"],
    datasetId: SRR,
    seriesId: "srr_commercial_banks",
    related: ["srr"],
  },
];

export const GLOSSARY_BY_ID = new Map(GLOSSARY.map((entry) => [entry.id, entry]));
