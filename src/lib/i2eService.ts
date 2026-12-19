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
  getRequiredActivitiesForLevel,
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
  const actor = (auth.currentUser?.displayName || 'مدیر پروژه').slice(0, 120);
  const title = 'سامانه هوشمند آموزش چندزبانه مهارت‌های دیجیتال';
  const summary =
    'پروژه نمونه کامل مطابق سند مادر I2E-MTH-001 (نسخه ۱.۰) برای آشنایی عملی با تمام فرایندها: ۱۰ مرحله، دروازه‌های G0 تا G5 مصوب، ۲۲ سند تکمیل‌شده، ریسک‌های ۵×۵، WBS و مسیر بحرانی، درخواست‌های تغییر، ذی‌نفعان و RACI، ردیابی دوطرفه، فرضیات، KPIها، درس‌آموخته‌ها، EVM و لاگ ممیزی هوش مصنوعی.';

  const approvedGateCodes: GateCode[] = ['G0', 'G1', 'G2', 'G3', 'G4', 'G5'];

  const sampleDocs: Array<{
    key: string;
    status: DocumentStatus;
    version?: string;
    aiGenerated?: boolean;
    aiVerified?: boolean;
    revisionNote?: string;
    content: string;
  }> = [
    {
      key: 'DOC-001',
      status: 'Approved',
      content:
        '## عنوان و زمینه\nپژوهش کشف مسئله درباره نرخ ریزش فراگیران فارسی‌زبان و غیرانگلیسی‌زبان در دوره‌های آنلاین مهارت‌های دیجیتال (تحلیل داده، توسعه وب، هوش مصنوعی کاربردی).\n\n## محدوده پژوهش\nبررسی تجربه یادگیری دانشجویان و کارجویان ۱۸ تا ۳۵ سال در ۶ ماه گذشته و مقایسه پلتفرم‌های داخلی و بین‌المللی.\n\n## سؤالات کلیدی\n۱. چه موانعی بیشترین سهم را در رها کردن دوره‌ها دارند؟\n۲. آیا ترجمه صِرف کافی است یا بومی‌سازی مثال‌ها و تمرین‌های عملی ضروری است؟\n۳. چه قالب آموزشی بیشترین نرخ تکمیل را ایجاد می‌کند؟\n\n## برنامه جمع‌آوری شواهد\nمصاحبه عمیق با ۲۴ فراگیر، تحلیل رفتار یادگیری ۳ دوره پرتقاضا و پرسش‌نامه آنلاین با ۱۸۰ پاسخ‌دهنده.',
    },
    {
      key: 'DOC-002',
      status: 'Approved',
      content:
        '## جامعه هدف\nفراگیران ۱۸ تا ۳۵ سال فاقد تسلط کامل به زبان انگلیسی تخصصی در شهرهای بزرگ و متوسط.\n\n## روش نیازسنجی\nترکیب مصاحبه نیمه‌ساختاریافته، مشاهده استفاده از دوره‌های فعلی و پرسش‌نامه اولویت‌بندی نیاز.\n\n## نیازهای اولویت‌بندی‌شده\n۱. دسترسی به زیرنویس و متن تخصصی دقیق فارسی همراه با واژه‌نامه دوزبانه (اولویت بحرانی).\n۲. تمرین‌های عملی بومی‌سازی‌شده با بازخورد مرحله‌ای (اولویت بالا).\n۳. مسیر یادگیری کوتاه و ماژولار متناسب با زمان روزانه ۳۰ تا ۴۵ دقیقه (اولویت بالا).\n\n## جمع‌بندی شواهد\n۷۴٪ پاسخ‌دهندگان اصطلاحات تخصصی نامفهوم و کمبود مثال کاربردی را دلیل اصلی توقف یادگیری اعلام کردند.',
    },
    {
      key: 'DOC-003',
      status: 'Approved',
      content:
        '## فهرست ذی‌نفعان کلیدی\n- معاونت نوآوری و آموزش (حامی پروژه): قدرت ۵، علاقه ۵، موضع: حامی، کانال: گزارش ماهانه و کمیته راهبری.\n- مدیر فنی سامانه: قدرت ۴، علاقه ۵، موضع: پیشرو، کانال: جلسه هفتگی فنی.\n- مدیر محتوا و بومی‌سازی: قدرت ۳، علاقه ۵، موضع: حامی، کانال: کارگاه کنترل کیفیت محتوا.\n- واحد مالی و بودجه: قدرت ۴، علاقه ۳، موضع: بی‌طرف، کانال: گزارش هزینه DOC-064.\n- مشاور حقوقی: قدرت ۴، علاقه ۲، موضع: بی‌طرف، کانال: استعلام رسمی مجوزها.\n- نماینده فراگیران: قدرت ۲، علاقه ۵، موضع: حامی، کانال: آزمون کاربری و پرسش‌نامه.',
    },
    {
      key: 'DOC-006',
      status: 'Approved',
      content:
        '## بیان مسئله\nفراگیران غیرانگلیسی‌زبان برای یادگیری مهارت‌های دیجیتال نوین با شکاف زبانی، ترجمه‌های غیردقیق و فقدان مثال‌های بومی‌سازی‌شده روبه‌رو هستند. این مسئله باعث توقف پیش از میانه دوره و کاهش بهره‌وری زمانی و مالی آن‌ها شده است.\n\n## گروه متأثر\nدانشجویان، کارجویان و نیروهای تازه‌کار حوزه فناوری در گروه سنی ۱۸ تا ۳۵ سال.\n\n## پیامد تداوم مسئله\nتداوم نرخ ریزش بیش از ۶۰٪ در دوره‌های آنلاین و کاهش آمادگی مهارتی نیروی کار جوان.\n\n## معیارهای موفقیت\nافزایش نرخ تکمیل دوره در پایلوت از ۳۸٪ (مبنا) به حداقل ۷۰٪ و دستیابی به امتیاز رضایت بالای ۴ از ۵.',
    },
    {
      key: 'DOC-009',
      status: 'Approved',
      content:
        '## مسئله\nریزش بالای فراگیران به دلیل شکاف زبان تخصصی و کمبود تمرین تعاملی بومی.\n\n## مخاطب هدف\nدانشجویان و کارجویان ۱۸ تا ۳۵ سال.\n\n## ارزش پیشنهادی\nآموزش چندزبانه بومی‌سازی‌شده با واژه‌نامه دوزبانه تعاملی، پروژه عملی و بازبینی تخصصی انسانی.\n\n## فرضیات اصلی\n- مثال‌های بومی نرخ درک مطلب را به‌طور معناداری افزایش می‌دهند.\n- بازبینی انسانی کیفیت ترجمه، اعتماد فراگیر را بالا می‌برد.\n\n## منابع کلیدی\nتیم فنی پلتفرم، ویراستاران تخصصی حوزه دیجیتال و زیرساخت LMS ابری.',
    },
    {
      key: 'DOC-010',
      status: 'Approved',
      content:
        '## عنوان مفهوم\nپلتفرم «مسیر مهارت» — یادگیری ماژولار چندزبانه با تمرین عملی.\n\n## تمایز و نوآوری\nترکیب نمایش هم‌زمان اصطلاح فارسی و انگلیسی، تمرین‌های کوتاه قابل ارزیابی و چرخه بازبینی تخصصی پیش از انتشار.\n\n## سناریوی استفاده\nفراگیر سطح خود را انتخاب می‌کند، ماژول ۱۵ دقیقه‌ای را با زیرنویس و واژه‌نامه هوشمند می‌گذراند و یک تمرین بومی را تحویل می‌دهد.\n\n## ریسک‌های اولیه\nکیفیت ترجمه تخصصی، هزینه نگهداری محتوای به‌روز و زمان‌بر بودن تولید دوره اول.',
    },
    {
      key: 'DOC-015',
      status: 'Approved',
      content:
        '## داده‌های جمع‌آوری‌شده\nآزمون نمونه اولیه تعاملی با ۳۲ فراگیر داوطلب طی ۱۴ روز اجرا شد.\n\n## مقایسه با معیار\n- درک اصطلاحات تخصصی: ۸۱٪ (هدف: حداقل ۷۰٪ — تأیید).\n- قصد ادامه دوره تا پایان: ۷۵٪ (هدف: حداقل ۷۰٪ — تأیید).\n- تمایل به پرداخت حق اشتراک سالانه بالا: ۳۴٪ (هدف: حداقل ۵۵٪ — رد فرضیه HYP-003).\n\n## محدودیت‌های تحقیق\nنمونه عمدتاً از شهرهای دانشگاهی بود و در فاز پایلوت باید فراگیران غیردانشگاهی نیز پوشش داده شوند.',
    },
    {
      key: 'DOC-017',
      status: 'Approved',
      content:
        '## خلاصه اجرایی\nاعتبارسنجی روی گروه هدف نشان داد تقاضای واقعی برای آموزش چندزبانه بومی وجود دارد، اما مدل درآمدی باید از اشتراک سالانه به مدل فصلی/پرداخت به ازای مسیر تغییر کند.\n\n## فرضیات تأیید/ردشده\n- تأییدشده: HYP-001 (مثال بومی)، HYP-002 (ماژول کوتاه).\n- ردشده: HYP-003 (اشتراک سالانه پیش‌پرداخت).\n\n## ریسک‌های باقی‌مانده\nهزینه زیرساخت ابری و سرعت بازبینی تخصصی محتوا.\n\n## تصمیم پیشنهادی\nپیشنهاد «عبور (Go)» در دروازه G3 با شرط اصلاح مدل قیمت‌گذاری در طراحی راه‌حل.',
    },
    {
      key: 'DOC-018',
      status: 'Approved',
      content:
        '## الزامات عملکردی\n- FR-001: سامانه باید محتوای آموزشی را به زبان فارسی و انگلیسی با واژه‌نامه هم‌زمان ارائه دهد.\n- FR-002: امکان تعریف و تحویل تمرین‌های عملی و ثبت نمره/بازخورد وجود داشته باشد.\n- FR-003: پنل بازبین تخصصی برای تأیید کیفیت ترجمه پیش از انتشار الزامی است.\n\n## الزامات غیرعملکردی\n- NFR-001: زمان بارگذاری صفحات اصلی کمتر از ۲ ثانیه در شبکه ۴G.\n- NFR-002: رعایت حریم خصوصی و رمزنگاری داده‌های کاربران.\n\n## معیار پذیرش\nآزمون کاربری موفق توسط حداقل ۸۵٪ گروه نمونه و تأیید بازبینی فنی G4.',
    },
    {
      key: 'DOC-021',
      status: 'Approved',
      aiGenerated: true,
      aiVerified: true,
      revisionNote: 'پیش‌نویس ساختار اولیه با کمک AI-1 تولید و توسط مدیر فنی بازبینی و تصویب شد.',
      content:
        '## ساختار معماری\nمعماری سه‌لایه شامل رابط کاربری واکنش‌گرا (RTL/LTR)، سرویس‌های API ماژولار و پایگاه‌داده ابری با جداسازی محتوای چندزبانه.\n\n## فناوری‌ها\n- فرانت‌اند: React + TypeScript + Tailwind\n- بک‌اند: Node.js + Express با لایه احراز هویت مبتنی بر توکن\n- ذخیره‌سازی: پایگاه‌داده سندمحور ابری و شبکه توزیع محتوای ویدیویی (CDN)\n\n## الزامات امنیت و مقیاس‌پذیری\nکنترل دسترسی مبتنی بر نقش، ثبت کامل لاگ ممیزی انتشار محتوا، پشتیبان‌گیری خودکار روزانه و مقیاس‌پذیری افقی برای ۵٬۰۰۰ کاربر هم‌زمان.',
    },
    {
      key: 'DOC-024',
      status: 'Approved',
      content:
        '## فناوری‌های مورد نیاز\nسرویس مدیریت محتوای دوزبانه، پخش‌کننده ویدیو با زیرنویس چندزبانه، موتور تمرین و داشبورد پایش پیشرفت.\n\n## ریسک‌های فنی\nوابستگی به کیفیت CDN برای پخش بدون وقفه ویدیو و هماهنگی خطی/چپ‌به‌راست متون فنی.\n\n## زیرساخت و امنیت\nقابلیت استقرار روی کلود سازمانی با سیاست کنترل نرخ درخواست و محدودیت دسترسی مدیران محتوا.\n\n## نتیجه ارزیابی\nقابل اجرا با سطح بلوغ فنی بالا (تأیید بُعد Technical در TELOS).',
    },
    {
      key: 'DOC-028',
      status: 'Approved',
      content:
        '## سرمایه‌گذاری اولیه (CAPEX)\nتوسعه سامانه و زیرساخت: ۷۶۰ میلیون تومان | تولید ۳ دوره پایلوت: ۴۴۰ میلیون تومان | مجوزها و آموزش: ۳۰۰ میلیون تومان | جمع خط مبنا: ۱٬۵۰۰ میلیون تومان.\n\n## هزینه‌های عملیاتی (OPEX ماهانه)\nزیرساخت ابری و CDN: ۳۵ میلیون | نگهداری و پشتیبانی: ۲۵ میلیون | بازبینی محتوا: ۲۰ میلیون.\n\n## درآمدها و نقطه سربه‌سر\nبا تغییر به مدل فصلی (میانگین ۴۵۰ هزار تومان به ازای مسیر)، نقطه سربه‌سر عملیاتی در ماه ۱۱ با جذب ۱٬۴۵۰ فراگیر فعال برآورد می‌شود.\n\n## فرضیات صریح\nنرخ تبدیل پایلوت حداقل ۸٪ و ریزش ماهانه زیر ۱۲٪ (فرضیه نیازمند پایش در اجرا).',
    },
    {
      key: 'DOC-032',
      status: 'Approved',
      content:
        '## مسئله و فرصت\nشکاف مهارتی و ریزش ۶۰٪+ فراگیران در دوره‌های غیربومی فرصتی روشن برای محصولی باکیفیت و بومی‌سازی‌شده ایجاد کرده است.\n\n## گزینه پیشنهادی\nاجرای فاز اول (MVP) شامل ۳ مسیر مهارتی پرتقاضا با چرخه بازبینی تخصصی انسانی.\n\n## مدل مالی و بازده\nبودجه مصوب مبنا: ۱٬۵۰۰ میلیون تومان. پیش‌بینی بازگشت سرمایه (ROI) در افق ۲۴ ماهه: حدود ۲۸٪ مشروط به تحقق فرضیه جذب.\n\n## توصیه به تصمیم‌گیرنده\nپروژه از نظر فنی، عملیاتی و اقتصادی توجیه‌پذیر است و در دروازه G5 تأیید شد.',
    },
    {
      key: 'DOC-037',
      status: 'Approved',
      content:
        '## محدوده شامل (In Scope)\n۱. توسعه سامانه وب دوزبانه (فارسی/انگلیسی) با واژه‌نامه تعاملی.\n۲. تولید، بازبینی و انتشار ۳ دوره پایلوت.\n۳. داشبورد گزارش‌گیری پیشرفت و KPIها.\n\n## خارج از محدوده (Out of Scope)\n- اپلیکیشن موبایل بومی (فاز ۲).\n- صدور مدرک دانشگاهی رسمی.\n- پشتیبانی از زبان‌های سوم و چهارم در سال اول.\n\n## محدودیت‌ها\nسقف بودجه ۱٬۵۰۰ میلیون تومان و موعد تحویل پایلوت حداکثر ۶ ماه پس از Kick-off.',
    },
    {
      key: 'DOC-039',
      status: 'Under Review',
      version: 'V1.1',
      revisionNote: 'در حال بررسی نهایی توسط حامی پروژه پیش از تصویب رسمی دروازه G6.',
      content:
        '## خلاصه مدیریتی\nپروپوزال رسمی اجرای سامانه هوشمند آموزش چندزبانه مهارت‌های دیجیتال بر مبنای شواهد اعتبارسنجی G3، معماری مصوب G4 و توجیه کسب‌وکار G5.\n\n## بیان مسئله و اهداف\nکاهش ریزش فراگیران و ارتقای نرخ تکمیل دوره از ۳۸٪ به ۷۰٪ در ۳ دوره پایلوت.\n\n## برنامه اجرا و بودجه\nاجرا در ۸ بسته کاری اصلی (WBS-1.1 تا WBS-4.1) طی حدود ۱۵۰ روز کاری با بودجه مبنای ۱٬۵۰۰ میلیون تومان.\n\n## ریسک‌ها و حاکمیت\nپایش هفتگی ریسک‌های امتیاز ۱۲+، کنترل تغییر رسمی (CR) و گزارش‌دهی EVM در سطح ماهانه.',
    },
    {
      key: 'DOC-042',
      status: 'Under Review',
      content:
        '## سطح ۱: فازها\n۱. کشف و اعتبارسنجی\n۲. طراحی و امکان‌سنجی\n۳. پیاده‌سازی و تولید محتوا\n۴. پایلوت، تحویل و خاتمه\n\n## سطح ۲ و ۳: بسته‌های کاری کلیدی\n- WBS-1.1: پژوهش مسئله و اعتبارسنجی (تکمیل‌شده)\n- WBS-1.2: طراحی معماری و UI/UX (تکمیل‌شده)\n- WBS-2.1: امکان‌سنجی مالی و حقوقی (تکمیل‌شده)\n- WBS-2.2: تدوین پروپوزال و خطوط مبنا (در حال انجام)\n- WBS-3.1: توسعه موتور مدیریت محتوای دوزبانه (در حال انجام)\n- WBS-3.2: تولید و بازبینی ۳ دوره پایلوت (برنامه‌ریزی‌شده)\n- WBS-3.3: آزمون کاربری و پایلوت کنترل‌شده (برنامه‌ریزی‌شده)\n- WBS-4.1: تحویل نهایی، آموزش و گزارش KPI (برنامه‌ریزی‌شده)',
    },
    {
      key: 'DOC-047',
      status: 'Draft',
      content:
        '## بودجه کل\nخط مبنای پیشنهادی: ۱٬۵۰۰ میلیون تومان.\n\n## توزیع زمانی\nسه‌ماهه اول: ۴۸٪ (۷۲۰ میلیون) | سه‌ماهه دوم: ۵۲٪ (۷۸۰ میلیون).\n\n## سقف مجاز انحراف\nانحراف تا ۵٪ در اختیار مدیر پروژه؛ انحراف بالای ۵٪ یا تغییر محدوده نیازمند درخواست تغییر (CR) و تأیید کمیته راهبری.',
    },
    {
      key: 'DOC-054',
      status: 'Draft',
      content:
        '## اهداف و محدوده\nآماده‌سازی منشور رسمی پروژه جهت امضای حامی در مرحله I2E-08 (پس از عبور از دروازه G6).\n\n## اختیارات مدیر پروژه\nتخصیص تیم اجرایی، مدیریت ریسک‌های سطح پایین و متوسط و تایید خریدهای زیر ۲۵ میلیون تومان.\n\n## امضای حامی\n[در انتظار تصویب نهایی در دروازه G6]',
    },
    {
      key: 'DOC-062',
      status: 'Draft',
      content:
        '## گزارش پیشرفت نمونه (دوره جاری)\n- کارهای انجام‌شده: اتمام امکان‌سنجی، تصویب G5، پیشرفت ۴۵٪ توسعه موتور دوزبانه.\n- پیشرفت برنامه‌ای vs واقعی: PV = ۷۶۰ میلیون، EV = ۷۳۵ میلیون (SPI = ۰.۹۷).\n- موانع: تأخیر ۵ روزه در بررسی قراردادهای نشر محتوا (RSK-003).\n- برنامه دوره بعد: نهایی‌سازی پروپوزال DOC-039 و برگزاری جلسه بازبینی G6.',
    },
    {
      key: 'DOC-064',
      status: 'Draft',
      content:
        '## شاخص‌های EVM دوره جاری\n- بودجه مبنا (BAC): ۱٬۵۰۰٬۰۰۰٬۰۰۰ تومان\n- ارزش برنامه‌ای (PV): ۷۶۰٬۰۰۰٬۰۰۰ تومان\n- ارزش کسب‌شده (EV): ۷۳۵٬۰۰۰٬۰۰۰ تومان\n- هزینه واقعی (AC): ۷۰۵٬۰۰۰٬۰۰۰ تومان\n- CPI = ۱.۰۴ (صرفه‌جویی نسبی هزینه) | SPI = ۰.۹۷ (عقب‌ماندگی جزئی زمانی)\n\n## پیش‌بینی هزینه نهایی (EAC)\nEAC ≈ BAC / CPI ≈ ۱٬۴۴۲ میلیون تومان.',
    },
    {
      key: 'DOC-076',
      status: 'Draft',
      content:
        '## قالب گزارش ارزیابی KPI (مرحله I2E-10)\nاین سند در مرحله تحویل نهایی با داده‌های قطعی پایلوت تکمیل خواهد شد. هم‌اکنون شاخص‌های KPI-001 تا KPI-006 در ماژول پایش و EVM تعریف و متصل شده‌اند.',
    },
    {
      key: 'DOC-078',
      status: 'Under Review',
      content:
        '## درس‌آموخته‌های ثبت‌شده تا پایان مرحله ۵\n۴ تجربه عملیاتی (LSN-001 تا LSN-004) درباره اعتبارسنجی مدل قیمت‌گذاری پیش از توسعه، اهمیت بازبینی تخصصی انسانی، شروع زودهنگام استعلام حقوقی و شفاف‌سازی خط مبنای WBS ثبت شده است.',
    },
  ];

  // Compute exact activity completion state: Stages 1..5 fully completed + first 5 activities of Stage 6 completed
  const activitiesToSeed: Array<{
    stageNumber: number;
    stageCode: string;
    code: string;
    status: ActivityStatus;
    assignee: string;
    notes: string;
  }> = [];

  for (const st of I2E_STAGES) {
    if (st.number <= 5) {
      for (const act of st.activities) {
        activitiesToSeed.push({
          stageNumber: st.number,
          stageCode: st.code,
          code: act.code,
          status: 'completed',
          assignee: st.number <= 3 ? 'تیم پژوهش و محصول' : 'تیم فنی و تحلیل مالی',
          notes: `تکمیل‌شده پیش از عبور از دروازه ${st.gateCode || ''}`.trim(),
        });
      }
    } else if (st.number === 6) {
      st.activities.forEach((act, idx) => {
        if (idx < 5) {
          activitiesToSeed.push({
            stageNumber: st.number,
            stageCode: st.code,
            code: act.code,
            status: 'completed',
            assignee: 'مدیر پروژه',
            notes: 'تکمیل‌شده در تدوین محدوده و ساختار پروپوزال',
          });
        } else if (idx < 8) {
          activitiesToSeed.push({
            stageNumber: st.number,
            stageCode: st.code,
            code: act.code,
            status: 'in_progress',
            assignee: 'مدیر پروژه و تیم فنی',
            notes: 'در حال نهایی‌سازی برای ارسال به کمیته راهبری',
          });
        }
      });
    }
  }

  const completedActivityCount = activitiesToSeed.filter((a) => a.status === 'completed').length;
  const approvedDocCount = sampleDocs.filter((d) => d.status === 'Approved').length;
  const reqTotal = Math.max(1, getRequiredActivitiesForLevel('standard'));
  const progressPercent = Math.min(100, Math.round((completedActivityCount / reqTotal) * 100));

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
      currentStageNumber: 6,
      status: 'active',
      problemStatement:
        'فراگیران غیرانگلیسی‌زبان در دسترسی به دوره‌های مهارتی به‌روز، به دلیل فقدان محتوای بومی‌سازی‌شده، ترجمه غیردقیق اصطلاحات تخصصی و کمبود مسیر یادگیری تعاملی، نرخ ریزش بالایی (بیش از ۶۰٪) دارند.',
      sponsorName: 'معاونت نوآوری و آموزش',
      projectManagerName: actor,
      budgetBaseline: 1500000000,
      actualCost: 705000000,
      plannedValue: 760000000,
      earnedValue: 735000000,
      progressPercent,
      completedActivityCount,
      approvedDocCount,
      approvedGates: approvedGateCodes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const batch = writeBatch(db);

    // 1. Gates (G0-G5 approved, G6-CLOSURE pending)
    const gateRationales: Partial<Record<GateCode, string>> = {
      G0: 'ایده با مسئله شفاف و مخاطب مشخص در سبد ایده‌ها پذیرفته و به مرحله کشف مسئله ارجاع شد.',
      G1: 'بیانیه مسئله DOC-006 و نتایج نیازسنجی DOC-002 مبتنی بر مصاحبه و پرسش‌نامه تأیید گردید.',
      G2: 'بوم ایده و مفهوم برتر «مسیر مهارت» برای ورود به آزمون اعتبارسنجی تصویب شد.',
      G3: 'گزارش اعتبارسنجی DOC-017 تأیید شد؛ شرط اصلاح مدل قیمت‌گذاری از سالانه به فصلی اعمال گردید.',
      G4: 'الزامات DOC-018 و معماری فنی DOC-021 توسط تیم بازبینی فنی بدون مغایرت بحرانی تصویب شد.',
      G5: 'مدل مالی DOC-028 و توجیه کسب‌وکار DOC-032 با سقف بودجه ۱.۵ میلیارد تومان تأیید گردید.',
    };
    for (const g of I2E_GATES) {
      const approved = approvedGateCodes.includes(g.code);
      batch.set(doc(db, 'projects', id, 'gates', g.code), {
        ownerId: uid,
        projectId: id,
        gateCode: g.code,
        decision: approved ? 'go' : 'pending',
        decidedBy: approved ? 'کمیته راهبری I2E' : '',
        rationale: approved ? gateRationales[g.code] || 'شواهد دروازه بررسی و تأیید شد.' : '',
        criteriaChecked: approved ? g.criteria : [],
        updatedAt: serverTimestamp(),
      });
    }

    // 2. 22 detailed documents spanning Stages 1..10
    for (const sd of sampleDocs) {
      const tpl = I2E_DOCUMENTS.find((d) => d.docKey === sd.key);
      if (!tpl) continue;
      const version = sd.version || 'V1.0';
      batch.set(doc(db, 'projects', id, 'documents', sd.key), {
        ownerId: uid,
        projectId: id,
        docKey: tpl.docKey,
        documentCode: formatDocCode(tpl.stageNumber, tpl.docKey, version),
        title: tpl.titleFa,
        stageNumber: tpl.stageNumber,
        family: tpl.family,
        docLevel: tpl.docLevel,
        version,
        status: sd.status,
        ownerName: actor,
        authorName: sd.aiGenerated ? 'تحلیلگر فنی (کمک‌گرفته از AI-1)' : 'تیم تخصصی پروژه',
        reviewerName: 'بازبین ارشد حوزه',
        approverName: sd.status === 'Approved' ? 'معاونت نوآوری و آموزش' : '',
        content: sd.content.slice(0, 15000),
        revisionNote: (sd.revisionNote || 'ثبت‌شده در پروژه نمونه کامل I2E-PRJ-101').slice(0, 1000),
        aiGenerated: Boolean(sd.aiGenerated),
        aiVerified: sd.aiVerified ?? (sd.status === 'Approved'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 3. Activities
    for (const a of activitiesToSeed) {
      const actId = `${a.stageCode}-${a.code}`;
      batch.set(doc(db, 'projects', id, 'activities', actId), {
        ownerId: uid,
        projectId: id,
        stageNumber: a.stageNumber,
        code: a.code,
        status: a.status,
        assignee: a.assignee,
        notes: a.notes,
        updatedAt: serverTimestamp(),
      });
    }

    // 4. 6 Risks covering 5x5 matrix
    const sampleRisks: Array<{
      code: string;
      desc: string;
      cat: string;
      p: number;
      i: number;
      res: number;
      owner: string;
      resp: string;
      st: RiskItemRecord['status'];
      stage: number;
    }> = [
      { code: 'RSK-001', desc: 'افت کیفیت ترجمه و انطباق فرهنگی محتوای تخصصی در مقیاس بالا', cat: 'کیفیت', p: 4, i: 4, res: 6, owner: 'مدیر محتوا', resp: 'استقرار چک‌لیست بازبینی تخصصی دو‌مرحله‌ای و واژه‌نامه یکپارچه پیش از انتشار', st: 'mitigating', stage: 4 },
      { code: 'RSK-002', desc: 'افزایش هزینه زیرساخت ابری و CDN ویدیویی بیش از بودجه مصوب', cat: 'مالی', p: 3, i: 4, res: 6, owner: 'مدیر مالی', resp: 'تعریف سقف مصرف ماهانه، فشرده‌سازی تطبیقی ویدیو و پایش شاخص CPI', st: 'open', stage: 5 },
      { code: 'RSK-003', desc: 'تأخیر در اخذ مجوزهای مالکیت فکری و قراردادهای نشر اساتید', cat: 'حقوقی', p: 4, i: 5, res: 8, owner: 'مشاور حقوقی', resp: 'شروع زودهنگام استعلام حقوقی و استفاده از قرارداد تیپ حقوقی تأییدشده', st: 'open', stage: 6 },
      { code: 'RSK-004', desc: 'کمبود دسترسی به ویراستاران متخصص حوزه هوش مصنوعی و داده', cat: 'منابع انسانی', p: 3, i: 3, res: 4, owner: 'مدیر پروژه', resp: 'عقد قرارداد فریلنس با ۳ ویراستار ذخیره برای زمان اوج تولید', st: 'mitigating', stage: 6 },
      { code: 'RSK-005', desc: 'استقبال کمتر از پیش‌بینی در مدل پرداخت فصلی برای دوره اول', cat: 'بازار', p: 2, i: 4, res: 4, owner: 'مدیر محصول', resp: 'ارائه جلسه اول رایگان و تخفیف معرفی برای ۲۰۰ فراگیر نخست', st: 'accepted', stage: 5 },
      { code: 'RSK-006', desc: 'عدم هم‌راستایی فونت و چیدمان RTL/LTR در نمایشگرهای موبایل', cat: 'فنی', p: 2, i: 2, res: 2, owner: 'مدیر فنی', resp: 'آزمون خودکار واکنش‌گرایی روی ۳ اندازه صفحه‌نمایش اصلی', st: 'closed', stage: 4 },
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

    // 5. 8 WBS Items
    const sampleWbs: Array<{
      code: string;
      title: string;
      owner: string;
      days: number;
      pred: string;
      base: number;
      act: number;
      prog: number;
      cp: boolean;
      st: WbsItemRecord['status'];
      del: string;
      ac: string;
    }> = [
      { code: 'WBS-1.1', title: 'پژوهش مسئله، ایده‌پردازی و اعتبارسنجی', owner: 'تیم پژوهش', days: 25, pred: '-', base: 150000000, act: 145000000, prog: 100, cp: true, st: 'done', del: 'گزارش اعتبارسنجی DOC-017', ac: 'تأیید رسمی دروازه G3' },
      { code: 'WBS-1.2', title: 'طراحی معماری فنی و نمونه اولیه تعاملی', owner: 'مدیر فنی', days: 25, pred: 'WBS-1.1', base: 210000000, act: 198000000, prog: 100, cp: true, st: 'done', del: 'سند معماری DOC-021', ac: 'تأیید بازبینی فنی G4' },
      { code: 'WBS-2.1', title: 'امکان‌سنجی فنی، مالی، حقوقی و توجیه کسب‌وکار', owner: 'تحلیلگر مالی', days: 20, pred: 'WBS-1.1', base: 130000000, act: 122000000, prog: 100, cp: true, st: 'done', del: 'Business Case DOC-032', ac: 'تأیید G5 در کمیته راهبری' },
      { code: 'WBS-2.2', title: 'تدوین پروپوزال رسمی و خطوط مبنا', owner: 'مدیر پروژه', days: 15, pred: 'WBS-1.2, WBS-2.1', base: 80000000, act: 55000000, prog: 70, cp: true, st: 'review', del: 'پروپوزال DOC-039 و WBS', ac: 'تأیید دروازه G6' },
      { code: 'WBS-3.1', title: 'توسعه موتور مدیریت محتوای چندزبانه', owner: 'تیم توسعه', days: 35, pred: 'WBS-1.2', base: 360000000, act: 185000000, prog: 45, cp: true, st: 'in_progress', del: 'سامانه وب MVP (FR-001..003)', ac: 'پاس شدن آزمون عملکرد و امنیت' },
      { code: 'WBS-3.2', title: 'تولید، بومی‌سازی و بازبینی ۳ دوره پایلوت', owner: 'مدیر محتوا', days: 40, pred: 'WBS-2.2', base: 320000000, act: 0, prog: 0, cp: false, st: 'planned', del: '۳ بسته دوره دوزبانه تأییدشده', ac: 'تأیید کیفی توسط بازبین انسانی' },
      { code: 'WBS-3.3', title: 'اجرای پایلوت کنترل‌شده با ۱۵۰ فراگیر', owner: 'تیم آموزش', days: 25, pred: 'WBS-3.1, WBS-3.2', base: 140000000, act: 0, prog: 0, cp: true, st: 'planned', del: 'گزارش نتایج پایلوت', ac: 'نرخ تکمیل ≥ ۷۰٪ و رضایت ≥ ۴/۵' },
      { code: 'WBS-4.1', title: 'تحویل نهایی، آموزش و ارزیابی KPIها', owner: 'مدیر پروژه', days: 15, pred: 'WBS-3.3', base: 110000000, act: 0, prog: 0, cp: true, st: 'planned', del: 'گواهی پذیرش DOC-073 و گزارش خاتمه', ac: 'امضای رسمی حامی پروژه' },
    ];
    for (const w of sampleWbs) {
      const wbsDocId = w.code.replace(/[^a-zA-Z0-9_-]/g, '_');
      batch.set(doc(db, 'projects', id, 'wbsItems', wbsDocId), {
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

    // 6. 3 Change Requests
    const sampleCRs: Array<{
      code: string;
      title: string;
      just: string;
      scope: string;
      time: string;
      budget: string;
      quality: string;
      risk: string;
      status: ChangeRequestRecord['status'];
      reqBy: string;
      approver: string;
      note: string;
    }> = [
      {
        code: 'CR-001',
        title: 'تغییر مدل قیمت‌گذاری از اشتراک سالانه به فصلی',
        just: 'بر اساس یافته‌های اعتبارسنجی (رد فرضیه HYP-003 در DOC-015)، تنها ۳۴٪ کاربران تمایل به پرداخت سالانه داشتند.',
        scope: 'اصلاح ماژول سبد خرید و پلن‌های اشتراک در FR-002',
        time: 'بدون تغییر در مسیر بحرانی (+۲ روز کاری شناور)',
        budget: 'خنثی (در محدوده ذخیره بسته کاری WBS-3.1)',
        quality: 'افزایش انطباق با انتظار بازار',
        risk: 'کاهش ریسک بازار RSK-005',
        status: 'approved',
        reqBy: 'مدیر محصول',
        approver: 'معاونت نوآوری و آموزش',
        note: 'هم‌زمان با مصوبه دروازه G3 تصویب و به تیم فنی ابلاغ شد.',
      },
      {
        code: 'CR-002',
        title: 'افزودن واژه‌نامه تعاملی کلیک‌محور روی زیرنویس ویدیو',
        just: 'بازخورد کاربران نمونه اولیه نشان داد جست‌وجوی دستی اصطلاحات تخصصی تمرکز یادگیری را کاهش می‌دهد.',
        scope: 'اضافه شدن مؤلفه Tooltip اصطلاحات تخصصی به پخش‌کننده',
        time: '+۶ روز کاری روی بسته WBS-3.1',
        budget: '+۴۵ میلیون تومان از محل ذخیره احتیاطی',
        quality: 'بهبود محسوس تجربه کاربری و درک اصطلاحات',
        risk: 'ریسک فنی پایین؛ نیازمند آزمون روی مرورگرهای موبایل',
        status: 'under_review',
        reqBy: 'تیم پژوهش و UX',
        approver: 'کمیته کنترل تغییر (در انتظار جلسه)',
        note: 'تحلیل اثر زمانی و هزینه تکمیل شده و در جلسه G6 تصمیم‌گیری می‌شود.',
      },
      {
        code: 'CR-003',
        title: 'تعویق تولید نسخه اپلیکیشن موبایل بومی به فاز ۲',
        just: 'تمرکز منابع بر کیفیت ۳ دوره پایلوت و تثبیت نسخه وب واکنش‌گرا در بودجه مبنا.',
        scope: 'حذف اپلیکیشن بومی از فاز ۱ (ثبت در Out of Scope سند DOC-037)',
        time: 'کاهش ۳۰ روز از ریسک تأخیر فاز ۱',
        budget: 'صرفه‌جویی بالقوه ۲۸۰ میلیون تومانی',
        quality: 'تمرکز کامل بر پایداری نسخه وب',
        risk: 'احتمال انتظار بخشی از کاربران موبایل',
        status: 'submitted',
        reqBy: 'مدیر پروژه',
        approver: '',
        note: 'پیشنهاد ثبت‌شده برای رسمی‌سازی مرز محدوده.',
      },
    ];
    for (const cr of sampleCRs) {
      batch.set(doc(db, 'projects', id, 'changeRequests', cr.code), {
        ownerId: uid,
        projectId: id,
        crCode: cr.code,
        title: cr.title,
        justification: cr.just,
        impactScope: cr.scope,
        impactTime: cr.time,
        impactBudget: cr.budget,
        impactQuality: cr.quality,
        impactRisk: cr.risk,
        status: cr.status,
        requestedBy: cr.reqBy,
        approverName: cr.approver,
        decisionNote: cr.note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 7. 6 Stakeholders spanning R/A/C/I and Power/Interest quadrants
    const sampleStakeholders: Array<{
      id: string;
      name: string;
      role: string;
      org: string;
      power: number;
      interest: number;
      eng: StakeholderRecord['engagement'];
      ch: string;
      raci: StakeholderRecord['raciDefault'];
    }> = [
      { id: 'SH-001', name: 'معاونت نوآوری و آموزش', role: 'حامی پروژه', org: 'سازمان کارفرما', power: 5, interest: 5, eng: 'supportive', ch: 'جلسه کمیته راهبری و گزارش ماهانه', raci: 'A' },
      { id: 'SH-002', name: 'مدیر فنی سامانه', role: 'معمار و راهبر فنی', org: 'تیم محصول', power: 4, interest: 5, eng: 'leading', ch: 'جلسه هفتگی فنی و مرور کد', raci: 'R' },
      { id: 'SH-003', name: 'مدیر محتوا و بومی‌سازی', role: 'مسئول کیفیت آموزشی', org: 'تیم محتوا', power: 3, interest: 5, eng: 'supportive', ch: 'کارگاه کنترل کیفیت هفتگی', raci: 'R' },
      { id: 'SH-004', name: 'کارشناس ارشد مالی', role: 'کنترل بودجه و EVM', org: 'واحد مالی', power: 4, interest: 3, eng: 'neutral', ch: 'گزارش هزینه DOC-064', raci: 'C' },
      { id: 'SH-005', name: 'مشاور حقوقی و مالکیت فکری', role: 'بازبین قرارداد و نشر', org: 'واحد حقوقی', power: 4, interest: 2, eng: 'neutral', ch: 'استعلام رسمی و کارتابل قرارداد', raci: 'C' },
      { id: 'SH-006', name: 'نماینده فراگیران پایلوت', role: 'مخاطب هدف', org: 'جامعه فراگیران', power: 2, interest: 5, eng: 'supportive', ch: 'پرسش‌نامه و آزمون کاربری', raci: 'I' },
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

    // 8. 4 Bidirectional Traceability chains
    const sampleTrace: Array<{
      id: string;
      reqCode: string;
      reqTitle: string;
      objCode: string;
      objTitle: string;
      frCode: string;
      frTitle: string;
      wbsCode: string;
      delCode: string;
      delTitle: string;
      acCode: string;
      acText: string;
      kpiCode: string;
      kpiName: string;
      status: TraceabilityRecord['status'];
    }> = [
      {
        id: 'TRC-001',
        reqCode: 'REQ-001',
        reqTitle: 'پشتیبانی از آموزش چندزبانه بومی‌سازی‌شده',
        objCode: 'OBJ-001',
        objTitle: 'کاهش ریزش فراگیران غیرانگلیسی‌زبان',
        frCode: 'FR-001',
        frTitle: 'تولید و نمایش محتوای دوزبانه فارسی و انگلیسی',
        wbsCode: 'WBS-3.1',
        delCode: 'DEL-001',
        delTitle: 'موتور مدیریت محتوای چندزبانه',
        acCode: 'AC-001',
        acText: 'دقت اصطلاحات تخصصی در ۱۰۰٪ درس‌های پایلوت تأیید شود',
        kpiCode: 'KPI-001',
        kpiName: 'نرخ تکمیل دوره در پایلوت',
        status: 'in_progress',
      },
      {
        id: 'TRC-002',
        reqCode: 'REQ-002',
        reqTitle: 'تمرین‌های عملی بومی با بازخورد مرحله‌ای',
        objCode: 'OBJ-001',
        objTitle: 'افزایش عمق یادگیری و کاربردپذیری مهارتی',
        frCode: 'FR-002',
        frTitle: 'تعریف، ارسال و ارزیابی تمرین‌های عملی',
        wbsCode: 'WBS-3.2',
        delCode: 'DEL-002',
        delTitle: 'بانک تمرین‌های ۳ دوره پایلوت',
        acCode: 'AC-002',
        acText: 'حداقل ۸۰٪ شرکت‌کنندگان تمرین را در مهلت مقرر ارسال کنند',
        kpiCode: 'KPI-004',
        kpiName: 'میانگین امتیاز رضایت فراگیران',
        status: 'linked',
      },
      {
        id: 'TRC-003',
        reqCode: 'REQ-003',
        reqTitle: 'چرخه بازبینی تخصصی انسانی پیش از انتشار',
        objCode: 'OBJ-002',
        objTitle: 'تضمین کیفیت علمی و جلوگیری از خطای ترجمه',
        frCode: 'FR-003',
        frTitle: 'گردش کار پیش‌نویس ← بازبینی ← تصویب محتوا',
        wbsCode: 'WBS-3.2',
        delCode: 'DEL-003',
        delTitle: 'فرم و چک‌لیست تأیید محتوا',
        acCode: 'AC-003',
        acText: 'هیچ درسی بدون امضای بازبین متخصص منتشر نشود',
        kpiCode: 'KPI-005',
        kpiName: 'نرخ انطباق کیفی در بازبینی اولیه',
        status: 'verified',
      },
      {
        id: 'TRC-004',
        reqCode: 'REQ-004',
        reqTitle: 'کنترل مالی و انضباط هزینه پروژه در طول اجرا',
        objCode: 'OBJ-003',
        objTitle: 'تحویل پروژه در سقف بودجه مصوب ۱.۵ میلیارد تومان',
        frCode: 'FR-004',
        frTitle: 'ثبت ماهانه PV/EV/AC و محاسبه SPI/CPI',
        wbsCode: 'WBS-2.2',
        delCode: 'DEL-004',
        delTitle: 'گزارش عملکرد هزینه DOC-064',
        acCode: 'AC-004',
        acText: 'شاخص CPI بالاتر از ۰.۹۵ حفظ شود',
        kpiCode: 'KPI-003',
        kpiName: 'شاخص عملکرد هزینه (CPI)',
        status: 'in_progress',
      },
    ];
    for (const t of sampleTrace) {
      batch.set(doc(db, 'projects', id, 'traceability', t.id), {
        ownerId: uid,
        projectId: id,
        reqCode: t.reqCode,
        reqTitle: t.reqTitle,
        objCode: t.objCode,
        objTitle: t.objTitle,
        frCode: t.frCode,
        frTitle: t.frTitle,
        wbsCode: t.wbsCode,
        delCode: t.delCode,
        delTitle: t.delTitle,
        acCode: t.acCode,
        acText: t.acText,
        kpiCode: t.kpiCode,
        kpiName: t.kpiName,
        status: t.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 9. 6 KPIs (3 process + 3 project, all 10 fields from Ch 6.3)
    const sampleKpis: Array<{
      code: string;
      name: string;
      def: string;
      formula: string;
      unit: string;
      base: number;
      target: number;
      cur: number;
      period: string;
      src: string;
      owner: string;
      level: KpiRecord['level'];
    }> = [
      { code: 'KPI-001', name: 'نرخ تکمیل دوره در پایلوت', def: 'درصد فراگیرانی که حداقل ۸۰٪ درس‌ها را به پایان می‌رسانند.', formula: '(تعداد تکمیل‌کنندگان / کل ثبت‌نام) × 100', unit: 'درصد', base: 38, target: 70, cur: 56, period: 'ماهانه', src: 'سامانه LMS', owner: 'مدیر آموزش', level: 'project' },
      { code: 'KPI-002', name: 'نرخ انطباق مستندات دروازه‌ای I2E', def: 'درصد اسناد ضروری دارای وضعیت Approved پیش از هر دروازه.', formula: '(اسناد مصوب / کل اسناد ضروری) × 100', unit: 'درصد', base: 0, target: 100, cur: 78, period: 'دروازه‌ای', src: 'مرکز اسناد I2E', owner: 'مدیر فرایند', level: 'process' },
      { code: 'KPI-003', name: 'شاخص عملکرد هزینه (CPI)', def: 'نسبت ارزش کسب‌شده به هزینه واقعی پروژه.', formula: 'EV / AC', unit: 'ضریب', base: 1, target: 1, cur: 1.04, period: 'ماهانه', src: 'گزارش مالی DOC-064', owner: 'مدیر مالی', level: 'project' },
      { code: 'KPI-004', name: 'میانگین امتیاز رضایت فراگیران', def: 'میانگین امتیاز نظرسنجی پایان ماژول در مقیاس ۱ تا ۵.', formula: 'مجموع امتیازها / تعداد پاسخ‌ها', unit: 'امتیاز از ۵', base: 3.1, target: 4.3, cur: 4.1, period: 'پس از هر دوره', src: 'فرم ارزیابی آنلاین', owner: 'مدیر محصول', level: 'project' },
      { code: 'KPI-005', name: 'نرخ انطباق کیفی در بازبینی اولیه', def: 'درصد درس‌هایی که در نخستین بازبینی تخصصی بدون اصلاح اساسی تأیید می‌شوند.', formula: '(درس‌های تأییدشده بار اول / کل درس‌ها) × 100', unit: 'درصد', base: 60, target: 85, cur: 82, period: 'هفتگی', src: 'چک‌لیست بازبینی محتوا', owner: 'مدیر محتوا', level: 'process' },
      { code: 'KPI-006', name: 'میانگین زمان تصمیم‌گیری درخواست تغییر', def: 'میانگین روزهای کاری از ثبت CR تا ثبت تصمیم نهایی کمیته.', formula: 'مجموع روزهای بررسی / تعداد CRهای بسته‌شده', unit: 'روز کاری', base: 12, target: 5, cur: 6, period: 'ماهانه', src: 'دفتر تغییرات CR', owner: 'مدیر پروژه', level: 'process' },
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

    // 10. 5 Validation Hypotheses
    const sampleHyps: Array<{
      code: string;
      statement: string;
      imp: string;
      method: string;
      data: string;
      crit: string;
      result: string;
      status: HypothesisRecord['status'];
    }> = [
      { code: 'HYP-001', statement: 'مثال‌های بومی و دوزبانه درک اصطلاحات تخصصی را نسبت به ترجمه مستقیم افزایش می‌دهند.', imp: 'بسیار بالا (ریسک ارزش پیشنهادی)', method: 'آزمون مقایسه نمونه اولیه با ۳۲ فراگیر', data: 'نمره آزمون درک مطلب و بازخورد', crit: 'حداقل ۷۰٪ بهبود درک را گزارش کنند.', result: '۸۱٪ شرکت‌کنندگان بهبود معنادار درک مطلب را تأیید کردند.', status: 'validated' },
      { code: 'HYP-002', statement: 'ماژول‌های کوتاه ۱۵ تا ۲۰ دقیقه‌ای نرخ تداوم روزانه یادگیری را افزایش می‌دهند.', imp: 'بالا', method: 'پیگیری الگوی مطالعه ۱۴ روزه گروه نمونه', data: 'تعداد جلسات تکمیل‌شده در هفته', crit: 'تکمیل حداقل ۴ جلسه در هفته توسط ۷۰٪ گروه.', result: '۷۵٪ کاربران الگوی منظم هفته اول و دوم را حفظ کردند.', status: 'validated' },
      { code: 'HYP-003', statement: 'فراگیران تمایل به پرداخت حق اشتراک سالانه پیش‌پرداخت دارند.', imp: 'بسیار بالا (مدل درآمدی)', method: 'صفحه تست قیمت‌گذاری و مصاحبه', data: 'نرخ انتخاب پلن سالانه در مقابل فصلی', crit: 'حداقل ۵۵٪ پلن سالانه را انتخاب کنند.', result: 'فقط ۳۴٪ مایل به پرداخت سالانه بودند؛ تغییر مدل به فصلی در CR-001 ثبت شد.', status: 'invalidated' },
      { code: 'HYP-004', statement: 'واژه‌نامه تعاملی کلیک‌محور روی زیرنویس زمان تکمیل تمرین را کاهش می‌دهد.', imp: 'متوسط', method: 'تست A/B در محیط پایلوت', data: 'میانگین زمان حل تمرین عملی', crit: 'کاهش حداقل ۱۵٪ زمان جست‌وجو.', result: 'در حال طراحی آزمون هم‌زمان با بررسی CR-002.', status: 'testing' },
      { code: 'HYP-005', statement: 'گواهی پایان دوره همراه با پورتفولیوی عملی، نرخ ارجاع دوستان را بالا می‌برد.', imp: 'متوسط', method: 'پرسش‌نامه NPS پس از اتمام دوره اول', data: 'امتیاز NPS و کدهای معرفی استفاده‌شده', crit: 'NPS بالای ۴۰ در پایان پایلوت.', result: 'در انتظار شروع پایلوت WBS-3.3.', status: 'untested' },
    ];
    for (const h of sampleHyps) {
      batch.set(doc(db, 'projects', id, 'hypotheses', h.code), {
        ownerId: uid,
        projectId: id,
        hypCode: h.code,
        statement: h.statement,
        importance: h.imp,
        testMethod: h.method,
        requiredData: h.data,
        successCriterion: h.crit,
        actualResult: h.result,
        status: h.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 11. 4 Lessons Learned
    const sampleLessons = [
      { code: 'LSN-001', stageNumber: 3, cat: 'اعتبارسنجی', desc: 'آزمون زودهنگام مدل قیمت‌گذاری مانع از طراحی سیستم فروش اشتباه شد.', rec: 'همیشه حداقل یک فرضیه مالی/درآمدی را قبل از دروازه G3 با کاربران واقعی بسنجید.', owner: 'مدیر محصول' },
      { code: 'LSN-002', stageNumber: 4, cat: 'کیفیت', desc: 'اتکا به ترجمه ماشینی بدون بازبین تخصصی باعث ابهام در اصطلاحات کلیدی فناوری شد.', rec: 'در پروژه‌های آموزشی، گردش کار بازبینی انسانی را به‌عنوان الزام FR و معیار پذیرش G4 تثبیت کنید.', owner: 'مدیر محتوا' },
      { code: 'LSN-003', stageNumber: 5, cat: 'حقوقی', desc: 'شروع دیرهنگام بررسی قراردادهای مالکیت فکری موجب ایجاد گلوگاه روی WBS-3.2 شد.', rec: 'استعلام حقوقی و تهیه پیش‌نویس قرارداد تیپ را هم‌زمان با مرحله طراحی (I2E-04) آغاز کنید.', owner: 'مشاور حقوقی' },
      { code: 'LSN-004', stageNumber: 5, cat: 'برنامه‌ریزی', desc: 'شفاف‌سازی صریح اقلام Out of Scope در DOC-037 جلوی انباشت درخواست‌های فرعی را گرفت.', rec: 'در همه پروژه‌های استاندارد، مرزهای خارج از محدوده پیش از تصویب پروپوزال امضا شوند.', owner: 'مدیر پروژه' },
    ];
    for (const ls of sampleLessons) {
      batch.set(doc(db, 'projects', id, 'lessons', ls.code), {
        ownerId: uid,
        projectId: id,
        code: ls.code,
        stageNumber: ls.stageNumber,
        category: ls.cat,
        description: ls.desc,
        recommendation: ls.rec,
        owner: ls.owner,
        createdAt: serverTimestamp(),
      });
    }

    // 12. 6 Audit Log entries (append-only trail including human-verified AI-1 action)
    const sampleLogs: Array<{
      id: string;
      action: string;
      entityType: string;
      entityId: string;
      isAiAction: boolean;
      aiLevel: AiLevel;
      summary: string;
      humanApproved: boolean;
    }> = [
      { id: 'log_seed_01', action: 'ایجاد پروژه نمونه جامع', entityType: 'Project', entityId: 'I2E-PRJ-101', isAiAction: false, aiLevel: 'NONE', summary: 'پروژه نمونه کامل با ۲۲ سند، دروازه‌های G0 تا G5، ۶ ریسک، ۸ بسته WBS، ۳ درخواست تغییر و ۴ زنجیره ردیابی ایجاد شد.', humanApproved: true },
      { id: 'log_seed_02', action: 'تصمیم دروازه G3', entityType: 'Gate', entityId: 'G3', isAiAction: false, aiLevel: 'NONE', summary: 'عبور مشروط به تغییر مدل قیمت‌گذاری از سالانه به فصلی در سند DOC-017 تصویب شد.', humanApproved: true },
      { id: 'log_seed_03', action: 'تصویب درخواست تغییر', entityType: 'ChangeRequest', entityId: 'CR-001', isAiAction: false, aiLevel: 'NONE', summary: 'درخواست تغییر CR-001 (مدل قیمت‌گذاری فصلی) توسط حامی پروژه تصویب گردید.', humanApproved: true },
      { id: 'log_seed_04', action: 'تأیید انسانی خروجی AI', entityType: 'Document', entityId: 'I2E-04-021-V1.0', isAiAction: true, aiLevel: 'AI-1', summary: 'پیش‌نویس ساختار اولیه سند معماری فنی (DOC-021) با کمک هوش مصنوعی تولید و پس از بازبینی کامل توسط مدیر فنی تصویب شد.', humanApproved: true },
      { id: 'log_seed_05', action: 'تصمیم دروازه G5', entityType: 'Gate', entityId: 'G5', isAiAction: false, aiLevel: 'NONE', summary: 'توجیه کسب‌وکار DOC-032 با بودجه مبنای ۱٬۵۰۰ میلیون تومان در کمیته راهبری تأیید شد.', humanApproved: true },
      { id: 'log_seed_06', action: 'ارسال سند برای بازبینی', entityType: 'Document', entityId: 'I2E-06-039-V1.1', isAiAction: false, aiLevel: 'NONE', summary: 'پروپوزال رسمی پروژه (DOC-039) در وضعیت Under Review جهت دفاعیه دروازه G6 ثبت شد.', humanApproved: true },
    ];
    for (const lg of sampleLogs) {
      batch.set(doc(db, 'projects', id, 'auditLogs', lg.id), {
        ownerId: uid,
        projectId: id,
        action: lg.action,
        entityType: lg.entityType,
        entityId: lg.entityId,
        actorName: actor,
        isAiAction: lg.isAiAction,
        aiLevel: lg.aiLevel,
        summary: lg.summary,
        humanApproved: lg.humanApproved,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return id;
  } catch (error) {
    try {
      await deleteDoc(doc(db, 'projects', id));
    } catch {
      // ignore cleanup failure
    }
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
