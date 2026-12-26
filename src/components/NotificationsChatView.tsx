import {
  ArrowLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  ARABIC_MONTHS,
  WEEK_ORDINALS,
  type CorrectionNote,
} from '../shared/types';
import { formatDateTimeArabic } from '../utils/format';

interface NotificationsChatViewProps {
  correctionNotes: CorrectionNote[];
  onJumpToCorrection: (month: number, weekIndex: number) => void;
  onMarkResolved: (note: CorrectionNote) => void;
  onMarkRead: (note: CorrectionNote) => void;
}

export function NotificationsChatView({
  correctionNotes,
  onJumpToCorrection,
  onMarkResolved,
  onMarkRead,
}: NotificationsChatViewProps) {
  return (
    <div className="space-y-5 animate-rise max-w-3xl mx-auto">
      <div className="flex items-center gap-2.5">
        <span className="w-9 h-9 rounded-xl bg-navy-tint text-navy flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5" />
        </span>
        <div>
          <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
            الإشعارات والتبليغات
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            الملاحظات والتوجيهات الواردة من رئيس القسم والمدقق المالي.
          </p>
        </div>
      </div>

      {correctionNotes.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-slate-500">
          لا توجد إشعارات أو ملاحظات حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {correctionNotes.map((note) => {
            const resolved = note.status === 'RESOLVED';
            const unread = !note.readAt;
            return (
              <article
                key={note.id}
                onClick={() => {
                  if (unread) onMarkRead(note);
                }}
                className={`surface-card p-4 sm:p-5 space-y-3 transition ${
                  unread
                    ? 'border-danger/40 bg-danger-tint/20 cursor-pointer'
                    : resolved
                      ? 'opacity-85'
                      : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {unread && (
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-danger inline-block"
                        title="إشعار غير مقروء"
                      />
                    )}
                    <span className="text-xs font-cairo font-bold text-navy bg-navy-tint px-2.5 py-1 rounded-full">
                      {ARABIC_MONTHS[note.month]} — الأسبوع{' '}
                      {WEEK_ORDINALS[note.weekIndex - 1] || note.weekIndex}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                      resolved
                        ? 'bg-emerald-tint text-emerald-deep border-emerald/25'
                        : unread
                          ? 'bg-danger-tint text-danger-deep border-danger/25'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {resolved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم التصحيح</span>
                      </>
                    ) : unread ? (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        <span>إشعار جديد</span>
                      </>
                    ) : (
                      <>
                        <CheckCheck className="w-3.5 h-3.5 text-emerald" />
                        <span>تمت القراءة</span>
                      </>
                    )}
                  </span>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed">
                  {note.content}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <span>المرسل: {note.senderName}</span>
                  <span>{formatDateTimeArabic(note.createdAt)}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (unread) onMarkRead(note);
                      onJumpToCorrection(note.month, note.weekIndex);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy-deep text-white px-3.5 py-2 text-xs font-cairo font-bold transition"
                  >
                    <span>الانتقال المباشر للتعديل</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>

                  {!resolved && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (unread) onMarkRead(note);
                        onMarkResolved(note);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald hover:bg-emerald-deep text-white px-3.5 py-2 text-xs font-cairo font-bold transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تم التصحيح</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
