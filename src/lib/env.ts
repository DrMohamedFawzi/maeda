const need = (name: string, value: string | undefined) => {
  if (!value) throw new Error(`المتغير ${name} غير موجود. انسخ .env.example إلى .env.local واملأه.`);
  return value;
};
export const supabaseUrl = () => need("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseAnonKey = () => need("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
// يُستخدم في رموز QR وروابط الدعوات. غيّره بالمتغير NEXT_PUBLIC_APP_URL قبل البناء
const DEFAULT_URL = process.env.NODE_ENV === "production" ? "https://maeda-44a043.sites.msnit-international.com" : "http://localhost:3000";
export const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_URL).replace(/\/$/, "");
export const imageUrl = (path: string) => process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/menu-images/${path}` : `/api/local/image/${path}`;
