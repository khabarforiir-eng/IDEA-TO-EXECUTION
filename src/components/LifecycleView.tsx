import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  I2E_STAGES,
  getStageByNumber,
  getStageDocs,
} from '../data/i2eMethodology';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type {
  ActivityStatus,
  HypothesisRecord,
  LessonLearnedRecord,
  ProjectRecord,
  WorkspaceSection,
} from '../types/i2e';

interface LifecycleViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  selectedStage: number;
  onSelectStage: (stageNumber: number) => void;
  onToggleActivity: (
    stageNumber: number,
    stageCode: string,
    activityCode: string,
    nextStatus: ActivityStatus,
    assignee: string,
    notes: string,
  ) => Promise<void>;
  onOpenDocument: (docKey: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onSaveHypothesis: (
    item: Omit<HypothesisRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean,
  ) => Promise<void>;
  onDeleteHypothesis: (id: string) => Promise<void>;
  onCreateLesson: (
    item: Omit<LessonLearnedRecord, 'ownerId' | 'projectId' | 'createdAt'>,
  ) => Promise<void>;
  onDeleteLesson: (id: string) => Promise<void>;
}

const STATUS_LABELS: Record<ActivityStatus, string> = {
  pending: 'شروع‌نشده',
  in_progress: 'در حال انجام',
  completed: 'تکمیل‌شده',
  skipped: 'صرف‌نظر (Lite)',
};

