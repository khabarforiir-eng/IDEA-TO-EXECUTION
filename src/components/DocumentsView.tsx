import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Loader2,
  Search,
  Sparkles,
  Check,
} from 'lucide-react';
import {
  DOCUMENT_FAMILIES,
  DOC_STATUS_LABELS,
  I2E_DOCUMENTS,
  getDocTemplate,
} from '../data/i2eMethodology';
import { formatDocCode } from '../lib/firebase';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type {
  DocumentFamily,
  DocumentStatus,
  ProjectDocumentRecord,
  ProjectRecord,
} from '../types/i2e';

interface DocumentsViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  initialDocKey?: string | null;
  onSaveDocument: (
    payload: {
      docKey: string;
      title: string;
      stageNumber: number;
      family: DocumentFamily;
      docLevel: ProjectDocumentRecord['docLevel'];
      version: string;
      status: DocumentStatus;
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
}

export function DocumentsView({
  project,
  bundle,
  initialDocKey,
  onSaveDocument,
}: DocumentsViewProps) {
  const [search, setSearch] = useState('');
  const [familyFilter, setFamilyFilter] = useState<'all' | DocumentFamily>('all');
  const [stageFilter, setStageFilter] = useState<number>(0);
  const [onlyLite, setOnlyLite] = useState(project.executionLevel === 'lite');
  const [selectedDocKey, setSelectedDocKey] = useState<string>(initialDocKey || 'DOC-001');

  useEffect(() => {
    if (initialDocKey) {
      setSelectedDocKey(initialDocKey);
    }
  }, [initialDocKey]);

  const tpl = getDocTemplate(selectedDocKey) ?? I2E_DOCUMENTS[0];
  const savedMap = useMemo(
    () => new Map(bundle.documents.map((d) => [d.docKey, d])),
    [bundle.documents],
  );

  const filteredDocs = useMemo(() => {
    return I2E_DOCUMENTS.filter((d) => {
      if (familyFilter !== 'all' && d.family !== familyFilter) return false;
      if (stageFilter > 0 && d.stageNumber !== stageFilter) return false;
      if (onlyLite && !d.requiredForLite) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          d.titleFa.toLowerCase().includes(q) ||
          d.titleEn.toLowerCase().includes(q) ||
          d.docKey.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [familyFilter, stageFilter, onlyLite, search]);

  const existing = savedMap.get(tpl.docKey);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Document Catalog */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                کتابخانه ۸۰ سند استاندارد I2E
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                نمایش {filteredDocs.length} سند از ۸۰ سند · ماژول M16
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در کد یا عنوان سند..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-9 pl-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={familyFilter}
                onChange={(e) => setFamilyFilter(e.target.value as 'all' | DocumentFamily)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="all">همه خانواده‌های اسناد</option>
                {(Object.keys(DOCUMENT_FAMILIES) as DocumentFamily[]).map((f) => (
                  <option key={f} value={f}>
                    {DOCUMENT_FAMILIES[f]}
                  </option>
                ))}
              </select>

              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value={0}>همه مراحل (۱ تا ۱۰)</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    مرحله I2E-{String(n).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={onlyLite}
                onChange={(e) => setOnlyLite(e.target.checked)}
                className="rounded border-slate-300"
              />
              فقط اسناد ضروری سطح I2E Lite
            </label>
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
          {filteredDocs.map((d) => {
            const rec = savedMap.get(d.docKey);
            const active = d.docKey === tpl.docKey;
            return (
              <button
                key={d.docKey}
                type="button"
                onClick={() => setSelectedDocKey(d.docKey)}
                className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-right transition-colors ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="ltr-code">{formatDocCode(d.stageNumber, d.docKey, rec?.version || 'V1.0')}</span>
                    <span>·</span>
                    <span>{d.docLevel}</span>
                  </div>
                  <div className="mt-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {d.titleFa}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">{d.titleEn}</div>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    rec?.status === 'Approved'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : rec?.status === 'Under Review'
                        ? 'text-amber-700 dark:text-amber-400'
                        : rec
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-400'
                  }`}
                >
                  {rec ? DOC_STATUS_LABELS[rec.status] : 'خالی'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Document Editor Panel */}
      <div className="lg:col-span-7">
        <DocumentEditorPanel
          key={`${tpl.docKey}-${existing?.version || 'new'}-${existing?.updatedAt ? 'saved' : 'empty'}`}
          project={project}
          template={tpl}
          existing={existing}
          onSave={onSaveDocument}
        />
      </div>
    </div>
  );
}

function DocumentEditorPanel({
  project,
  template,
  existing,
  onSave,
}: {
  project: ProjectRecord;
  template: (typeof I2E_DOCUMENTS)[number];
  existing?: ProjectDocumentRecord;
  onSave: DocumentsViewProps['onSaveDocument'];
}) {
  const defaultBoilerplate = template.sections.map((s) => `## ${s}\n[تکمیل بر اساس شواهد پروژه]`).join('\n\n');

  const [version, setVersion] = useState(existing?.version || 'V1.0');
  const [status, setStatus] = useState<DocumentStatus>(existing?.status || 'Draft');
  const [ownerName, setOwnerName] = useState(existing?.ownerName || project.projectManagerName || '');
  const [authorName, setAuthorName] = useState(existing?.authorName || '');
  const [reviewerName, setReviewerName] = useState(existing?.reviewerName || '');
  const [approverName, setApproverName] = useState(existing?.approverName || project.sponsorName || '');
  const [content, setContent] = useState(existing?.content || defaultBoilerplate);
  const [revisionNote, setRevisionNote] = useState(existing?.revisionNote || '');
  const [aiGenerated, setAiGenerated] = useState(existing?.aiGenerated || false);
  const [aiVerified, setAiVerified] = useState(existing?.aiVerified ?? true);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const computedCode = formatDocCode(template.stageNumber, template.docKey, version);

  const handleSave = async () => {
    if (status === 'Approved' && aiGenerated && !aiVerified) {
      setError('طبق فصل ۷ متدولوژی I2E، پیش از تصویب سند تولیدشده با AI باید بازبینی انسانی آن تأیید شود.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await onSave(
        {
          docKey: template.docKey,
          title: template.titleFa,
          stageNumber: template.stageNumber,
          family: template.family,
          docLevel: template.docLevel,
          version: version.trim() || 'V1.0',
          status,
          ownerName,
          authorName,
          reviewerName,
          approverName,
          content,
          revisionNote,
          aiGenerated,
          aiVerified,
        },
        Boolean(existing),
      );
      setMessage('سند و سابقه تغییر با موفقیت در پایگاه‌داده ثبت شد.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره‌سازی سند.');
    } finally {
      setSaving(false);
    }
  };

  const handleDraftWithAi = async () => {
    setAiLoading(true);
    setError('');
    setMessage('');
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 70000);
    try {
      const resp = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          mode: 'draft_document',
          aiLevel: 'AI-1',
          stageNumber: template.stageNumber,
          projectTitle: project.title,
          projectType: project.projectType,
          executionLevel: project.executionLevel,
          docTitle: `${template.titleFa} (${template.titleEn})`,
          docSections: template.sections,
          context: `بیان مسئله: ${project.problemStatement || 'ثبت نشده'}\nخلاصه: ${project.summary || 'ثبت نشده'}\nبودجه مبنا: ${project.budgetBaseline}`,
          userPrompt: `لطفاً پیش‌نویس استاندارد و مختصر سند «${template.titleFa}» را برای این پروژه تهیه کن. واقعیت، فرضیه و پیشنهاد را از هم تفکیک کن و برای داده‌های ناموجود علامت [نیازمند داده واقعی] بگذار.`,
        }),
      });
      const raw = await resp.text();
      let data: { text?: string; error?: string; model?: string } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          resp.ok
            ? 'پاسخ نامعتبر از سرور هوش مصنوعی دریافت شد.'
            : `خطای سرور (${resp.status}) در ارتباط با سرویس هوش مصنوعی.`,
        );
      }
      if (!resp.ok) throw new Error(data.error || 'خطا در دریافت پیش‌نویس هوشمند');
      if (!data.text) throw new Error('متن پیش‌نویس از سرویس هوش مصنوعی خالی بازگشت.');
      setContent(data.text);
      setAiGenerated(true);
      setAiVerified(false);
      setStatus('Draft');
      setMessage('پیش‌نویس هوشمند (AI-1) تولید شد. لطفاً پیش از تصویب آن را بازبینی و تیک تأیید انسانی را فعال کنید.');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('زمان پاسخ‌گویی دستیار هوشمند به پایان رسید. لطفاً دوباره تلاش کنید.');
      } else {
        setError(err instanceof Error ? err.message : 'خطا در ارتباط با دستیار هوشمند.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setAiLoading(false);
    }
  };

  const bumpVersion = () => {
    const match = version.match(/V(\d+)\.(\d+)/i);
    if (match) {
      setVersion(`V${match[1]}.${Number(match[2]) + 1}`);
    } else {
      setVersion('V1.1');
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <FileText className="h-3.5 w-3.5" />
            <span className="ltr-code font-medium text-slate-900 dark:text-slate-100">
              {computedCode}
            </span>
            <span>·</span>
            <span>{DOCUMENT_FAMILIES[template.family]}</span>
            <span>·</span>
            <span>سطح {template.docLevel}</span>
          </div>
          <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            {template.titleFa}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{template.purpose}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleDraftWithAi}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {aiLoading ? 'در حال نگارش...' : 'پیش‌نویس هوشمند (AI-1)'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            <Check className="h-3.5 w-3.5" />
            {saving ? 'در حال ذخیره...' : 'ذخیره سند'}
          </button>
        </div>
      </div>

      {message && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Standard Document Metadata (Ch 4.1) */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            وضعیت سند
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as DocumentStatus)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            {Object.keys(DOC_STATUS_LABELS).map((st) => (
              <option key={st} value={st}>
                {DOC_STATUS_LABELS[st]} ({st})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            نسخه سند
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="ltr-code w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={bumpVersion}
              className="rounded-lg border border-slate-300 px-2.5 text-xs hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:hover:bg-slate-800"
            >
              ارتقا
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            مالک سند
          </label>
          <input
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            تهیه‌کننده
          </label>
          <input
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            بازبین
          </label>
          <input
            type="text"
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            تأییدکننده نهایی
          </label>
          <input
            type="text"
            value={approverName}
            onChange={(e) => setApproverName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
          محتوای سند (مطابق الگوی استاندارد فصل ۸)
        </label>
        <textarea
          rows={14}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white p-3.5 text-sm leading-7 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            یادداشت بازنگری / سابقه تغییر
          </label>
          <input
            type="text"
            value={revisionNote}
            onChange={(e) => setRevisionNote(e.target.value)}
            placeholder="دلیل تغییر یا ارجاع به مصوبه..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <div className="flex items-end">
          {aiGenerated ? (
            <label className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <input
                type="checkbox"
                checked={aiVerified}
                onChange={(e) => setAiVerified(e.target.checked)}
                className="rounded border-amber-400"
              />
              محتوای تولیدشده توسط AI از نظر صحت و منبع بازبینی انسانی شد
            </label>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              منبع سند: تدوین انسانی
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">معیارهای کیفیت سند:</div>
        <ul className="mt-1.5 list-disc space-y-1 pr-5 text-xs text-slate-600 dark:text-slate-400">
          {template.qualityCriteria.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
