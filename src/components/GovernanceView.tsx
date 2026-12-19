import { useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { DEFAULT_RACI_ROWS } from '../data/i2eMethodology';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type {
  ChangeRequestRecord,
  ProjectRecord,
  RiskItemRecord,
  StakeholderRecord,
  TraceabilityRecord,
} from '../types/i2e';

interface GovernanceViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  onSaveRisk: (item: Omit<RiskItemRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onSaveCR: (item: Omit<ChangeRequestRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onSaveStakeholder: (item: Omit<StakeholderRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onSaveTrace: (item: Omit<TraceabilityRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  onDeleteSub: (subcollection: string, id: string) => Promise<void>;
}

export function GovernanceView({
  project,
  bundle,
  onSaveRisk,
  onSaveCR,
  onSaveStakeholder,
  onSaveTrace,
  onDeleteSub,
}: GovernanceViewProps) {
  const [tab, setTab] = useState<'risks' | 'changes' | 'stakeholders' | 'trace'>('risks');

  // Risk state
  const [rDesc, setRDesc] = useState('');
  const [rCat, setRCat] = useState('فنی');
  const [rProb, setRProb] = useState(3);
  const [rImp, setRImp] = useState(3);
  const [rResp, setRResp] = useState('');

  // Change Request state
  const [crTitle, setCrTitle] = useState('');
  const [crJust, setCrJust] = useState('');
  const [crScope, setCrScope] = useState('');
  const [crBudget, setCrBudget] = useState('');

  // Stakeholder state
  const [shName, setShName] = useState('');
  const [shRole, setShRole] = useState('');
  const [shPower, setShPower] = useState(3);
  const [shInterest, setShInterest] = useState(3);
  const [shRaci, setShRaci] = useState<StakeholderRecord['raciDefault']>('C');

  // Traceability state
  const [tReqCode, setTReqCode] = useState('');
  const [tReqTitle, setTReqTitle] = useState('');
  const [tObj, setTObj] = useState('');
  const [tFr, setTFr] = useState('');
  const [tWbs, setTWbs] = useState('');
  const [tDel, setTDel] = useState('');
  const [tAc, setTAc] = useState('');
  const [tKpi, setTKpi] = useState('');

  const addRisk = async (e: FormEvent) => {
    e.preventDefault();
    if (!rDesc.trim()) return;
    const code = `RSK-${String(bundle.risks.length + 1).padStart(3, '0')}`;
    await onSaveRisk(
      {
        id: `RSK_${Date.now().toString(36)}`,
        riskCode: code,
        description: rDesc.trim(),
        category: rCat,
        probability: rProb,
        impact: rImp,
        score: rProb * rImp,
        owner: project.projectManagerName || '',
        response: rResp.trim(),
        status: 'open',
        residualRisk: Math.max(1, Math.round((rProb * rImp) / 2)),
        stageNumber: project.currentStageNumber,
      },
      true,
    );
    setRDesc('');
    setRResp('');
  };

  const addCR = async (e: FormEvent) => {
    e.preventDefault();
    if (!crTitle.trim() || !crJust.trim()) return;
    const code = `CR-${String(bundle.changeRequests.length + 1).padStart(3, '0')}`;
    await onSaveCR(
      {
        id: `CR_${Date.now().toString(36)}`,
        crCode: code,
        title: crTitle.trim(),
        justification: crJust.trim(),
        impactScope: crScope.trim(),
        impactBudget: crBudget.trim(),
        impactTime: '',
        impactQuality: '',
        impactRisk: '',
        status: 'submitted',
        requestedBy: project.projectManagerName || 'کاربر',
        approverName: project.sponsorName || '',
        decisionNote: '',
      },
      true,
    );
    setCrTitle('');
    setCrJust('');
    setCrScope('');
    setCrBudget('');
  };

  const addStakeholder = async (e: FormEvent) => {
    e.preventDefault();
    if (!shName.trim()) return;
    await onSaveStakeholder(
      {
        id: `SH_${Date.now().toString(36)}`,
        name: shName.trim(),
        role: shRole.trim(),
        organization: '',
        power: shPower,
        interest: shInterest,
        engagement: 'neutral',
        communicationChannel: '',
        raciDefault: shRaci,
      },
      true,
    );
    setShName('');
    setShRole('');
  };

  const addTrace = async (e: FormEvent) => {
    e.preventDefault();
    if (!tReqCode.trim() || !tReqTitle.trim()) return;
    await onSaveTrace(
      {
        id: `TRC_${Date.now().toString(36)}`,
        reqCode: tReqCode.trim(),
        reqTitle: tReqTitle.trim(),
        objCode: 'OBJ',
        objTitle: tObj.trim(),
        frCode: 'FR',
        frTitle: tFr.trim(),
        wbsCode: tWbs.trim(),
        delCode: 'DEL',
        delTitle: tDel.trim(),
        acCode: 'AC',
        acText: tAc.trim(),
        kpiCode: 'KPI',
        kpiName: tKpi.trim(),
        status: 'linked',
      },
      true,
    );
    setTReqCode('');
    setTReqTitle('');
    setTObj('');
    setTFr('');
    setTWbs('');
    setTDel('');
    setTAc('');
    setTKpi('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'risks', label: `مدیریت ریسک (${bundle.risks.length})` },
          { id: 'changes', label: `مدیریت تغییرات (${bundle.changeRequests.length})` },
          { id: 'stakeholders', label: `ذی‌نفعان و RACI (${bundle.stakeholders.length})` },
          { id: 'trace', label: `ردیابی دوطرفه الزامات (${bundle.traceability.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`rounded-lg px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 1. Risk Register + 5x5 Matrix */}
      {tab === 'risks' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <form
              onSubmit={addRisk}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <input
                type="text"
                value={rDesc}
                onChange={(e) => setRDesc(e.target.value)}
                placeholder="شرح ریسک جدید..."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
                required
              />
              <select
                value={rCat}
                onChange={(e) => setRCat(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {['فنی', 'مالی', 'حقوقی', 'کیفیت', 'بازار', 'عملیاتی', 'زمان'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                احتمال:
                <select
                  value={rProb}
                  onChange={(e) => setRProb(Number(e.target.value))}
                  className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                شدت اثر:
                <select
                  value={rImp}
                  onChange={(e) => setRImp(Number(e.target.value))}
                  className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <input
                type="text"
                value={rResp}
                onChange={(e) => setRResp(e.target.value)}
                placeholder="پاسخ پیشنهادی"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-4 w-4" />
                ثبت ریسک
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
              {bundle.risks.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">ریسکی ثبت نشده است.</p>
              ) : (
                bundle.risks.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
                    <div className="max-w-xl">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="ltr-code font-semibold text-slate-800 dark:text-slate-200">
                          {r.riskCode}
                        </span>
                        <span>·</span>
                        <span>{r.category}</span>
                        <span>·</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            r.score >= 15
                              ? 'text-rose-700 dark:text-rose-400'
                              : r.score >= 8
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          امتیاز {r.score} ({r.probability}×{r.impact})
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {r.description}
                      </p>
                      {r.response && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          پاسخ: {r.response}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={r.status}
                        onChange={(e) =>
                          void onSaveRisk({ ...r, status: e.target.value as RiskItemRecord['status'] }, false)
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                      >
                        <option value="open">باز</option>
                        <option value="mitigating">در حال کاهش</option>
                        <option value="accepted">پذیرفته‌شده</option>
                        <option value="closed">بسته‌شده</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void onDeleteSub('risks', r.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="حذف ریسک"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              ماتریس ریسک ۵×۵ (احتمال × اثر)
            </h3>
            <p className="mt-1 text-xs text-slate-500">فصل ۴.۲ · امتیاز ۱ تا ۲۵</p>
            <div className="mt-4 grid grid-cols-5 gap-1">
              {[5, 4, 3, 2, 1].map((p) =>
                [1, 2, 3, 4, 5].map((i) => {
                  const sc = p * i;
                  const count = bundle.risks.filter(
                    (r) => r.probability === p && r.impact === i && r.status !== 'closed',
                  ).length;
                  return (
                    <div
                      key={`${p}-${i}`}
                      title={`احتمال ${p} × اثر ${i} = ${sc}`}
                      className={`flex aspect-square flex-col items-center justify-center rounded text-xs tabular-nums ${
                        sc >= 15
                          ? 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200'
                          : sc >= 8
                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                            : 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                      }`}
                    >
                      <span className="font-semibold">{count > 0 ? count : ''}</span>
                      <span className="text-[10px] opacity-65">{sc}</span>
                    </div>
                  );
                }),
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              محور عمودی: احتمال (۵ تا ۱) · محور افقی: شدت اثر (۱ تا ۵)
            </p>
          </div>
        </div>
      )}

      {/* 2. Change Requests */}
      {tab === 'changes' && (
        <div className="space-y-6">
          <form
            onSubmit={addCR}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={crTitle}
              onChange={(e) => setCrTitle(e.target.value)}
              placeholder="عنوان درخواست تغییر *"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              required
            />
            <input
              type="text"
              value={crJust}
              onChange={(e) => setCrJust(e.target.value)}
              placeholder="ضرورت و توجیه تغییر *"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              required
            />
            <input
              type="text"
              value={crScope}
              onChange={(e) => setCrScope(e.target.value)}
              placeholder="اثر بر محدوده و زمان"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={crBudget}
                onChange={(e) => setCrBudget(e.target.value)}
                placeholder="اثر بر بودجه و ریسک"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                ثبت CR
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
            {bundle.changeRequests.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">درخواست تغییری ثبت نشده است.</p>
            ) : (
              bundle.changeRequests.map((cr) => (
                <div key={cr.id} className="flex flex-wrap items-start justify-between gap-4 p-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="ltr-code font-semibold text-slate-900 dark:text-slate-100">{cr.crCode}</span>
                      <span>·</span>
                      <span>{cr.requestedBy}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">{cr.title}</h4>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{cr.justification}</p>
                    {(cr.impactScope || cr.impactBudget) && (
                      <p className="mt-1 text-xs text-slate-500">
                        اثرات: {cr.impactScope || '—'} · بودجه: {cr.impactBudget || '—'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={cr.status}
                      onChange={(e) =>
                        void onSaveCR({ ...cr, status: e.target.value as ChangeRequestRecord['status'] }, false)
                      }
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="submitted">ثبت‌شده</option>
                      <option value="under_review">در حال بررسی</option>
                      <option value="approved">مصوب</option>
                      <option value="rejected">ردشده</option>
                      <option value="implemented">اجراشده</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void onDeleteSub('changeRequests', cr.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="حذف"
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

      {/* 3. Stakeholders & RACI */}
      {tab === 'stakeholders' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <form
              onSubmit={addStakeholder}
              className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <input
                type="text"
                value={shName}
                onChange={(e) => setShName(e.target.value)}
                placeholder="نام ذی‌نفع *"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                required
              />
              <input
                type="text"
                value={shRole}
                onChange={(e) => setShRole(e.target.value)}
                placeholder="نقش"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <label className="text-xs text-slate-600 dark:text-slate-400">
                قدرت (۱-۵):
                <select
                  value={shPower}
                  onChange={(e) => setShPower(Number(e.target.value))}
                  className="mr-2 rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                >
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-400">
                علاقه (۱-۵):
                <select
                  value={shInterest}
                  onChange={(e) => setShInterest(Number(e.target.value))}
                  className="mr-2 rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-950"
                >
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
              <select
                value={shRaci}
                onChange={(e) => setShRaci(e.target.value as StakeholderRecord['raciDefault'])}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="R">R — انجام‌دهنده</option>
                <option value="A">A — پاسخ‌گوی نهایی</option>
                <option value="C">C — مشورت‌شونده</option>
                <option value="I">I — مطلع‌شونده</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
              >
                افزودن ذی‌نفع
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
              {bundle.stakeholders.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {s.name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {s.role || 'ذی‌نفع'} · قدرت {s.power}/۵ · علاقه {s.interest}/۵ · RACI:{' '}
                      <span className="ltr-code font-semibold">{s.raciDefault}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteSub('stakeholders', s.id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="حذف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              ماتریس استاندارد RACI متدولوژی I2E (فصل ۵.۲)
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              برای هر فعالیت دقیقاً یک مسئول پاسخ‌گوی نهایی (A) تعریف می‌شود.
            </p>
            <table className="mt-4 w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2">فعالیت</th>
                  <th className="px-2 py-2 text-center">حامی</th>
                  <th className="px-2 py-2 text-center">مدیر پروژه</th>
                  <th className="px-2 py-2 text-center">متخصص</th>
                  <th className="px-2 py-2 text-center">مالی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {DEFAULT_RACI_ROWS.map((row) => (
                  <tr key={row.activity}>
                    <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {row.activity}
                    </td>
                    <td className="ltr-code px-2 py-2.5 text-center">{row.sponsor}</td>
                    <td className="ltr-code px-2 py-2.5 text-center font-semibold">{row.pm}</td>
                    <td className="ltr-code px-2 py-2.5 text-center">{row.specialist}</td>
                    <td className="ltr-code px-2 py-2.5 text-center">{row.finance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Bidirectional Traceability */}
      {tab === 'trace' && (
        <div className="space-y-6">
          <form
            onSubmit={addTrace}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <input
              type="text"
              value={tReqCode}
              onChange={(e) => setTReqCode(e.target.value)}
              placeholder="کد نیاز (REQ-002) *"
              className="ltr-code rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              required
            />
            <input
              type="text"
              value={tReqTitle}
              onChange={(e) => setTReqTitle(e.target.value)}
              placeholder="شرح نیاز اصلی *"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
              required
            />
            <input
              type="text"
              value={tObj}
              onChange={(e) => setTObj(e.target.value)}
              placeholder="هدف (OBJ)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={tFr}
              onChange={(e) => setTFr(e.target.value)}
              placeholder="الزام عملکردی (FR)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={tWbs}
              onChange={(e) => setTWbs(e.target.value)}
              placeholder="بسته کاری (WBS)"
              className="ltr-code rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={tDel}
              onChange={(e) => setTDel(e.target.value)}
              placeholder="خروجی قابل تحویل (DEL)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={tAc}
              onChange={(e) => setTAc(e.target.value)}
              placeholder="معیار پذیرش (AC)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={tKpi}
              onChange={(e) => setTKpi(e.target.value)}
              placeholder="شاخص عملکرد (KPI)"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              ثبت زنجیره ردیابی
            </button>
          </form>

          <div className="space-y-3">
            {bundle.traceability.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                زنجیره ردیابی ثبت نشده است.
              </div>
            ) : (
              bundle.traceability.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <ChainNode code={t.reqCode} label={t.reqTitle} />
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                      <ChainNode code={t.objCode || 'OBJ'} label={t.objTitle || '—'} />
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                      <ChainNode code={t.frCode || 'FR'} label={t.frTitle || '—'} />
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                      <ChainNode code={t.wbsCode || 'WBS'} label={t.delTitle || '—'} />
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                      <ChainNode code={t.acCode || 'AC'} label={t.acText || '—'} />
                      <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                      <ChainNode code={t.kpiCode || 'KPI'} label={t.kpiName || '—'} />
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteSub('traceability', t.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="حذف"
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
    </div>
  );
}

function ChainNode({ code, label }: { code: string; label: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
      <div className="ltr-code text-[11px] font-semibold text-slate-500">{code}</div>
      <div className="mt-0.5 max-w-[180px] truncate text-xs font-medium text-slate-900 dark:text-slate-100">
        {label}
      </div>
    </div>
  );
}
