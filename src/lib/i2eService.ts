import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  I2E_DOCUMENTS,
  I2E_GATES,
  I2E_STAGES,
} from '../data/i2eMethodology';
import {
  auth,
  db,
  formatDocCode,
  handleFirestoreError,
  makeSafeId,
  OperationType,
} from './firebase';
import type {
  ActivityStateRecord,
  ActivityStatus,
  AiLevel,
  AuditLogRecord,
  ChangeRequestRecord,
  DocumentStatus,
  ExecutionLevel,
  GateCode,
  GateDecisionRecord,
  GateDecisionValue,
  HypothesisRecord,
  KpiRecord,
  LessonLearnedRecord,
  MethodologyVersionRecord,
  ProjectDocumentRecord,
  ProjectRecord,
  ProjectType,
  RiskItemRecord,
  StakeholderRecord,
  TraceabilityRecord,
  WbsItemRecord,
} from '../types/i2e';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('ابتدا وارد حساب کاربری خود شوید.');
  return uid;
}

export async function ensureUserProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}/private/profile`;
  try {
    const ref = doc(db, 'users', user.uid, 'private', 'profile');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || 'user@i2e.local').slice(0, 200),
        displayName: (user.displayName || 'کاربر سامانه I2E').slice(0, 120),
        organization: 'دفتر مدیریت پروژه',
        defaultRole: 'مدیر پروژه',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const uid = requireUid();
  const path = 'projects';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }));
    return rows.sort((a, b) => {
      const ta = (a.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
      const tb = (b.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listMethodologyVersions(): Promise<MethodologyVersionRecord[]> {
  const uid = requireUid();
  const path = 'methodologyVersions';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MethodologyVersionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMethodologyVersion(input: {
  versionCode: string;
  title: string;
  description: string;
  requireStrictGates: boolean;
  aiMaxLevel: 'AI-1' | 'AI-2' | 'AI-3';
  customNotes: string;
}): Promise<string> {
  const uid = requireUid();
  const id = makeSafeId('mth');
  const path = `methodologyVersions/${id}`;
  try {
    await setDoc(doc(db, 'methodologyVersions', id), {
      ownerId: uid,
      versionCode: input.versionCode.slice(0, 40),
      title: input.title.slice(0, 160),
      description: input.description.slice(0, 1000),
      baseVersion: 'I2E-MTH-001 v1.0',
      status: 'active',
      requireStrictGates: input.requireStrictGates,
      aiMaxLevel: input.aiMaxLevel,
      customNotes: input.customNotes.slice(0, 3000),
      stageOverrides: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMethodologyVersion(
  id: string,
  updates: Partial<Pick<MethodologyVersionRecord, 'title' | 'description' | 'status' | 'requireStrictGates' | 'aiMaxLevel' | 'customNotes'>>,
): Promise<void> {
  requireUid();
  const path = `methodologyVersions/${id}`;
  try {
    await updateDoc(doc(db, 'methodologyVersions', id), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAuditLog(
  projectId: string,
  entry: {
    action: string;
    entityType: string;
    entityId?: string;
    isAiAction?: boolean;
    aiLevel?: AiLevel;
    summary: string;
    humanApproved?: boolean;
  },
): Promise<void> {
  const uid = requireUid();
  const id = makeSafeId('log');
  const path = `projects/${projectId}/auditLogs/${id}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'auditLogs', id), {
      ownerId: uid,
      projectId,
      action: entry.action.slice(0, 80),
      entityType: entry.entityType.slice(0, 60),
      entityId: (entry.entityId || '').slice(0, 80),
      actorName: (auth.currentUser?.displayName || auth.currentUser?.email || 'کاربر').slice(0, 120),
      isAiAction: Boolean(entry.isAiAction),
      aiLevel: entry.aiLevel || 'NONE',
      summary: entry.summary.slice(0, 1000),
      humanApproved: entry.humanApproved ?? true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createProject(input: {
  title: string;
  summary: string;
  projectType: ProjectType;
  executionLevel: ExecutionLevel;
  methodologyVersionId: string;
  methodologyVersionLabel: string;
  problemStatement: string;
  sponsorName: string;
  projectManagerName: string;
  budgetBaseline: number;
}): Promise<string> {
  const uid = requireUid();
  const id = makeSafeId('prj');
  const codeNum = Math.floor(100 + Math.random() * 899);
  const path = `projects/${id}`;
  try {
    await setDoc(doc(db, 'projects', id), {
      ownerId: uid,
      code: `I2E-PRJ-${codeNum}`,
      title: input.title.trim().slice(0, 200),
      summary: input.summary.trim().slice(0, 2000),
      projectType: input.projectType,
      executionLevel: input.executionLevel,
      methodologyVersionId: input.methodologyVersionId.slice(0, 64),
      methodologyVersionLabel: input.methodologyVersionLabel.slice(0, 64),
      currentStageNumber: 1,
      status: 'active',
      problemStatement: input.problemStatement.trim().slice(0, 4000),
      sponsorName: input.sponsorName.trim().slice(0, 120),
      projectManagerName: (input.projectManagerName.trim() || auth.currentUser?.displayName || 'مدیر پروژه').slice(0, 120),
      budgetBaseline: Math.max(0, Number(input.budgetBaseline) || 0),
      actualCost: 0,
      plannedValue: 0,
      earnedValue: 0,
      progressPercent: 0,
      completedActivityCount: 0,
      approvedDocCount: 0,
      approvedGates: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Seed initial G0 gate pending + audit log
    const batch = writeBatch(db);
    for (const g of I2E_GATES) {
      batch.set(doc(db, 'projects', id, 'gates', g.code), {
        ownerId: uid,
        projectId: id,
        gateCode: g.code,
        decision: 'pending',
        decidedBy: '',
        rationale: '',
        criteriaChecked: [],
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    await createAuditLog(id, {
      action: 'ایجاد پروژه جدید',
      entityType: 'Project',
      entityId: id,
      summary: `پروژه «${input.title}» در سطح اجرای ${input.executionLevel.toUpperCase()} با نسخه متدولوژی ${input.methodologyVersionLabel} ثبت شد.`,
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createSampleProject(): Promise<string> {
  const uid = requireUid();
  const id = makeSafeId('prj');
  const title = 'سامانه هوشمند آموزش چندزبانه مهارت‌های دیجیتال';
  const summary =
    'پروژه نمونه کامل مطابق متدولوژی I2E-MTH-001 برای نمایش زنجیره واقعی از کشف مسئله تا پایش و کنترل ارزش کسب‌شده (EVM).';

  try {
    await setDoc(doc(db, 'projects', id), {
      ownerId: uid,
      code: 'I2E-PRJ-101',
      title,
      summary,
      projectType: 'tech',
      executionLevel: 'standard',
      methodologyVersionId: 'i2e-mth-001-v1',
      methodologyVersionLabel: 'I2E-MTH-001 v1.0',
      currentStageNumber: 5,
      status: 'active',
      problemStatement:
        'فراگیران غیرانگلیسی‌زبان در دسترسی به دوره‌های مهارتی به‌روز، به دلیل فقدان محتوای بومی‌سازی‌شده و مسیر یادگیری تعاملی، نرخ ریزش بالایی (بیش از ۶۰٪) دارند.',
      sponsorName: 'معاونت نوآوری و آموزش',
      projectManagerName: auth.currentUser?.displayName || 'مدیر پروژه',
      budgetBaseline: 1200000000,
      actualCost: 480000000,
      plannedValue: 520000000,
      earnedValue: 495000000,
      progressPercent: 42,
      completedActivityCount: 16,
      approvedDocCount: 4,
      approvedGates: ['G0', 'G1', 'G2', 'G3'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const batch = writeBatch(db);

    // Gates
    for (const g of I2E_GATES) {
      const approved = ['G0', 'G1', 'G2', 'G3'].includes(g.code);
      batch.set(doc(db, 'projects', id, 'gates', g.code), {
        ownerId: uid,
        projectId: id,
        gateCode: g.code,
        decision: approved ? 'go' : 'pending',
        decidedBy: approved ? (auth.currentUser?.displayName || 'کمیته راهبری') : '',
        rationale: approved ? 'شواهد و معیارهای عبور طبق سند I2E-MTH-001 بررسی و تأیید شد.' : '',
        criteriaChecked: approved ? g.criteria : [],
        updatedAt: serverTimestamp(),
      });
    }

    // 4 Approved sample docs
    const sampleDocs = [
      { key: 'DOC-006', status: 'Approved' as DocumentStatus, content: '## بیان نهایی مسئله\nفراگیران غیرانگلیسی‌زبان برای یادگیری مهارت‌های دیجیتال نوین با شکاف زبانی و فقدان بومی‌سازی فرهنگی روبه‌رو هستند. این شکاف در ارزیابی اولیه موجب کاهش نرخ تکمیل دوره شده است.' },
      { key: 'DOC-009', status: 'Approved' as DocumentStatus, content: '## بوم ایده (Idea Canvas)\n- مسئله: ریزش بالای فراگیران به دلیل زبان و کمبود تمرین تعاملی\n- مخاطب هدف: دانشجویان و کارجویان ۱۸ تا ۳۵ سال\n- ارزش پیشنهادی: آموزش چندزبانه بومی‌سازی‌شده همراه با پروژه عملی' },
      { key: 'DOC-017', status: 'Approved' as DocumentStatus, content: '## گزارش اعتبارسنجی ایده\nبر اساس آزمون اولیه روی مخاطبان هدف، تقاضا برای آموزش عملی بومی‌سازی‌شده تأیید شد. ریسک اصلی در کیفیت ترجمه تخصصی و نگهداری محتوا شناسایی شده است.' },
      { key: 'DOC-018', status: 'Approved' as DocumentStatus, content: '## مشخصات نیازمندی‌ها\nFR-001: سامانه باید محتوای منتخب را به زبان فارسی و انگلیسی آماده‌سازی کند.\nمعیار پذیرش: بازبینی انسانی کیفیت ترجمه و انطباق فرهنگی پیش از انتشار.' },
      { key: 'DOC-032', status: 'Draft' as DocumentStatus, content: '## سند توجیه کسب‌وکار (پیش‌نویس)\nدر حال تکمیل برآورد CAPEX/OPEX و تحلیل حساسیت برای ارائه در دروازه G5.' },
    ];
    for (const sd of sampleDocs) {
      const tpl = I2E_DOCUMENTS.find((d) => d.docKey === sd.key)!;
      batch.set(doc(db, 'projects', id, 'documents', sd.key), {
        ownerId: uid,
        projectId: id,
        docKey: tpl.docKey,
        documentCode: formatDocCode(tpl.stageNumber, tpl.docKey, 'V1.0'),
        title: tpl.titleFa,
        stageNumber: tpl.stageNumber,
        family: tpl.family,
        docLevel: tpl.docLevel,
        version: 'V1.0',
        status: sd.status,
        ownerName: auth.currentUser?.displayName || 'مدیر پروژه',
        authorName: 'تحلیلگر پروژه',
        reviewerName: 'متخصص حوزه',
        approverName: sd.status === 'Approved' ? 'حامی پروژه' : '',
        content: sd.content,
        revisionNote: 'نسخه اولیه پروژه نمونه',
        aiGenerated: false,
        aiVerified: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Risks
    const sampleRisks = [
      { code: 'RSK-001', desc: 'افت کیفیت ترجمه و انطباق فرهنگی محتوای تخصصی', cat: 'کیفیت', p: 4, i: 4, res: 6, owner: 'مدیر فنی', resp: 'استقرار چرخه بازبینی تخصصی انسانی پیش از انتشار', st: 'mitigating', stage: 4 },
      { code: 'RSK-002', desc: 'افزایش هزینه زیرساخت ابری بیش از بودجه مبنا', cat: 'مالی', p: 3, i: 4, res: 6, owner: 'مدیر مالی', resp: 'تعیین سقف مصرف ماهانه و پایش هفتگی CPI', st: 'open', stage: 5 },
      { code: 'RSK-003', desc: 'تأخیر در اخذ مجوزهای مالکیت فکری و نشر', cat: 'حقوقی', p: 3, i: 5, res: 8, owner: 'مشاور حقوقی', resp: 'شروع زودهنگام استعلام حقوقی و عقد قراردادهای استاندارد', st: 'open', stage: 5 },
    ];
    for (const r of sampleRisks) {
      batch.set(doc(db, 'projects', id, 'risks', r.code), {
        ownerId: uid,
        projectId: id,
        riskCode: r.code,
        description: r.desc,
        category: r.cat,
        probability: r.p,
        impact: r.i,
        score: r.p * r.i,
        owner: r.owner,
        response: r.resp,
        status: r.st,
        residualRisk: r.res,
        stageNumber: r.stage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // WBS
    const sampleWbs = [
      { code: 'WBS-1.1', title: 'پژوهش مسئله و اعتبارسنجی تقاضا', owner: 'تیم پژوهش', days: 25, pred: '-', base: 180000000, act: 175000000, prog: 100, cp: true, st: 'done', del: 'گزارش اعتبارسنجی DOC-017', ac: 'تأیید دروازه G3' },
      { code: 'WBS-1.2', title: 'طراحی معماری و سامانه چندزبانه', owner: 'مدیر فنی', days: 30, pred: 'WBS-1.1', base: 260000000, act: 230000000, prog: 85, cp: true, st: 'in_progress', del: 'معماری فنی DOC-021', ac: 'تأیید بازبینی فنی G4' },
      { code: 'WBS-2.1', title: 'امکان‌سنجی مالی و حقوقی', owner: 'تحلیلگر مالی', days: 20, pred: 'WBS-1.1', base: 140000000, act: 75000000, prog: 55, cp: true, st: 'in_progress', del: 'Business Case DOC-032', ac: 'تأیید G5 توسط کمیته' },
      { code: 'WBS-2.2', title: 'تولید و پایلوت محتوای دوره اول', owner: 'تیم محتوا', days: 45, pred: 'WBS-1.2', base: 420000000, act: 0, prog: 0, cp: false, st: 'planned', del: 'بسته آموزشی پایلوت', ac: 'رضایت بالای ۸۰٪ در پایلوت' },
      { code: 'WBS-3.1', title: 'راه‌اندازی، تحویل و ارزیابی KPI', owner: 'مدیر پروژه', days: 20, pred: 'WBS-2.2', base: 200000000, act: 0, prog: 0, cp: true, st: 'planned', del: 'گواهی پذیرش DOC-073', ac: 'انطباق کامل با معیارهای پذیرش' },
    ];
    for (const w of sampleWbs) {
      batch.set(doc(db, 'projects', id, 'wbsItems', w.code), {
        ownerId: uid,
        projectId: id,
        wbsCode: w.code,
        title: w.title,
        description: `بسته کاری خروجی‌محور مرتبط با ${w.del}`,
        owner: w.owner,
        durationDays: w.days,
        predecessors: w.pred,
        costBaseline: w.base,
        actualCost: w.act,
        progressPercent: w.prog,
        deliverable: w.del,
        acceptanceCriteria: w.ac,
        isCriticalPath: w.cp,
        status: w.st,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Traceability chain
    batch.set(doc(db, 'projects', id, 'traceability', 'TRC-001'), {
      ownerId: uid,
      projectId: id,
      reqCode: 'REQ-001',
      reqTitle: 'پشتیبانی از آموزش چندزبانه بومی‌سازی‌شده',
      objCode: 'OBJ-001',
      objTitle: 'کاهش ریزش فراگیران غیرانگلیسی‌زبان',
      frCode: 'FR-001',
      frTitle: 'تولید و بازبینی محتوای دوزبانه فارسی و انگلیسی',
      wbsCode: 'WBS-1.2',
      delCode: 'DEL-001',
      delTitle: 'موتور مدیریت محتوای چندزبانه',
      acCode: 'AC-001',
      acText: 'کیفیت ترجمه و انطباق فرهنگی توسط بازبین انسانی تأیید شود',
      kpiCode: 'KPI-001',
      kpiName: 'نرخ تکمیل دوره در میان فراگیران پایلوت',
      status: 'in_progress',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // KPIs (all 10 fields from Ch 6.3)
    const sampleKpis = [
      { code: 'KPI-001', name: 'نرخ تکمیل دوره در پایلوت', def: 'درصد فراگیرانی که حداقل ۸۰٪ درس‌ها را به پایان می‌رسانند.', formula: '(تعداد تکمیل‌کنندگان / کل ثبت‌نام) × 100', unit: 'درصد', base: 38, target: 70, cur: 54, period: 'ماهانه', src: 'سامانه LMS', owner: 'مدیر آموزش', level: 'project' },
      { code: 'KPI-002', name: 'نرخ انطباق مستندات I2E', def: 'درصد اسناد ضروری دارای وضعیت Approved پیش از هر دروازه.', formula: '(اسناد مصوب / کل اسناد ضروری) × 100', unit: 'درصد', base: 0, target: 100, cur: 68, period: 'دروازه‌ای', src: 'مرکز اسناد I2E', owner: 'مدیر فرایند', level: 'process' },
      { code: 'KPI-003', name: 'شاخص عملکرد هزینه (CPI)', def: 'نسبت ارزش کسب‌شده به هزینه واقعی پروژه.', formula: 'EV / AC', unit: 'ضریب', base: 1, target: 1, cur: 1.03, period: 'ماهانه', src: 'گزارش مالی DOC-064', owner: 'مدیر مالی', level: 'project' },
    ];
    for (const k of sampleKpis) {
      batch.set(doc(db, 'projects', id, 'kpis', k.code), {
        ownerId: uid,
        projectId: id,
        kpiCode: k.code,
        name: k.name,
        definition: k.def,
        formula: k.formula,
        unit: k.unit,
        baseline: k.base,
        target: k.target,
        currentValue: k.cur,
        period: k.period,
        dataSource: k.src,
        owner: k.owner,
        level: k.level,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Hypotheses
    batch.set(doc(db, 'projects', id, 'hypotheses', 'HYP-001'), {
      ownerId: uid,
      projectId: id,
      hypCode: 'HYP-001',
      statement: 'فراگیران با دسترسی به مثال‌های بومی و تمرین عملی دوزبانه، تمایل بیشتری به تکمیل دوره دارند.',
      importance: 'بسیار بالا (ریسک اصلی تقاضا)',
      testMethod: 'مصاحبه ساختاریافته + آزمون نمونه اولیه با گروه هدف',
      requiredData: 'نرخ درک مطلب و قصد ادامه یادگیری',
      successCriterion: 'حداقل ۷۰٪ شرکت‌کنندگان نمونه اولیه را مؤثر ارزیابی کنند.',
      actualResult: 'در آزمون اولیه نتایج مثبتی از بهبود درک محتوا ثبت شد.',
      status: 'validated',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Stakeholders
    const sampleStakeholders = [
      { id: 'SH-001', name: 'معاونت نوآوری و آموزش', role: 'حامی پروژه', org: 'سازمان کارفرما', power: 5, interest: 5, eng: 'supportive', ch: 'گزارش ماهانه و جلسه کمیته', raci: 'A' },
      { id: 'SH-002', name: 'مدیر فنی سامانه', role: 'مدیر فنی', org: 'تیم محصول', power: 4, interest: 5, eng: 'leading', ch: 'جلسه هفتگی فنی', raci: 'R' },
      { id: 'SH-003', name: 'کارشناس ارشد مالی', role: 'مدیر مالی', org: 'واحد مالی', power: 4, interest: 3, eng: 'neutral', ch: 'گزارش DOC-064', raci: 'C' },
      { id: 'SH-004', name: 'نماینده فراگیران', role: 'مخاطب هدف', org: 'جامعه هدف', power: 2, interest: 5, eng: 'supportive', ch: 'پرسش‌نامه و آزمون کاربری', raci: 'I' },
    ];
    for (const s of sampleStakeholders) {
      batch.set(doc(db, 'projects', id, 'stakeholders', s.id), {
        ownerId: uid,
        projectId: id,
        name: s.name,
        role: s.role,
        organization: s.org,
        power: s.power,
        interest: s.interest,
        engagement: s.eng,
        communicationChannel: s.ch,
        raciDefault: s.raci,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Complete first 16 activities (Stages 1 & 2)
    for (const st of I2E_STAGES.slice(0, 2)) {
      for (const act of st.activities) {
        const actId = `${st.code}-${act.code}`;
        batch.set(doc(db, 'projects', id, 'activities', actId), {
          ownerId: uid,
          projectId: id,
          stageNumber: st.number,
          code: act.code,
          status: 'completed',
          assignee: 'تیم پروژه',
          notes: 'تکمیل‌شده در پروژه نمونه I2E',
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    await createAuditLog(id, {
      action: 'ایجاد پروژه نمونه کامل',
      entityType: 'Project',
      entityId: id,
      summary: 'پروژه نمونه با اسناد مصوب، دروازه‌های G0–G3، ریسک‌ها، WBS، KPIها و زنجیره ردیابی ایجاد شد.',
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${id}`);
  }
}

export async function updateProject(
  projectId: string,
  updates: Partial<Pick<
    ProjectRecord,
    | 'title' | 'summary' | 'projectType' | 'executionLevel' | 'problemStatement'
    | 'sponsorName' | 'projectManagerName' | 'currentStageNumber' | 'status'
    | 'approvedGates' | 'budgetBaseline' | 'actualCost' | 'plannedValue'
    | 'earnedValue' | 'progressPercent' | 'completedActivityCount' | 'approvedDocCount'
  >>,
): Promise<void> {
  requireUid();
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  requireUid();
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface ProjectWorkspaceBundle {
  documents: ProjectDocumentRecord[];
  activities: ActivityStateRecord[];
  gates: GateDecisionRecord[];
  risks: RiskItemRecord[];
  wbsItems: WbsItemRecord[];
  changeRequests: ChangeRequestRecord[];
  stakeholders: StakeholderRecord[];
  traceability: TraceabilityRecord[];
  kpis: KpiRecord[];
  hypotheses: HypothesisRecord[];
  lessons: LessonLearnedRecord[];
  auditLogs: AuditLogRecord[];
}

export async function loadProjectWorkspace(projectId: string): Promise<ProjectWorkspaceBundle> {
  requireUid();
  const fetchSub = async <T extends { id: string }>(name: string, max = 120): Promise<T[]> => {
    const path = `projects/${projectId}/${name}`;
    try {
      const q = query(collection(db, 'projects', projectId, name), limit(max));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [
    documents,
    activities,
    gates,
    risks,
    wbsItems,
    changeRequests,
    stakeholders,
    traceability,
    kpis,
    hypotheses,
    lessons,
    auditLogs,
  ] = await Promise.all([
    fetchSub<ProjectDocumentRecord>('documents', 100),
    fetchSub<ActivityStateRecord>('activities', 150),
    fetchSub<GateDecisionRecord>('gates', 15),
    fetchSub<RiskItemRecord>('risks', 100),
    fetchSub<WbsItemRecord>('wbsItems', 100),
    fetchSub<ChangeRequestRecord>('changeRequests', 100),
    fetchSub<StakeholderRecord>('stakeholders', 100),
    fetchSub<TraceabilityRecord>('traceability', 100),
    fetchSub<KpiRecord>('kpis', 60),
    fetchSub<HypothesisRecord>('hypotheses', 60),
    fetchSub<LessonLearnedRecord>('lessons', 60),
    fetchSub<AuditLogRecord>('auditLogs', 80),
  ]);

  return {
    documents,
    activities,
    gates,
    risks,
    wbsItems,
    changeRequests,
    stakeholders,
    traceability,
    kpis,
    hypotheses,
    lessons,
    auditLogs,
  };
}

export async function saveDocument(
  projectId: string,
  payload: {
    docKey: string;
    title: string;
    stageNumber: number;
    family: ProjectDocumentRecord['family'];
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
  approvedDocCountNext: number,
): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}/documents/${payload.docKey}`;
  const documentCode = formatDocCode(payload.stageNumber, payload.docKey, payload.version);
  try {
    if (!exists) {
      await setDoc(doc(db, 'projects', projectId, 'documents', payload.docKey), {
        ownerId: uid,
        projectId,
        docKey: payload.docKey,
        documentCode,
        title: payload.title.slice(0, 200),
        stageNumber: payload.stageNumber,
        family: payload.family,
        docLevel: payload.docLevel,
        version: payload.version.slice(0, 16),
        status: payload.status,
        ownerName: payload.ownerName.slice(0, 120),
        authorName: payload.authorName.slice(0, 120),
        reviewerName: payload.reviewerName.slice(0, 120),
        approverName: payload.approverName.slice(0, 120),
        content: payload.content.slice(0, 15000),
        revisionNote: payload.revisionNote.slice(0, 1000),
        aiGenerated: payload.aiGenerated,
        aiVerified: payload.aiVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', projectId, 'documents', payload.docKey), {
        documentCode,
        title: payload.title.slice(0, 200),
        version: payload.version.slice(0, 16),
        status: payload.status,
        ownerName: payload.ownerName.slice(0, 120),
        authorName: payload.authorName.slice(0, 120),
        reviewerName: payload.reviewerName.slice(0, 120),
        approverName: payload.approverName.slice(0, 120),
        content: payload.content.slice(0, 15000),
        revisionNote: payload.revisionNote.slice(0, 1000),
        aiGenerated: payload.aiGenerated,
        aiVerified: payload.aiVerified,
        updatedAt: serverTimestamp(),
      });
    }

    await updateDoc(doc(db, 'projects', projectId), {
      approvedDocCount: approvedDocCountNext,
      updatedAt: serverTimestamp(),
    });

    await createAuditLog(projectId, {
      action: payload.status === 'Approved' ? 'تصویب سند' : 'ذخیره/ویرایش سند',
      entityType: 'Document',
      entityId: documentCode,
      isAiAction: payload.aiGenerated,
      aiLevel: payload.aiGenerated ? 'AI-1' : 'NONE',
      humanApproved: payload.status === 'Approved' || payload.aiVerified,
      summary: `سند ${documentCode} (${payload.title}) با وضعیت «${payload.status}» ذخیره شد.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveActivityStatus(
  projectId: string,
  stageNumber: number,
  stageCode: string,
  code: string,
  status: ActivityStatus,
  assignee: string,
  notes: string,
  exists: boolean,
  completedCountNext: number,
  progressNext: number,
): Promise<void> {
  const uid = requireUid();
  const actId = `${stageCode}-${code}`;
  const path = `projects/${projectId}/activities/${actId}`;
  try {
    if (!exists) {
      await setDoc(doc(db, 'projects', projectId, 'activities', actId), {
        ownerId: uid,
        projectId,
        stageNumber,
        code,
        status,
        assignee: assignee.slice(0, 120),
        notes: notes.slice(0, 2000),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', projectId, 'activities', actId), {
        status,
        assignee: assignee.slice(0, 120),
        notes: notes.slice(0, 2000),
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'projects', projectId), {
      completedActivityCount: completedCountNext,
      progressPercent: Math.min(100, Math.max(0, Math.round(progressNext))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveGateDecision(
  projectId: string,
  gateCode: GateCode,
  decision: GateDecisionValue,
  decidedBy: string,
  rationale: string,
  criteriaChecked: string[],
  exists: boolean,
  nextApprovedGates: GateCode[],
  nextStageNumber: number,
  nextStatus: ProjectRecord['status'],
): Promise<void> {
  const uid = requireUid();
  const path = `projects/${projectId}/gates/${gateCode}`;
  try {
    if (!exists) {
      await setDoc(doc(db, 'projects', projectId, 'gates', gateCode), {
        ownerId: uid,
        projectId,
        gateCode,
        decision,
        decidedBy: decidedBy.slice(0, 120),
        rationale: rationale.slice(0, 3000),
        criteriaChecked: criteriaChecked.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'projects', projectId, 'gates', gateCode), {
        decision,
        decidedBy: decidedBy.slice(0, 120),
        rationale: rationale.slice(0, 3000),
        criteriaChecked: criteriaChecked.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
    }

    await updateDoc(doc(db, 'projects', projectId), {
      approvedGates: nextApprovedGates.slice(0, 10),
      currentStageNumber: nextStageNumber,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    await createAuditLog(projectId, {
      action: `تصمیم دروازه ${gateCode}`,
      entityType: 'Gate',
      entityId: gateCode,
      summary: `دروازه ${gateCode} با تصمیم «${decision}» توسط ${decidedBy || 'مسئول'} ثبت شد. ${rationale.slice(0, 140)}`,
      humanApproved: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Generic helper for subcollection record create/update/delete
export async function saveRisk(
  projectId: string,
  item: Omit<RiskItemRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'risks', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, {
        ...rest,
        ownerId: uid,
        projectId,
        score: Math.min(25, Math.max(1, rest.probability * rest.impact)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        description: rest.description,
        category: rest.category,
        probability: rest.probability,
        impact: rest.impact,
        score: Math.min(25, Math.max(1, rest.probability * rest.impact)),
        owner: rest.owner || '',
        response: rest.response || '',
        status: rest.status,
        residualRisk: rest.residualRisk,
        stageNumber: rest.stageNumber,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function deleteSubItem(projectId: string, subcollection: string, id: string): Promise<void> {
  requireUid();
  const ref = doc(db, 'projects', projectId, subcollection, id);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, ref.path);
  }
}

export async function saveWbsItem(
  projectId: string,
  item: Omit<WbsItemRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'wbsItems', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, {
        ...rest,
        ownerId: uid,
        projectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        wbsCode: rest.wbsCode,
        title: rest.title,
        description: rest.description || '',
        owner: rest.owner || '',
        durationDays: rest.durationDays,
        predecessors: rest.predecessors || '',
        costBaseline: rest.costBaseline,
        actualCost: rest.actualCost,
        progressPercent: rest.progressPercent,
        deliverable: rest.deliverable || '',
        acceptanceCriteria: rest.acceptanceCriteria || '',
        isCriticalPath: rest.isCriticalPath,
        status: rest.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function saveChangeRequest(
  projectId: string,
  item: Omit<ChangeRequestRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'changeRequests', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, {
        ...rest,
        ownerId: uid,
        projectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await createAuditLog(projectId, {
        action: 'ثبت درخواست تغییر',
        entityType: 'ChangeRequest',
        entityId: rest.crCode,
        summary: `درخواست تغییر «${rest.title}» ثبت شد.`,
      });
    } else {
      await updateDoc(ref, {
        title: rest.title,
        justification: rest.justification,
        impactScope: rest.impactScope || '',
        impactTime: rest.impactTime || '',
        impactBudget: rest.impactBudget || '',
        impactQuality: rest.impactQuality || '',
        impactRisk: rest.impactRisk || '',
        status: rest.status,
        approverName: rest.approverName || '',
        decisionNote: rest.decisionNote || '',
        updatedAt: serverTimestamp(),
      });
      await createAuditLog(projectId, {
        action: 'تغییر وضعیت درخواست تغییر',
        entityType: 'ChangeRequest',
        entityId: rest.crCode,
        summary: `وضعیت ${rest.crCode} به «${rest.status}» تغییر یافت.`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function saveStakeholder(
  projectId: string,
  item: Omit<StakeholderRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'stakeholders', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, { ...rest, ownerId: uid, projectId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        name: rest.name,
        role: rest.role || '',
        organization: rest.organization || '',
        power: rest.power,
        interest: rest.interest,
        engagement: rest.engagement,
        communicationChannel: rest.communicationChannel || '',
        raciDefault: rest.raciDefault,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function saveTraceability(
  projectId: string,
  item: Omit<TraceabilityRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'traceability', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, { ...rest, ownerId: uid, projectId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        reqCode: rest.reqCode,
        reqTitle: rest.reqTitle,
        objCode: rest.objCode || '',
        objTitle: rest.objTitle || '',
        frCode: rest.frCode || '',
        frTitle: rest.frTitle || '',
        wbsCode: rest.wbsCode || '',
        delCode: rest.delCode || '',
        delTitle: rest.delTitle || '',
        acCode: rest.acCode || '',
        acText: rest.acText || '',
        kpiCode: rest.kpiCode || '',
        kpiName: rest.kpiName || '',
        status: rest.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function saveKpi(
  projectId: string,
  item: Omit<KpiRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'kpis', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, { ...rest, ownerId: uid, projectId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        name: rest.name,
        definition: rest.definition || '',
        formula: rest.formula || '',
        unit: rest.unit,
        baseline: rest.baseline,
        target: rest.target,
        currentValue: rest.currentValue,
        period: rest.period || '',
        dataSource: rest.dataSource || '',
        owner: rest.owner || '',
        level: rest.level,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function saveHypothesis(
  projectId: string,
  item: Omit<HypothesisRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'hypotheses', item.id);
  const { id: _id, ...rest } = item;
  try {
    if (isNew) {
      await setDoc(ref, { ...rest, ownerId: uid, projectId, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        statement: rest.statement,
        importance: rest.importance || '',
        testMethod: rest.testMethod || '',
        requiredData: rest.requiredData || '',
        successCriterion: rest.successCriterion || '',
        actualResult: rest.actualResult || '',
        status: rest.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref.path);
  }
}

export async function createLesson(
  projectId: string,
  item: Omit<LessonLearnedRecord, 'ownerId' | 'projectId' | 'createdAt'>,
): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', projectId, 'lessons', item.id);
  const { id: _id, ...rest } = item;
  try {
    await setDoc(ref, { ...rest, ownerId: uid, projectId, createdAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ref.path);
  }
}
