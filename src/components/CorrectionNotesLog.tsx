import { useState } from 'react';
import {
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  ARABIC_MONTHS,
  WEEK_ORDINALS,
  type CorrectionNote,
  type UserRecord,
} from '../shared/types';
import { formatDateTimeArabic, formatTimeArabic } from '../utils/format';

export const EDIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export function getRemainingEditMinutes(createdAt: string, nowMs = Date.now()): number {
  const createdMs = Date.parse(createdAt);
  if (Number.isNaN(createdMs)) return 0;
  const remainingMs = EDIT_WINDOW_MS - (nowMs - createdMs);
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 60_000);
}

interface CorrectionNotesLogProps {
  notes: CorrectionNote[];
  professors: UserRecord[];
  disabled?: boolean;
  onUpdateNote: (note: CorrectionNote, newContent: string) => void;
  onDeleteNote: (note: CorrectionNote) => void;
}

export function CorrectionNotesLog({
  notes,
  professors,
  disabled = false,
  onUpdateNote,
  onDeleteNote,
}: CorrectionNotesLogProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const sortedNotes = [...notes].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  const getProfName = (profId: string) =>
    professors.find((p) => p.id === profId)?.fullName ?? 'تدريسي';

  return (
    <section className="surface-card p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-cairo font-bold text-sm text-navy">
          سجل الملاحظات
        </h2>
        <span className="text-[11px] font-bold bg-navy-tint text-navy px-2.5 py-0.5 rounded-full tabular-nums">
          {sortedNotes.length}
        </span>
      </div>

      {sortedNotes.length === 0 ? (
        <p className="text-center text-xs text-slate-500 py-6">
          لا توجد ملاحظات مسجلة بعد.
        </p>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto">
          {sortedNotes.map((note) => {
            const isExpanded = expandedId === note.id;
            const isEditing = editingId === note.id;
            const remainingMins = getRemainingEditMinutes(note.createdAt);
            const canModify = !disabled && remainingMins > 0;

            return (
              <div
                key={note.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
              >
                {/* Collapsed / Header Row: Professor Name + 1-line preview + Left Chevron */}
                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((cur) => (cur === note.id ? null : note.id))
                  }
                  className="w-full text-right px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-100/70 transition"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-cairo font-bold text-xs text-navy">
                        {getProfName(note.professorId)}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {ARABIC_MONTHS[note.month]} • الأسبوع{' '}
                        {WEEK_ORDINALS[note.weekIndex - 1] || note.weekIndex}
                      </span>
                    </div>
                    {!isExpanded && (
                      <p className="text-xs text-slate-600 line-clamp-1">
                        {note.content}
                      </p>
                    )}
                  </div>

                  <span className="shrink-0 p-1 rounded-lg text-slate-500">
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {/* Expanded Full Details + 15-min Edit/Delete */}
                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200 bg-white space-y-3">
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs resize-none focus:border-navy"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const trimmed = editDraft.trim();
                              if (!trimmed) return;
                              onUpdateNote(note, trimmed);
                              setEditingId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-navy text-white px-3 py-1 text-xs font-cairo font-bold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>حفظ التعديل</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {note.content}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                      <span>{formatDateTimeArabic(note.createdAt)}</span>
                      {note.status === 'RESOLVED' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-deep font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم التصحيح</span>
                        </span>
                      ) : note.readAt ? (
                        <span className="inline-flex items-center gap-1 text-navy font-semibold">
                          <CheckCheck className="w-3.5 h-3.5 text-emerald" />
                          <span>قُرئت ({formatTimeArabic(note.readAt)})</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-deep font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          <span>مُرسلة للتدريسي</span>
                        </span>
                      )}
                    </div>

                    {/* 15-Minute Edit & Delete Bar */}
                    {(canModify || disabled) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {canModify ? (
                          <>
                            <span className="text-[11px] text-amber-deep font-medium">
                              متاح التعديل والحذف لمدة {remainingMins} دقيقة
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(note.id);
                                  setEditDraft(note.content);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-navy/25 bg-navy-tint hover:bg-blue-100 text-navy px-2.5 py-1 text-[11px] font-cairo font-bold"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteNote(note)}
                                className="inline-flex items-center gap-1 rounded-lg border border-danger/25 bg-danger-tint hover:bg-red-100 text-danger-deep px-2.5 py-1 text-[11px] font-cairo font-bold"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>حذف</span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            البوابة مقفلة حالياً
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
