import { useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  CheckCircle2,
  Clock,
  MessageSquare,
  Send,
} from 'lucide-react';
import {
  ARABIC_MONTHS,
  WEEK_ORDINALS,
  type ChatMessage,
  type CorrectionNote,
  type UserRecord,
} from '../shared/types';
import { formatDateTimeArabic, formatTimeArabic } from '../utils/format';

interface NotificationsChatViewProps {
  currentUser: UserRecord;
  correctionNotes: CorrectionNote[];
  messages: ChatMessage[];
  onJumpToCorrection: (month: number, weekIndex: number) => void;
  onMarkResolved: (note: CorrectionNote) => void;
  onSendMessage: (content: string) => void;
}

export function NotificationsChatView({
  currentUser,
  correctionNotes,
  messages,
  onJumpToCorrection,
  onMarkResolved,
  onSendMessage,
}: NotificationsChatViewProps) {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <div className="space-y-5 animate-rise">
      <div>
        <h1 className="font-cairo font-extrabold text-xl sm:text-2xl text-navy">
          صندوق التبليغات والمحادثة
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          ملاحظات التعديل الرسمية الواردة من المدقق المالي ورئاسة القسم مع إمكانية
          الانتقال المباشر للتصحيح والرد الفوري.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Correction Notes Column */}
        <section className="lg:col-span-6 space-y-3">
          <h2 className="font-cairo font-bold text-base text-navy">
            ملاحظات التعديل الرسمية ({correctionNotes.length})
          </h2>

          {correctionNotes.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-slate-500">
              لا توجد ملاحظات تعديل رسمية حالياً.
            </div>
          ) : (
            correctionNotes.map((note) => {
              const resolved = note.status === 'RESOLVED';
              return (
                <article
                  key={note.id}
                  className={`surface-card p-4 space-y-3 ${
                    resolved ? 'opacity-85' : 'border-danger/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-cairo font-bold text-navy bg-navy-tint px-2.5 py-1 rounded-full">
                      {ARABIC_MONTHS[note.month]} — الأسبوع{' '}
                      {WEEK_ORDINALS[note.weekIndex - 1] || note.weekIndex}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                        resolved
                          ? 'bg-emerald-tint text-emerald-deep border-emerald/25'
                          : 'bg-danger-tint text-danger-deep border-danger/25'
                      }`}
                    >
                      {resolved ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم التصحيح</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>مطلوب تصحيح</span>
                        </>
                      )}
                    </span>
                  </div>

                  <p className="text-sm text-slate-800 leading-relaxed">
                    {note.content}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                    <span>من: {note.senderName}</span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald" />
                      <span>
                        {note.deliveredAt
                          ? `وصلت ${formatDateTimeArabic(note.deliveredAt)}`
                          : 'استُلمت عند المزامنة'}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onJumpToCorrection(note.month, note.weekIndex)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy-deep text-white px-3.5 py-2 text-xs font-cairo font-bold transition"
                    >
                      <span>الانتقال المباشر للتعديل</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>

                    {!resolved && (
                      <button
                        type="button"
                        onClick={() => onMarkResolved(note)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald hover:bg-emerald-deep text-white px-3.5 py-2 text-xs font-cairo font-bold transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>وسم بـ تم التصحيح</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Chat Thread Column */}
        <section className="lg:col-span-6 surface-card flex flex-col h-[560px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 bg-slate-50">
            <MessageSquare className="w-4 h-4 text-navy" />
            <h2 className="font-cairo font-bold text-sm text-navy">
              المحادثة المباشرة مع الحسابات ورئاسة القسم
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas/60">
            {messages.length === 0 ? (
              <p className="text-center text-sm text-slate-500 mt-10">
                لا توجد رسائل بعد. يمكنك بدء المحادثة أدناه.
              </p>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === currentUser.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed border ${
                        isMine
                          ? 'bg-navy text-white border-navy rounded-tr-sm'
                          : 'bg-white text-slate-800 border-slate-200 rounded-tl-sm'
                      }`}
                    >
                      <p
                        className={`text-[11px] font-cairo font-bold mb-1 ${
                          isMine ? 'text-white/80' : 'text-navy'
                        }`}
                      >
                        {msg.senderName}
                      </p>
                      <p>{msg.content}</p>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 px-1">
                      {formatTimeArabic(msg.createdAt)}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="اكتب ردك هنا..."
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-navy"
            />
            <button
              type="submit"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-navy hover:bg-navy-deep text-white px-4 py-2 text-sm font-cairo font-bold transition"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">إرسال</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
