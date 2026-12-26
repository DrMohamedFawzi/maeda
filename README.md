# مائدة

قائمة رقمية وطلب من الطاولة عبر QR، مع شاشة مطبخ وكاشير ولوحة إدارة. متعدد المطاعم والفروع.

Next.js 16، TypeScript، Tailwind CSS 4، Supabase (PostgreSQL وAuth وRealtime وStorage).

## التشغيل السريع

تحتاج Node.js 22 فقط. لا حساب خارجي ولا قاعدة بيانات تجهزها.

```
npm install
npm run build
npm start
```

تُنشأ القاعدة وحدها عند أول زيارة. ضع `DEMO_PASSWORD` (10 أحرف فأكثر) قبل أول تشغيل ليُنشأ مطعم تجربة على `/r/demo` بحسابات `owner` و`manager` و`cashier` و`kitchen` على `@example.test`.

## اختيار القاعدة

| الوضع | متى | ما تضبطه |
|---|---|---|
| مدمجة (PGlite) | المعاينة، ومطعم صغير | لا شيء. الأفضل `DATA_DIR` لمجلد دائم |
| PostgreSQL لديك | خادم فيه PostgreSQL 16 فأحدث | `DATABASE_URL` بمستخدم يملك CREATEROLE |
| Supabase | الإطلاق: بث فوري وبريد ونسخ احتياطي | `NEXT_PUBLIC_SUPABASE_URL` والمفتاحان، ثم إعادة البناء |

- MySQL وSQLite غير مدعومين: قواعد الأمان مكتوبة داخل PostgreSQL.
- القاعدة المدمجة لعملية واحدة فقط، وتحتاج نحو 1 غيغابايت ذاكرة عند أول تشغيل ونصفها بعده.
- في الوضعين الأولين: تحديث الشاشات كل 3 ثوانٍ، ولا تأكيد للبريد ولا استعادة كلمة مرور بالبريد.
- انسخ `DATA_DIR` احتياطيًا والموقع متوقف. فيه القاعدة والصور.
- عند تبديل القاعدة احذف `.next` وأعد البناء.

## التشغيل مع Supabase

1. انسخ `.env.example` إلى `.env.local` واملأ مفاتيح Supabase من Project Settings.
2. طبّق قاعدة البيانات:
   ```
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. في Supabase، افتح Authentication ثم URL Configuration، وأضف `http://localhost:3000/**` إلى Redirect URLs.
4. `npm run dev` ثم افتح http://localhost:3000

لبيانات تجربة على Supabase، في مشروع تطوير فقط: املأ `SEED_PASSWORD` و`SEED_CONFIRM` ثم `npm run seed`. القائمة على `/r/demo`.

## الاختبارات

ثبّت أدواتها أولًا بالأمر `npm run tools`، فهي ليست ضمن مكتبات التشغيل.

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
src/lib/local/         التشغيل دون Supabase: القاعدة والدخول والصور
tests/                 unit و db
```

## خارج هذه النسخة

الدفع الإلكتروني واشتراك المطاعم (الخيار ظاهر للزبون ومعطّل)، التوصيل، SMS، الكوبونات، الطابعة الحرارية.
لإضافة بوابة دفع: أضف `online` إلى نوع `payment_method`، وأنشئ الطلب بحالة لا يراها المطبخ حتى يؤكد Webhook الدفع.
