import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  I2E_STAGES,
  getDocTemplate,
  getRequiredActivitiesForLevel,
} from '../data/i2eMethodology';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type {
  DocumentFamily,
  ProjectDocumentRecord,
  ProjectRecord,
  WorkspaceSection,
} from '../types/i2e';

const STAGE_PRIMARY_DOCS: Record<number, string> = {
  1: 'DOC-006', // بیانیه نهایی مسئله
  2: 'DOC-009', // بوم ایده
  3: 'DOC-017', // گزارش نهایی اعتبارسنجی
  4: 'DOC-018', // مشخصات نیازمندی‌ها
  5: 'DOC-032', // سند توجیه کسب‌وکار
  6: 'DOC-039', // پروپوزال رسمی پروژه
  7: 'DOC-042', // ساختار شکست کار (WBS)
  8: 'DOC-054', // منشور پروژه
  9: 'DOC-062', // گزارش پیشرفت دوره
  10: 'DOC-079', // گزارش رسمی خاتمه پروژه
};

const SIMPLE_STAGE_PROMPTS: Record<number, string> = {
  1: 'چه مشکلی را می‌خواهید حل کنید و چه کسانی با آن درگیر هستند؟ (اختیاری)',
  2: 'چه راه‌حل‌هایی به ذهن شما رسیده یا چه ایده‌ای در سر دارید؟ (اختیاری)',
  3: 'آیا با مشتری یا مخاطب صحبت کرده‌اید؟ چه شواهد یا تردیدهایی دارید؟ (اختیاری)',
  4: 'چه امکانات یا ویژگی‌هایی برای محصول/پروژه برایتان ضروری است؟ (اختیاری)',
  5: 'حدود بودجه، درآمد مورد انتظار یا محدودیت حقوقی/زمانی شما چیست؟ (اختیاری)',
  6: 'چه چیزی داخل محدوده فاز اول است و چه چیزی فعلاً خارج از محدوده؟ (اختیاری)',
  7: 'اعضای تیم یا پیمانکاران و زمان‌بندی تقریبی شما چگونه است؟ (اختیاری)',
  8: 'چه کسانی تصمیم‌گیرنده و تصویب‌کننده نهایی پروژه هستند؟ (اختیاری)',
  9: 'تا الان چه بخش‌هایی انجام شده و چه موانعی پیش آمده است؟ (اختیاری)',
  10: 'نتیجه نهایی و مهم‌ترین تجربه یا درس‌آموخته پروژه چه بوده است؟ (اختیاری)',
};

interface GuidedFlowViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  selectedStage: number;
  onSelectStage: (n: number) => void;
  autoRunToken: number;
  onClearAutoRun: () => void;
  onSaveDocument: (
    payload: {
      docKey: string;
      title: string;
      stageNumber: number;
      family: DocumentFamily;
      docLevel: ProjectDocumentRecord['docLevel'];
      version: string;
      status: ProjectDocumentRecord['status'];
      ownerName: string;
      authorName: string;
      reviewerName: string;
      approverName: string;
      content: string;
      revisionNote: string;
      aiGenerated: boolean;
      aiVerified: boolean;
    },
    exists: boolean,
  ) => Promise<void>;
  onAdvanceStage: (nextStageNumber: number, completedStageNumber: number) => Promise<void>;
  onOpenAdvanced: (section: WorkspaceSection, stageNumber?: number, docKey?: string) => void;
}

interface SourceLink {
  url: string;
  title: string;
}

