import { Calculator, CalendarOff, CheckCircle2, FileSpreadsheet, ShieldCheck } from 'lucide-react';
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
          منصة رقمية متكاملة مصممة باللغة العربية لتبسيط وأتمتة احتساب وتدقيق وإدارة
          أجور المحاضرات الإضافية للتدريسيين في الجامعات والكليات العراقية، بالاعتماد
          الدقيق على الضوابط والتعليمات الجامعية وهيكل استمارة الاحتساب الرسمية.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-3">
            <Calculator className="w-5 h-5 text-navy shrink-0 mt-0.5" />
            <div>
              <p className="font-cairo font-bold text-xs text-navy">
                احتساب تلقائي دقيق
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                طرح النصاب الأسبوعي، خصم العجز من الدراسات العليا أولاً، معامل (×2)
                للدراسات العليا، والترقية العلمية وسط الشهر، والتفقيط التلقائي بالعربية.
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
                خصم العطل الرسمية والامتحانات تلقائياً من الساعات، مع احتساب النصاب
                صفراً خلال العطلة الربيعية أو الصيفية وفق الضوابط.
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

      {/* Developer & Version Footer */}
      <section className="rounded-card bg-navy text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
          <p className="font-cairo font-bold text-sm">
            المطور: معمر هاني أحمد
          </p>
        </div>
        <span className="inline-flex items-center rounded-full bg-white/15 px-3.5 py-1 text-xs font-cairo font-bold tabular-nums">
          رقم الإصدار 0.1
        </span>
      </section>
    </div>
  );
}
