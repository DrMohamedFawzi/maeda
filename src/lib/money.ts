// المبالغ أعداد صحيحة بأصغر وحدة للعملة في كل النظام؛ التحويل هنا فقط.
export const CURRENCIES: Record<string, { label: string; symbol: string; decimals: 2 | 3 }> = {
  ILS: { label: "شيكل", symbol: "₪", decimals: 2 },
  JOD: { label: "دينار أردني", symbol: "د.أ", decimals: 3 },
  EGP: { label: "جنيه مصري", symbol: "ج.م", decimals: 2 },
  SAR: { label: "ريال سعودي", symbol: "ر.س", decimals: 2 },
  AED: { label: "درهم إماراتي", symbol: "د.إ", decimals: 2 },
  KWD: { label: "دينار كويتي", symbol: "د.ك", decimals: 3 },
  QAR: { label: "ريال قطري", symbol: "ر.ق", decimals: 2 },
  BHD: { label: "دينار بحريني", symbol: "د.ب", decimals: 3 },
  OMR: { label: "ريال عُماني", symbol: "ر.ع", decimals: 3 },
  USD: { label: "دولار", symbol: "$", decimals: 2 },
};

const meta = (currency: string) => CURRENCIES[currency] ?? { label: currency, symbol: currency, decimals: 2 as const };

/** 2800 → "28"، و 2850 → "28.50" */
export function amount(minor: number, currency: string): string {
  const { decimals } = meta(currency);
  const whole = minor % 10 ** decimals === 0;
  return (minor / 10 ** decimals).toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : decimals, maximumFractionDigits: decimals,
  });
}
export const money = (minor: number, currency: string) => `${amount(minor, currency)} ${meta(currency).symbol}`;
export const symbol = (currency: string) => meta(currency).symbol;

/** يقرأ ما يكتبه المستخدم ("12.5" أو "١٢٫٥") ويعيد null إن لم يكن مبلغًا صالحًا. */
export function parseMoney(input: string, currency: string): number | null {
  const { decimals } = meta(currency);
  const text = toLatinDigits(input).replace("٫", ".").trim();
  if (!new RegExp(`^\\d{1,6}(\\.\\d{1,${decimals}})?$`).test(text)) return null;
  const [whole = "0", fraction = ""] = text.split(".");
  return Number(whole) * 10 ** decimals + Number(fraction.padEnd(decimals, "0"));
}
export const toInput = (minor: number, currency: string) => {
  const { decimals } = meta(currency);
  return String(Number((minor / 10 ** decimals).toFixed(decimals)));
};

export const toLatinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));

/** للعرض في السلة فقط. المبلغ المعتمد يحسبه place_order في قاعدة البيانات بالمعادلة نفسها. */
export function totals(subtotal: number, taxRate: number, included: boolean) {
  const tax = Math.round(included ? (subtotal * taxRate) / (100 + taxRate) : (subtotal * taxRate) / 100);
  return { subtotal, tax, total: included ? subtotal : subtotal + tax };
}