export function GuidedFlowView({
  project,
  bundle,
  selectedStage,
  onSelectStage,
  autoRunToken,
  onClearAutoRun,
  onSaveDocument,
  onAdvanceStage,
  onOpenAdvanced,
}: GuidedFlowViewProps) {
  const stageDef = useMemo(
    () => I2E_STAGES.find((s) => s.number === selectedStage) ?? I2E_STAGES[0],
    [selectedStage],
  );
  const primaryDocKey = STAGE_PRIMARY_DOCS[stageDef.number] || stageDef.docKeys[0] || 'DOC-006';
  const primaryTpl = getDocTemplate(primaryDocKey);
  const existingDoc = useMemo(
    () => bundle.documents.find((d) => d.docKey === primaryDocKey),
    [bundle.documents, primaryDocKey],
  );

  const [userNotes, setUserNotes] = useState('');
  const [enableWebSearch, setEnableWebSearch] = useState(true);
  const [draft, setDraft] = useState('');
  const [sources, setSources] = useState<SourceLink[]>([]);
  const [webSearchUsed, setWebSearchUsed] = useState<boolean | null>(null);
  const [searchNotice, setSearchNotice] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const lastAutoTokenRef = useRef<number>(0);
  const pendingAutoRunStageRef = useRef<number | null>(null);

  // Sync draft when switching stage or project
  useEffect(() => {
    setDraft(existingDoc?.content || '');
    setSources([]);
    setWebSearchUsed(null);
    setSearchNotice('');
    setError('');
    setMessage('');
    setUserNotes('');
  }, [project.id, selectedStage, existingDoc?.content]);

  const completedStagesCount = useMemo(() => {
    let count = 0;
    for (const s of I2E_STAGES) {
      const pKey = STAGE_PRIMARY_DOCS[s.number];
      const d = bundle.documents.find((docItem) => docItem.docKey === pKey && docItem.status === 'Approved');
      if (d || (s.gateCode && project.approvedGates.includes(s.gateCode))) {
        count++;
      }
    }
    return count;
  }, [bundle.documents, project.approvedGates]);

  const previousContext = useMemo(() => {
    return bundle.documents
      .filter((d) => d.stageNumber < stageDef.number && d.content.trim())
      .sort((a, b) => a.stageNumber - b.stageNumber)
      .slice(-4)
      .map((d) => `مرحله ${d.stageNumber} (${d.title}):\n${d.content.slice(0, 700)}`)
      .join('\n\n---\n\n');
  }, [bundle.documents, stageDef.number]);

  const runDeepAnalysis = useCallback(
    async (notesOverride?: string) => {
      if (!primaryTpl) return;
      setAiLoading(true);
      setError('');
      setMessage('');
      setSearchNotice('');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 75000);
      try {
        const resp = await fetch('/api/ai/deep-stage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            stageNumber: stageDef.number,
            stageCode: stageDef.code,
            stageTitle: stageDef.titleFa,
            stageGoal: stageDef.goal,
            primaryDocKey: primaryTpl.docKey,
            primaryDocTitle: primaryTpl.titleFa,
            primaryDocSections: primaryTpl.sections,
            projectTitle: project.title,
            projectType: project.projectType,
            executionLevel: project.executionLevel,
            problemStatement: project.problemStatement || '',
            projectSummary: project.summary || '',
            userNotes: notesOverride !== undefined ? notesOverride : userNotes,
            previousContext,
            enableWebSearch,
          }),
        });
        const raw = await resp.text();
        let data: {
          text?: string;
          sources?: SourceLink[];
          webSearchUsed?: boolean;
          searchNotice?: string;
          error?: string;
        } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error(
            resp.ok
              ? 'پاسخ نامعتبر از سرور هوش مصنوعی دریافت شد.'
              : `خطای سرور (${resp.status}) در تحلیل هوشمند.`,
          );
        }
        if (!resp.ok) throw new Error(data.error || 'خطا در تحلیل هوشمند مرحله');
        if (!data.text) throw new Error('پاسخی از هوش مصنوعی دریافت نشد.');

        setDraft(data.text);
        setSources(Array.isArray(data.sources) ? data.sources : []);
        setWebSearchUsed(Boolean(data.webSearchUsed));
        setSearchNotice(data.searchNotice || '');
        setMessage(
          'تحلیل این مرحله آماده شد. می‌توانید متن را ویرایش کنید یا با دکمه تأیید پایین صفحه به مرحله بعد بروید.',
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setError('زمان پاسخ‌گویی هوش مصنوعی به پایان رسید. لطفاً دوباره امتحان کنید.');
        } else {
          setError(err instanceof Error ? err.message : 'خطا در ارتباط با دستیار هوشمند.');
        }
      } finally {
        window.clearTimeout(timeoutId);
        setAiLoading(false);
      }
    },
    [
      enableWebSearch,
      previousContext,
      primaryTpl,
      project.executionLevel,
      project.problemStatement,
      project.projectType,
      project.summary,
      project.title,
      stageDef.code,
      stageDef.goal,
      stageDef.number,
      stageDef.titleFa,
      userNotes,
    ],
  );

  // Trigger automatic deep analysis when arriving from quick-idea creation
  useEffect(() => {
    if (autoRunToken > 0 && lastAutoTokenRef.current !== autoRunToken) {
      lastAutoTokenRef.current = autoRunToken;
      onClearAutoRun();
      void runDeepAnalysis('');
    }
  }, [autoRunToken, onClearAutoRun, runDeepAnalysis]);

  // Trigger automatic deep analysis when advancing with autoRunNext=true
  useEffect(() => {
    if (pendingAutoRunStageRef.current === selectedStage) {
      pendingAutoRunStageRef.current = null;
      void runDeepAnalysis('');
    }
  }, [selectedStage, runDeepAnalysis]);

  const handleApproveAndNext = async (autoRunNext = false) => {
    if (!primaryTpl || !draft.trim()) {
      setError('ابتدا دکمه «تحلیل عمیق و نگارش هوشمند» را بزنید یا متن این مرحله را وارد کنید.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await onSaveDocument(
        {
          docKey: primaryTpl.docKey,
          title: primaryTpl.titleFa,
          stageNumber: primaryTpl.stageNumber,
          family: primaryTpl.family,
          docLevel: primaryTpl.docLevel,
          version: existingDoc?.version || 'V1.0',
          status: 'Approved',
          ownerName: project.projectManagerName || 'مالک پروژه',
          authorName: 'مسیر هوشمند I2E (AI + بازبینی کاربر)',
          reviewerName: 'کاربر پروژه',
          approverName: project.sponsorName || 'کاربر پروژه',
          content: draft.trim(),
          revisionNote: 'تأیید‌شده از مسیر گام‌به‌گام هوشمند',
          aiGenerated: true,
          aiVerified: true,
        },
        Boolean(existingDoc),
      );

      const nextStage = Math.min(10, stageDef.number + 1);
      await onAdvanceStage(nextStage, stageDef.number);

      if (stageDef.number < 10) {
        if (autoRunNext) {
          pendingAutoRunStageRef.current = nextStage;
        }
        onSelectStage(nextStage);
        setMessage(`مرحله ${stageDef.number} ذخیره و تأیید شد.`);
      } else {
        setMessage('تبریک! همه ۱۰ مرحله تکمیل و ذخیره شد.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره و عبور به مرحله بعد.');
    } finally {
      setSaving(false);
    }
  };

  const reqActs = getRequiredActivitiesForLevel(project.executionLevel);
  const stageSavedDocs = bundle.documents.filter((d) => d.stageNumber === stageDef.number).length;
  const stageDoneActs = bundle.activities.filter(
    (a) => a.stageNumber === stageDef.number && a.status === 'completed',
  ).length;
  const isStageApproved =
    existingDoc?.status === 'Approved' ||
    Boolean(stageDef.gateCode && project.approvedGates.includes(stageDef.gateCode));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Compact Header & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="ltr-code">{project.code}</span>
            <span>·</span>
            <span>{completedStagesCount} از ۱۰ مرحله تکمیل‌شده</span>
            <span>·</span>
            <span className="tabular-nums">{project.progressPercent}٪ پیشرفت کل</span>
          </div>
          <h1 className="mt-1 truncate text-xl font-bold text-slate-900 dark:text-slate-100">
            {project.title}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenAdvanced('overview')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          نمای نمودارها و سبد پروژه‌ها
        </button>
      </div>

      {/* Simple Horizontal 10-Step Strip */}
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[700px] grid-cols-10 gap-1.5">
          {I2E_STAGES.map((s) => {
            const pKey = STAGE_PRIMARY_DOCS[s.number];
            const done =
              bundle.documents.some((d) => d.docKey === pKey && d.status === 'Approved') ||
              Boolean(s.gateCode && project.approvedGates.includes(s.gateCode));
            const active = s.number === stageDef.number;
            return (
              <button
                key={s.code}
                type="button"
                onClick={() => onSelectStage(s.number)}
                className={`flex flex-col items-center rounded-lg border px-1.5 py-2.5 text-center transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center text-[11px] font-bold tabular-nums">
                  {done && !active ? <Check className="h-3.5 w-3.5" /> : s.number}
                </span>
                <span className="mt-1 w-full truncate text-[10px] font-medium">
                  {s.shortTitleFa}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Single Focused Stage Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>گام {stageDef.number} از ۱۰</span>
              <span>·</span>
              <span className="ltr-code">{stageDef.code}</span>
              {isStageApproved && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    تأیید‌شده
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
              {stageDef.titleFa}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {stageDef.goal}
            </p>
          </div>
          {primaryTpl && (
            <div className="text-left text-xs text-slate-500 dark:text-slate-400">
              <div>سند خروجی اصلی</div>
              <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                {primaryTpl.titleFa} (<span className="ltr-code">{primaryTpl.docKey}</span>)
              </div>
            </div>
          )}
        </div>

        {/* Step 1: Optional user notes */}
        <div className="mt-5">
          <label className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200">
            اطلاعات شما در این مرحله (اختیاری)
          </label>
          <textarea
            rows={3}
            value={userNotes}
            onChange={(e) => setUserNotes(e.target.value)}
            placeholder={
              SIMPLE_STAGE_PROMPTS[stageDef.number] ||
              'هر اطلاعاتی که دارید بنویسید؛ اگر ندارید خالی بگذارید تا هوش مصنوعی تکمیل کند.'
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-7 text-slate-900 focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={enableWebSearch}
                onChange={(e) => setEnableWebSearch(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span>هرجا اطلاعات ندارم در وب جستجو کن و با منبع بنویس</span>
            </label>

            <button
              type="button"
              disabled={aiLoading}
              onClick={() => void runDeepAnalysis()}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {aiLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {aiLoading
                ? 'در حال جستجو و تحلیل هوشمند...'
                : draft.trim()
                  ? 'بازنویسی دقیق‌تر با هوش مصنوعی'
                  : 'تحلیل عمیق و نگارش هوشمند این مرحله'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            {message}
          </div>
        )}

        {searchNotice && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
            {searchNotice}
          </div>
        )}

        {/* Grounded Web Sources */}
        {webSearchUsed && sources.length > 0 && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Globe className="h-3.5 w-3.5" />
              منابع وب یافت‌شده توسط هوش مصنوعی ({sources.length})
            </div>
            <ul className="mt-2 space-y-1.5 text-xs">
              {sources.map((src) => (
                <li key={src.url} className="truncate">
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline dark:text-blue-400"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{src.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Step 2: Editable Draft Output */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
              خروجی و سند این مرحله (قابل ویرایش مستقیم)
            </label>
            {existingDoc && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                وضعیت ذخیره‌شده: {existingDoc.status === 'Approved' ? 'تأیید‌شده' : existingDoc.status === 'Under Review' ? 'در حال بررسی' : 'پیش‌نویس'}
              </span>
            )}
          </div>
          <textarea
            rows={12}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="پس از کلیک روی دکمه «تحلیل عمیق و نگارش هوشمند این مرحله»، متن کامل این گام این‌جا نوشته می‌شود و می‌توانید هر بخش آن را ویرایش کنید..."
            className="w-full rounded-lg border border-slate-300 bg-white p-4 text-sm leading-8 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Step 3: Clear Next-Step Action Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="button"
            disabled={stageDef.number <= 1 || saving}
            onClick={() => onSelectStage(Math.max(1, stageDef.number - 1))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            گام قبلی
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {stageDef.number < 10 && (
              <button
                type="button"
                disabled={saving || aiLoading || !draft.trim()}
                onClick={() => void handleApproveAndNext(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                تأیید و تحلیل خودکار گام بعد
              </button>
            )}
            <button
              type="button"
              disabled={saving || !draft.trim()}
              onClick={() => void handleApproveAndNext(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              {stageDef.number < 10
                ? 'تأیید، ذخیره و رفتن به گام بعد'
                : 'تأیید و ذخیره نهایی'}
              {stageDef.number < 10 && <ArrowLeft className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Subtle Power-User Footer Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-500 dark:text-slate-400">
        <div>
          اسناد ثبت‌شده در این گام: <span className="tabular-nums font-medium">{stageSavedDocs}</span> از{' '}
          <span className="tabular-nums">{stageDef.docKeys.length}</span>
          {' · '}
          فعالیت‌های تکمیل‌شده: <span className="tabular-nums font-medium">{stageDoneActs}</span> از{' '}
          <span className="tabular-nums">{stageDef.activities.length}</span> (کل ضروری:{' '}
          <span className="tabular-nums">{reqActs}</span>)
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAdvanced('documents', stageDef.number, primaryDocKey)}
            className="underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-slate-200"
          >
            همه اسناد این مرحله
          </button>
          <button
            type="button"
            onClick={() => onOpenAdvanced('lifecycle', stageDef.number)}
            className="underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-slate-200"
          >
            چک‌لیست و فرضیات
          </button>
          {stageDef.gateCode && (
            <button
              type="button"
              onClick={() => onOpenAdvanced('gates', stageDef.number)}
              className="underline-offset-4 hover:text-slate-900 hover:underline dark:hover:text-slate-200"
            >
              دروازه {stageDef.gateCode}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
