# مائدة

قائمة رقمية وطلب من الطاولة عبر QR، مع شاشة مطبخ وكاشير ولوحة إدارة. متعدد المطاعم والفروع.

Next.js 16، TypeScript، Tailwind CSS 4، Supabase (PostgreSQL وAuth وRealtime وStorage).

## التشغيل

تحتاج Node.js 22 ومشروعًا على [Supabase](https://supabase.com).

1. `npm install`
2. انسخ `.env.example` إلى `.env.local` واملأ مفاتيح Supabase من Project Settings.
3. طبّق قاعدة البيانات:
   ```
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
4. في Supabase، افتح Authentication ثم URL Configuration، وأضف `http://localhost:3000/**` إلى Redirect URLs.
5. `npm run dev` ثم افتح http://localhost:3000

لبيانات تجربة جاهزة، على مشروع تطوير فقط: املأ `SEED_PASSWORD` و`SEED_CONFIRM` ثم `npm run seed`. القائمة على `/r/demo`.

## الاختبارات

| الأمر | ما يفحصه |
|---|---|
| `npm test` | المال والضريبة وساعات العمل والمدخلات |
| `npm run test:db` | الصلاحيات والعزل وسلامة الطلب على Postgres حقيقي. يحتاج `TEST_DATABASE_URL` لخادم Postgres 16 محلي |
| `npm run lint` و`npm run typecheck` | الكود |

## النشر على Vercel

1. اربط المستودع، وأضف متغيرات `.env.example` (عدا `SEED_*`)، واجعل `NEXT_PUBLIC_APP_URL` نطاقك النهائي **قبل طباعة رموز QR**.
2. أضف `https://نطاقك/**` إلى Redirect URLs في Supabase، وغيّر Site URL.
3. راجع قائمة ما قبل الإطلاق في [docs/SECURITY.md](docs/SECURITY.md).

## البنية

```
supabase/migrations/   الجداول، الصلاحيات، الطلبات، الإدارة، الصور والبث
src/app/               المسارات فقط: تجلب البيانات وتعرض
src/features/          menu (الزبون) · tracking · board (الكاشير) · kitchen · admin · auth · marketing
src/components/ui/     مكونات الواجهة المشتركة
src/lib/               المال، الساعات، الجلسة، الأخطاء، التحقق
tests/                 unit و db
```

## خارج هذه النسخة

الدفع الإلكتروني واشتراك المطاعم (الخيار ظاهر للزبون ومعطّل)، التوصيل، SMS، الكوبونات، الطابعة الحرارية.
لإضافة بوابة دفع: أضف `online` إلى نوع `payment_method`، وأنشئ الطلب بحالة لا يراها المطبخ حتى يؤكد Webhook الدفع.
