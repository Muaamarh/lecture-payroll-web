# نظام احتساب أجور المحاضرات الإضافية للتدريسيين (تطبيق ويب متجاوب)

تطبيق ويب عربي متكامل (RTL) متجاوب بالكامل مع الموبايل والتابلت واللابتوب والشاشات الكبيرة، يعتمد حرفياً على هيكل ومعادلات وضوابط **«استمارة احتساب أجور المحاضرات الإضافية»** الرسمية (الملف المرجعي: أ.د. خمائل عباس خضير — 2026)، ويعمل بنمط **Offline-First** عبر IndexedDB (Dexie) مع جاهزية كاملة للربط مع **Firebase Authentication (Google Sign-In)** و **Cloudflare Workers + D1 + Durable Objects + R2**.

## الحسابات الافتراضية للتجربة المحلية (قبل ربط Firebase)

> **ملاحظة:** تم فحص الوثيقة الشاملة وملف الإكسل المرجعي والصور الخمس، ولم يتوفر أي بريد إلكتروني محدد داخلها، لذلك تم اعتماد الحسابات الافتراضية التالية:

**كلمة المرور الافتراضية الموحدة:** `Lecture@2026`

| الدور | الاسم | البريد الإلكتروني الافتراضي |
| --- | --- | --- |
| تدريسي (رئيس قسم) | أ.د. خمائل عباس خضير | `khamael.abbas@uobaghdad.edu.iq` |
| تدريسي (مقرر قسم) | أ.م.د. رنا عبد الحسين علي | `rana.ali@uobaghdad.edu.iq` |
| تدريسي | م.د. ليث محمد كامل | `laith.kamel@uobaghdad.edu.iq` |
| مدقق مالي (للقراءة فقط) | أبو الحسابات | `accountant@uobaghdad.edu.iq` |
| أدمن / رئاسة القسم | م. أحمد علي | `admin@uobaghdad.edu.iq` |

تحتوي شاشة تسجيل الدخول على زر **«تسجيل الدخول عبر جوجل»** فقط (بدون زر تخطي)، وعند الضغط عليه في الوضع المحلي تظهر قائمة اختيار الحساب الافتراضي مع البريد وكلمة المرور الجاهزين.

## التشغيل المحلي

```bash
npm install
npm run dev
```

## الاختبارات والبناء

```bash
npm run typecheck
npm test
npm run build
```

## الربط لاحقاً مع Firebase Auth و Cloudflare

1. انسخ `.env.example` إلى `.env` وأدخل مفاتيح مشروع Firebase ورابط Cloudflare Worker:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_API_BASE_URL`
2. في Firebase Console، فعّل مزود **Google** تحت **Authentication → Sign-in method**.
3. أنشئ قاعدة بيانات Cloudflare D1 وطبق المخطط:
   ```bash
   npx wrangler d1 execute lecture-payroll-db --file=worker/schema.sql
   ```
4. انشر الخادم الخلفي (`worker/`):
   ```bash
   npm run worker:deploy
   ```
5. انشر واجهة الويب الناتجة من `npm run build` (`dist/`) على **Cloudflare Pages**.