export function LifecycleView({
  project,
  bundle,
  selectedStage,
  onSelectStage,
  onToggleActivity,
  onOpenDocument,
  onNavigate,
  onSaveHypothesis,
  onDeleteHypothesis,
  onCreateLesson,
  onDeleteLesson,
}: LifecycleViewProps) {
  const stage = getStageByNumber(selectedStage);
  const stageDocs = getStageDocs(selectedStage);
  const [tab, setTab] = useState<'activities' | 'blueprint' | 'special'>('activities');

  // Stage 3 Hypothesis form
  const [hypStatement, setHypStatement] = useState('');
  const [hypMethod, setHypMethod] = useState('');
  const [hypCriterion, setHypCriterion] = useState('');

  // Stage 10 Lesson form
  const [lessonCat, setLessonCat] = useState('مدیریت پروژه');
  const [lessonDesc, setLessonDesc] = useState('');
  const [lessonRec, setLessonRec] = useState('');

  const handleAddHyp = async (e: FormEvent) => {
    e.preventDefault();
    if (!hypStatement.trim()) return;
    const nextNum = String(bundle.hypotheses.length + 1).padStart(3, '0');
    await onSaveHypothesis(
      {
        id: `HYP-${Date.now().toString(36)}`,
        hypCode: `HYP-${nextNum}`,
        statement: hypStatement.trim(),
        importance: 'بالا',
        testMethod: hypMethod.trim(),
        requiredData: 'داده واقعی مصاحبه یا آزمون میدانی',
        successCriterion: hypCriterion.trim(),
        actualResult: '',
        status: 'untested',
      },
      true,
    );
    setHypStatement('');
    setHypMethod('');
    setHypCriterion('');
  };

  const handleAddLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!lessonDesc.trim() || !lessonRec.trim()) return;
    const nextNum = String(bundle.lessons.length + 1).padStart(3, '0');
    await onCreateLesson({
      id: `LSN-${Date.now().toString(36)}`,
      code: `LSN-${nextNum}`,
      stageNumber: selectedStage,
      category: lessonCat,
      description: lessonDesc.trim(),
      recommendation: lessonRec.trim(),
      owner: project.projectManagerName || 'مدیر پروژه',
    });
    setLessonDesc('');
    setLessonRec('');
  };

  const actMap = new Map(
    bundle.activities
      .filter((a) => a.stageNumber === selectedStage)
      .map((a) => [a.code, a]),
  );

  const completedInStage = stage.activities.filter(
    (a) => actMap.get(a.code)?.status === 'completed',
  ).length;

  return (
    <div className="space-y-6">
      {/* Horizontal 10-stage selector */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-max items-center gap-1">
          {I2E_STAGES.map((s) => {
            const active = s.number === selectedStage;
            return (
              <button
                key={s.code}
                type="button"
                onClick={() => {
                  onSelectStage(s.number);
                  setTab('activities');
                }}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <span className="ltr-code ml-1.5 opacity-80">{s.code}</span>
                {s.shortTitleFa}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="ltr-code">{stage.code}</span>
              <span aria-hidden="true">·</span>
              <span className="ltr-code">{stage.titleEn}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {completedInStage} از {stage.activities.length} فعالیت تکمیل‌شده
              </span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
              مرحله {stage.number}: {stage.titleFa}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {stage.goal}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {stage.gateCode && (
              <button
                type="button"
                onClick={() => onNavigate('gates')}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                بررسی {stage.gateCode}
              </button>
            )}
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-1 border-b border-slate-200 pb-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('activities')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'activities'
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            فعالیت‌ها و اسناد مرحله ({stage.activities.length} / {stageDocs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('blueprint')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              tab === 'blueprint'
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            شناسنامه ۱۲مؤلفه‌ای متدولوژی
          </button>
          {(selectedStage === 3 || selectedStage === 10) && (
            <button
              type="button"
              onClick={() => setTab('special')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                tab === 'special'
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {selectedStage === 3
                ? `آزمون فرضیات (${bundle.hypotheses.length})`
                : `مخزن درس‌آموخته‌ها (${bundle.lessons.length})`}
            </button>
          )}
        </div>

        {/* Tab 1: Activities & Docs */}
        {tab === 'activities' && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                چک‌لیست فعالیت‌های عملیاتی
              </h3>
              <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {stage.activities.map((act) => {
                  const rec = actMap.get(act.code);
                  const st: ActivityStatus = rec?.status || 'pending';
                  const isLiteReq = project.executionLevel === 'lite' && act.requiredForLite;
                  return (
                    <div
                      key={act.code}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleActivity(
                              stage.number,
                              stage.code,
                              act.code,
                              st === 'completed' ? 'pending' : 'completed',
                              rec?.assignee || project.projectManagerName || '',
                              rec?.notes || '',
                            )
                          }
                          aria-label={`تغییر وضعیت ${act.title}`}
                          className="mt-0.5 shrink-0 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                        >
                          {st === 'completed' ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                          ) : st === 'in_progress' ? (
                            <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-300 dark:text-slate-600" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="ltr-code text-xs text-slate-500 dark:text-slate-400">
                              {act.code}
                            </span>
                            <span
                              className={`text-sm font-medium ${
                                st === 'completed'
                                  ? 'text-slate-500 line-through dark:text-slate-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {act.title}
                            </span>
                            {isLiteReq && (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                · ضروری در Lite
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {act.description}
                          </p>
                        </div>
                      </div>

                      <select
                        value={st}
                        onChange={(e) =>
                          void onToggleActivity(
                            stage.number,
                            stage.code,
                            act.code,
                            e.target.value as ActivityStatus,
                            rec?.assignee || project.projectManagerName || '',
                            rec?.notes || '',
                          )
                        }
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                      >
                        {(Object.keys(STATUS_LABELS) as ActivityStatus[]).map((k) => (
                          <option key={k} value={k}>
                            {STATUS_LABELS[k]}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                مستندات این مرحله ({stageDocs.length})
              </h3>
              <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {stageDocs.map((tpl) => {
                  const saved = bundle.documents.find((d) => d.docKey === tpl.docKey);
                  return (
                    <button
                      key={tpl.docKey}
                      type="button"
                      onClick={() => onOpenDocument(tpl.docKey)}
                      className="flex w-full items-start justify-between gap-2 px-4 py-3 text-right hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span className="ltr-code">{tpl.docKey}</span>
                          <span>·</span>
                          <span>{tpl.docLevel}</span>
                        </div>
                        <div className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {tpl.titleFa}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-medium ${
                          saved?.status === 'Approved'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : saved
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {saved?.status === 'Approved' ? 'مصوب' : saved ? 'ثبت‌شده' : 'ایجاد'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: 12-Component Blueprint */}
        {tab === 'blueprint' && (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <InfoBlock title="مبانی علمی" items={stage.scientificFoundations} />
            <InfoBlock title="ورودی‌ها" items={stage.inputs} />
            <InfoBlock title="ترتیب اجرای فعالیت‌ها" items={stage.sequence} ordered />
            <InfoBlock title="روش‌ها و ابزارها" items={stage.methodsAndTools} />
            <InfoBlock title="خروجی‌ها" items={stage.outputs} />
            <InfoBlock title="معیارهای پذیرش مرحله" items={stage.acceptanceCriteria} />
            <InfoBlock title="مسئولیت‌ها و نقش‌ها" items={stage.roles} />
            <InfoBlock title="نقش کنترل‌شده هوش مصنوعی (فصل ۷)" items={stage.aiRole} />
            <div className="md:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                معیار عبور به مرحله بعد
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                {stage.gateTitle}
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {stage.gateDescription}
              </p>
            </div>
          </div>
        )}

        {/* Tab 3: Stage 3 Hypotheses or Stage 10 Lessons */}
        {tab === 'special' && selectedStage === 3 && (
          <div className="mt-6 space-y-6">
            <form
              onSubmit={handleAddHyp}
              className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <input
                type="text"
                value={hypStatement}
                onChange={(e) => setHypStatement(e.target.value)}
                placeholder="شرح فرضیه قابل آزمون..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-900"
                required
              />
              <input
                type="text"
                value={hypMethod}
                onChange={(e) => setHypMethod(e.target.value)}
                placeholder="روش آزمون (مصاحبه، MVP...)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={hypCriterion}
                onChange={(e) => setHypCriterion(e.target.value)}
                placeholder="معیار تأیید یا رد..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm md:col-span-3 dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-4 w-4" />
                افزودن فرضیه
              </button>
            </form>

            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {bundle.hypotheses.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">هنوز فرضیه‌ای برای اعتبارسنجی ثبت نشده است.</p>
              ) : (
                bundle.hypotheses.map((h) => (
                  <div key={h.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
                    <div className="max-w-2xl">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="ltr-code">{h.hypCode}</span>
                        <span>·</span>
                        <span>روش: {h.testMethod || '—'}</span>
                        <span>·</span>
                        <span>معیار: {h.successCriterion || '—'}</span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {h.statement}
                      </p>
                      {h.actualResult && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          نتیجه واقعی: {h.actualResult}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={h.status}
                        onChange={(e) =>
                          void onSaveHypothesis(
                            { ...h, status: e.target.value as HypothesisRecord['status'] },
                            false,
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="untested">آزمون‌نشده</option>
                        <option value="testing">در حال آزمون</option>
                        <option value="validated">تأییدشده</option>
                        <option value="invalidated">ردشده</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void onDeleteHypothesis(h.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="حذف فرضیه"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'special' && selectedStage === 10 && (
          <div className="mt-6 space-y-6">
            <form
              onSubmit={handleAddLesson}
              className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-3 dark:border-slate-800 dark:bg-slate-950"
            >
              <input
                type="text"
                value={lessonCat}
                onChange={(e) => setLessonCat(e.target.value)}
                placeholder="دسته‌بندی"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={lessonDesc}
                onChange={(e) => setLessonDesc(e.target.value)}
                placeholder="شرح تجربه یا چالش..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-900"
                required
              />
              <input
                type="text"
                value={lessonRec}
                onChange={(e) => setLessonRec(e.target.value)}
                placeholder="توصیه عملیاتی برای پروژه‌های آینده..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm md:col-span-2 dark:border-slate-700 dark:bg-slate-900"
                required
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-4 w-4" />
                ثبت درس‌آموخته
              </button>
            </form>

            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {bundle.lessons.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">هنوز درس‌آموخته‌ای ثبت نشده است.</p>
              ) : (
                bundle.lessons.map((l) => (
                  <div key={l.id} className="flex items-start justify-between gap-4 p-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="ltr-code">{l.code}</span>
                        <span>·</span>
                        <span>{l.category}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {l.description}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        توصیه: {l.recommendation}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteLesson(l.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InfoBlock({
  title,
  items,
  ordered = false,
}: {
  title: string;
  items: string[];
  ordered?: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h4>
      {ordered ? (
        <ol className="mt-3 list-decimal space-y-1.5 pr-5 text-sm text-slate-600 dark:text-slate-400">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      ) : (
        <ul className="mt-3 list-disc space-y-1.5 pr-5 text-sm text-slate-600 dark:text-slate-400">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
