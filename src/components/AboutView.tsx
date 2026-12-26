import {
  Award,
  Calculator,
  CalendarOff,
  FileSpreadsheet,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { UniversityEmblem } from './UniversityEmblem';

export function AboutView() {
  return (
    <div className="space-y-5 animate-rise max-w-4xl mx-auto">
      <div>
        <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
          حول المنصة
        </h1>
      </div>

      {/* University & Platform Header */}
      <section className="surface-card p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <UniversityEmblem size={72} />
        <div className="space-y-1.5">
          <h2 className="font-cairo font-extrabold text-lg sm:text-xl text-navy">
            قسم علوم الحاسوب - كلية العلوم - جامعة النهرين
          </h2>
          <p className="text-sm font-cairo font-bold text-emerald-deep">
            نظام احتساب أجور المحاضرات الإضافية للتدريسيين
          </p>
          <p className="text-xs text-slate-500">
            وزارة التعليم العالي والبحث العلمي — جمهورية العراق
          </p>
        </div>
      </section>

      {/* Complete Idea & Features */}
      <section className="surface-card p-6 space-y-4">
        <h3 className="font-cairo font-bold text-base text-navy">
          فكرة المنصة وأهدافها
        </h3>
        <p className="text-sm text-slate-700 leading-relaxed">
          منصة رقمية متكاملة لتبسيط وأتمتة احتساب وتدقيق وإدارة أجور المحاضرات
          الإضافية للتدريسيين في الجامعات والكليات العراقية، بالاعتماد الدقيق على
          الضوابط والتعليمات الجامعية وهيكل استمارة الاحتساب الرسمية.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3">
            <Calculator className="w-5 h-5 text-navy shrink-0 mt-0.5" />
            <div>
              <p className="font-cairo font-bold text-xs text-navy">
                احتساب تلقائي فوري
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                حساب الساعات الأولية والعليا والمبالغ المستحقة أسبوعياً وشهرياً مع
                التفقيط التلقائي بالدينار العراقي.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3">
            <CalendarOff className="w-5 h-5 text-amber-deep shrink-0 mt-0.5" />
            <div>
              <p className="font-cairo font-bold text-xs text-navy">
                إدارة العطل والنصاب
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                خصم العطل الرسمية والأعياد والامتحانات تلقائياً، وتصفير النصاب خلال
                العطلة الربيعية أو الصيفية.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-emerald shrink-0 mt-0.5" />
            <div>
              <p className="font-cairo font-bold text-xs text-navy">
                تصدير واستيراد Excel و PDF
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                إخراج استمارة رسمية بصيغة Excel وطباعة A4 جاهزة للتوقيع، مع
                دعم رفع البيانات والنسخ الاحتياطي عبر Google Drive.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-navy shrink-0 mt-0.5" />
            <div>
              <p className="font-cairo font-bold text-xs text-navy">
                بوابات التدقيق والإدارة
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                تنظيم العمل بين التدريسي والمدقق المالي ورئيس القسم مع إمكانية قفل
                التدقيق يدوياً أو تلقائياً بمؤقت شهري.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Detailed Calculation Rules & Formulas Guide */}
      <section className="surface-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Scale className="w-5 h-5 text-navy shrink-0" />
          <h3 className="font-cairo font-bold text-base text-navy">
            آلية ومعادلات الاحتساب والضوابط المعتمدة
          </h3>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <div className="rounded-xl bg-navy-tint/60 border border-navy/15 p-3.5 space-y-1">
            <p className="font-cairo font-bold text-navy">
              1. الساعات الإضافية للدراسات الأولية
            </p>
            <p>
              مجموع الأولية للأسبوع = مجموع الساعات الفعالة (الأحد إلى الخميس بعد
              استبعاد العطل) + ساعات المشاريع + ساعات اللجان.
            </p>
            <p className="font-cairo font-semibold text-navy">
              الساعات الإضافية الأولية المستحقة = (مجموع الأولية + اللجان) - النصاب الأسبوعي
            </p>
            <p className="text-xs text-slate-600">
              إذا كان الناتج صفراً أو سالباً تُحسب الساعات الإضافية الأولية صفراً.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <p className="font-cairo font-bold text-navy">
              2. الساعات الإضافية للدراسات العليا (ماجستير ودكتوراه)
            </p>
            <p>
              مجموع الماجستير = (ساعات الأيام الفعالة × 2) + ساعات المشاريع، وبنفس
              المعادلة للدكتوراه (مع إمكانية تفعيل أو إيقاف معامل ×2 لكل صف).
            </p>
            <p>
              إجمالي الدراسات العليا الخام = مجموع الماجستير + مجموع الدكتوراه.
            </p>
          </div>

          <div className="rounded-xl bg-amber-tint/60 border border-amber/25 p-3.5 space-y-1">
            <p className="font-cairo font-bold text-amber-deep">
              3. قاعدة تصفية عجز النصاب الأسبوعي
            </p>
            <p>
              عند وجود عجز في النصاب الأسبوعي (بسبب عطلة رسمية أو امتحانات بحيث يكون
              مجموع الأولية أقل من النصاب)، يُخصم مقدار العجز أولاً من ساعات الدراسات
              العليا:
            </p>
            <p className="font-cairo font-semibold text-slate-900">
              الساعات العليا المستحقة = أقصى قيمة بين (0) و (إجمالي العليا - مقدار العجز)
            </p>
          </div>

          <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-1">
            <p className="font-cairo font-bold text-sky-900">
              4. ضوابط النصاب الأسبوعي والعطلة الربيعية والصيفية
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-700">
              <li>نصاب رئيس القسم: <strong>4 ساعات</strong> أسبوعياً.</li>
              <li>نصاب مقرر القسم: <strong>6 ساعات</strong> أسبوعياً.</li>
              <li>نصاب التدريسي: <strong>8 ساعات</strong> أسبوعياً.</li>
              <li>إذا كان عمر التدريسي أكبر من <strong>50 سنة</strong> ينقص من النصاب <strong>ساعتان</strong>.</li>
              <li>
                خلال <strong>العطلة الربيعية أو الصيفية</strong> يُحتسب النصاب{' '}
                <strong>صفراً</strong>، فتُحسب جميع الساعات الأولية إضافية بالكامل دون طرح نصاب.
              </li>
            </ul>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-navy shrink-0" />
              <p className="font-cairo font-bold text-navy">
                5. جدول الأجور والترقية العلمية وسط الشهر
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <p className="font-cairo font-bold text-navy">أستاذ</p>
                <p className="text-slate-600 tabular-nums mt-0.5">10,000 / 20,000 د.ع</p>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <p className="font-cairo font-bold text-navy">أستاذ مساعد</p>
                <p className="text-slate-600 tabular-nums mt-0.5">8,000 / 12,000 د.ع</p>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <p className="font-cairo font-bold text-navy">مدرس</p>
                <p className="text-slate-600 tabular-nums mt-0.5">6,000 / 10,000 د.ع</p>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 p-2">
                <p className="font-cairo font-bold text-navy">مدرس مساعد</p>
                <p className="text-slate-600 tabular-nums mt-0.5">5,000 / 8,000 د.ع</p>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              عند صدور ترقية علمية أو تغيير منصب وسط الشهر، يمكن تفعيل خيار «ترقية / سعر
              خاص» للأسبوع المعني ليُحسب كل أسبوع بسعره ونصابه الفعلي بدقة.
            </p>
          </div>

          <div className="rounded-xl bg-emerald-tint/70 border border-emerald/25 p-3.5 space-y-1">
            <p className="font-cairo font-bold text-emerald-deep">
              6. المبلغ الكلي المستحق والتفقيط
            </p>
            <p>
              مبلغ الأسبوع = (الساعات الأولية المستحقة × أجر الساعة الأولية) +
              (الساعات العليا المستحقة × أجر الساعة العليا)، ثم يُجمع إجمالي الأسابيع
              الخمسة ويُحوَّل تلقائياً إلى التفقيط الرسمي بالدينار العراقي.
            </p>
          </div>
        </div>
      </section>

      {/* Clean Refined Developer & Version Footer */}
      <footer className="surface-card px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-right">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 text-sm">
          <span className="text-slate-500">تم التطوير بواسطة:</span>
          <span className="font-cairo font-extrabold text-navy">
            معمر هاني أحمد
          </span>
        </div>
        <span className="inline-flex items-center rounded-full bg-navy-tint border border-navy/15 px-3.5 py-1 text-xs font-cairo font-bold text-navy tabular-nums">
          الإصدار 0.1
        </span>
      </footer>
    </div>
  );
}
