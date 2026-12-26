/** تطبيع عربي للبحث: يتجاهل التشكيل ويوحّد أشكال الألف والياء والتاء المربوطة. */
export const normalizeArabic = (s: string) =>
  s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
