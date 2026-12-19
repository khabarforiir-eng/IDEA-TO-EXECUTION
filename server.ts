import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const AiAssistSchema = z.object({
  mode: z.enum([
    'draft_document',
    'analyze_problem',
    'generate_ideas',
    'design_hypotheses',
    'suggest_wbs',
    'risk_analysis',
    'gate_readiness',
    'general',
  ]),
  aiLevel: z.enum(['AI-1', 'AI-2', 'AI-3']).default('AI-1'),
  stageNumber: z.number().int().min(1).max(10).default(1),
  projectTitle: z.string().min(1).max(200),
  projectType: z.string().max(80).default('tech'),
  executionLevel: z.string().max(40).default('standard'),
  context: z.string().max(8000).default(''),
  userPrompt: z.string().min(2).max(4000),
  docTitle: z.string().max(200).optional(),
  docSections: z.array(z.string().max(120)).max(20).optional(),
});

const SYSTEM_BASE = `شما دستیار تحلیلی و تولیدی رسمی سامانه جامع I2E (متدولوژی I2E-MTH-001 نسخه 1.0) هستید.
قوانین حاکمیتی غیرقابل مذاکره (فصل ۷ سند I2E):
1. زبان پاسخ باید کاملاً فارسی، دقیق، حرفه‌ای، ساختاریافته و کاربردی باشد.
2. همیشه به‌صراحت «واقعیت»، «فرضیه»، «برآورد» و «پیشنهاد» را از یکدیگر تفکیک کنید.
3. هرگز داده، آمار، نتیجه مصاحبه یا عدد مالی جعلی را به‌عنوان واقعیت تحقیق یا نتیجه واقعی ارائه ندهید؛ اگر داده‌ای موجود نیست صریحاً علامت [نیازمند داده واقعی] بگذارید.
4. شما مرجع تصمیم‌گیری مستقل (AI-4) نیستید؛ درباره تصویب بودجه، تعهد حقوقی، تغییر قرارداد یا پذیرش نهایی فقط پیش‌نویس تحلیلی ارائه دهید و یادآور شوید که تصمیم نهایی نیازمند تأیید انسانی مجاز است.
5. پاسخ را با تیترهای روشن و بولت‌های کوتاه بنویسید تا مستقیم در مستندات پروژه قابل درج و بازبینی باشد.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'i2e-methodology-server' });
  });

  app.get('/api/ai/status', (_req, res) => {
    res.json({
      configured: Boolean(process.env.GEMINI_API_KEY),
      provider: 'Google Gemini (AI Studio)',
      model: 'gemini-helium',
      mode: 'server-side',
    });
  });

  app.post('/api/ai/assist', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'کلید API هوش مصنوعی در تنظیمات محیطی سرور پیکربندی نشده است.',
      });
      return;
    }

    const parsed = AiAssistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'ورودی درخواست نامعتبر است.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const data = parsed.data;
    const sectionsText =
      data.docSections && data.docSections.length > 0
        ? `\nساختار بخش‌های الزامی سند:\n${data.docSections.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
        : '';

    const modeDirectives: Record<string, string> = {
      draft_document: `مأموریت: تولید پیش‌نویس ساختاریافته سند «${data.docTitle || 'سند I2E'}» برای مرحله I2E-${String(data.stageNumber).padStart(2, '0')}.${sectionsText}`,
      analyze_problem: 'مأموریت: استخراج مسئله اصلی (بدون خلط با راه‌حل)، تحلیل علل ریشه‌ای (5 Whys)، شناسایی ذی‌نفعان و پیشنهاد سؤالات مصاحبه نیمه‌ساختاریافته.',
      generate_ideas: 'مأموریت: ایده‌پردازی واگرا (SCAMPER / ترکیب مفاهیم)، ارائه حداقل ۳ گزینه مفهومی متمایز همراه با ارزش پیشنهادی و فرضیات کلیدی هرکدام.',
      design_hypotheses: 'مأموریت: استخراج فرضیات پرریسک ایده و طراحی آزمون اعتبارسنجی (فرضیه، اهمیت، روش آزمون، داده لازم، معیار تأیید یا رد).',
      suggest_wbs: 'مأموریت: پیشنهاد ساختار شکست کار (WBS) خروجی‌محور با بسته‌های کاری مشخص، پیش‌نیازها، مدت تقریبی، خروجی و معیار پذیرش.',
      risk_analysis: 'مأموریت: شناسایی ریسک‌های کلیدی (فنی، مالی، حقوقی، عملیاتی، بازار)، برآورد احتمال (۱ تا ۵) و اثر (۱ تا ۵)، و پیشنهاد راهبرد پاسخ.',
      gate_readiness: 'مأموریت: بررسی کامل بودن پرونده برای عبور از دروازه تصمیم‌گیری مرحله فعلی، شناسایی کاستی‌ها و چک‌لیست اقدامات پیش از رأی انسانی.',
      general: 'مأموریت: تحلیل تخصصی پرسش کاربر در چارچوب متدولوژی I2E-MTH-001.',
    };

    const prompt = [
      `سطح اختیار AI: ${data.aiLevel} (تصمیم‌گیری مستقل مجاز نیست)`,
      `عنوان پروژه: ${data.projectTitle}`,
      `نوع پروژه: ${data.projectType} | سطح اجرا: ${data.executionLevel} | مرحله فعلی: I2E-${String(data.stageNumber).padStart(2, '0')}`,
      modeDirectives[data.mode],
      data.context ? `زمینه فعلی پروژه:\n${data.context}` : '',
      `درخواست کاربر:\n${data.userPrompt}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: SYSTEM_BASE,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      });

      const output = interaction.output_text?.trim();
      if (!output) {
        res.status(502).json({ error: 'پاسخی از مدل هوشمند دریافت نشد.' });
        return;
      }

      res.json({
        text: output,
        aiLevel: data.aiLevel,
        model: 'gemini-helium',
        generatedAt: new Date().toISOString(),
        disclaimer: 'این محتوا توسط دستیار هوشمند (غیرمستقل) تولید شده است و طبق اصل ۱۰ و فصل ۷ متدولوژی I2E نیازمند بازبینی و تأیید انسانی پیش از ثبت رسمی است.',
      });
    } catch (err) {
      console.error('Gemini AI error:', err);
      const msg = err instanceof Error ? err.message : 'خطا در ارتباط با سرویس هوش مصنوعی';
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('too_many_requests') || msg.includes('quota')) {
        res.status(429).json({
          error: 'سهمیه درخواست هوش مصنوعی موقتاً پر شده است. لطفاً چند لحظه بعد دوباره تلاش کنید یا کلید دارای سهمیه بالاتر را در Settings > Secrets بررسی نمایید.',
        });
        return;
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'کلید API متصل در Settings > Secrets معتبر نیست یا مجوز دسترسی ندارد.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  const DeepStageSchema = z.object({
    stageNumber: z.number().int().min(1).max(10),
    stageCode: z.string().max(20),
    stageTitle: z.string().min(1).max(200),
    stageGoal: z.string().max(800).default(''),
    primaryDocKey: z.string().max(20),
    primaryDocTitle: z.string().min(1).max(200),
    primaryDocSections: z.array(z.string().max(160)).max(20).default([]),
    projectTitle: z.string().min(1).max(200),
    projectType: z.string().max(80).default('tech'),
    executionLevel: z.string().max(40).default('standard'),
    problemStatement: z.string().max(4000).default(''),
    projectSummary: z.string().max(2000).default(''),
    userNotes: z.string().max(6000).default(''),
    previousContext: z.string().max(8000).default(''),
    enableWebSearch: z.boolean().default(true),
  });

  function extractCitations(interaction: { steps?: Array<Record<string, unknown>> }): Array<{ url: string; title: string }> {
    const seen = new Set<string>();
    const sources: Array<{ url: string; title: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step && step.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content as Array<Record<string, unknown>>) {
          if (block && block.type === 'text' && Array.isArray(block.annotations)) {
            for (const ann of block.annotations as Array<Record<string, unknown>>) {
              if (ann && ann.type === 'url_citation' && typeof ann.url === 'string' && ann.url && !seen.has(ann.url)) {
                seen.add(ann.url);
                sources.push({
                  url: ann.url,
                  title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : ann.url,
                });
              }
            }
          }
        }
      }
    }
    return sources.slice(0, 10);
  }

  app.post('/api/ai/deep-stage', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'کلید API هوش مصنوعی در تنظیمات محیطی سرور پیکربندی نشده است.',
      });
      return;
    }

    const parsed = DeepStageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'ورودی درخواست نامعتبر است.' });
      return;
    }

    const d = parsed.data;
    const sectionsText = d.primaryDocSections.length
      ? d.primaryDocSections.map((s, i) => `${i + 1}. ${s}`).join('\n')
      : '1. خلاصه تحلیلی\n2. یافته‌ها و شواهد\n3. پیشنهاد اجرایی و گام بعدی';

    const prompt = [
      `شما راهبر پژوهشی و اجرایی پروژه بر مبنای متدولوژی I2E-MTH-001 هستید.`,
      `هدف: تکمیل دقیق، کاربردی و خوانا برای مرحله ${d.stageNumber} از ۱۰ (${d.stageCode} — ${d.stageTitle}) تا کاربر فقط با ارائه ایده اولیه بتواند پروژه را گام‌به‌گام پیش ببرد.`,
      `سند اصلی این مرحله: ${d.primaryDocKey} — ${d.primaryDocTitle}`,
      `هدف مرحله: ${d.stageGoal}`,
      `عنوان پروژه/ایده: ${d.projectTitle}`,
      `نوع پروژه: ${d.projectType} | سطح اجرا: ${d.executionLevel}`,
      d.problemStatement ? `شرح اولیه ایده/مسئله: ${d.problemStatement}` : '',
      d.projectSummary ? `خلاصه پروژه: ${d.projectSummary}` : '',
      d.previousContext ? `خلاصه مراحل قبلی که تکمیل شده‌اند:\n${d.previousContext}` : '',
      d.userNotes.trim()
        ? `اطلاعات اختصاصی که کاربر در این مرحله داده است (اولویت بالا با این داده‌ها):\n${d.userNotes.trim()}`
        : `کاربر در این مرحله اطلاعات اختصاصی وارد نکرده است؛ لطفاً با جستجوی واقعی وب (اگر ابزار جستجو فعال است) و تحلیل عمیق، شکاف‌ها را پر کنید و هرجا داده داخلی سازمان لازم است صریحاً با [نیازمند داده واقعی] علامت بزنید.`,
      `ساختار خروجی (دقیقاً با تیترهای Markdown فارسی بنویس):`,
      sectionsText,
      `در انتهای متن حتماً این دو بخش کوتاه را اضافه کن:\n## جمع‌بندی واقعیت / فرضیه / برآورد\n(حداکثر ۴ بولت شفاف)\n## ۲ تا ۳ سؤال ساده برای دقیق‌تر شدن (اختیاری)\n(سؤالاتی که اگر کاربر پاسخ دهد این مرحله دقیق‌تر می‌شود)`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const callModel = async (withSearch: boolean) => {
      return ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: SYSTEM_BASE,
        ...(withSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
    };

    try {
      let interaction;
      let webSearchUsed = false;
      let searchNotice = '';

      if (d.enableWebSearch) {
        try {
          interaction = await callModel(true);
          webSearchUsed = true;
        } catch (searchErr) {
          const sm = searchErr instanceof Error ? searchErr.message : '';
          const isQuota =
            sm.includes('429') ||
            sm.includes('RESOURCE_EXHAUSTED') ||
            sm.includes('too_many_requests') ||
            sm.includes('quota');
          if (!isQuota) throw searchErr;
          // Graceful fallback without fabricating web citations
          interaction = await callModel(false);
          webSearchUsed = false;
          searchNotice =
            'جستجوی زنده وب به دلیل محدودیت سهمیه کلید موقتاً در دسترس نبود؛ این پیش‌نویس با تحلیل تخصصی مدل (بدون جستجوی زنده وب) تهیه شد.';
        }
      } else {
        interaction = await callModel(false);
      }

      const output = interaction.output_text?.trim();
      if (!output) {
        res.status(502).json({ error: 'پاسخی از مدل هوشمند دریافت نشد.' });
        return;
      }

      const sources = webSearchUsed
        ? extractCitations(interaction as unknown as { steps?: Array<Record<string, unknown>> })
        : [];

      res.json({
        text: output,
        sources,
        webSearchUsed,
        searchNotice,
        model: 'gemini-helium',
        generatedAt: new Date().toISOString(),
        disclaimer:
          'این پیش‌نویس با کمک هوش مصنوعی تولید شده است؛ پیش از تصویب رسمی در پروژه، صحت آمارها و بخش‌های [نیازمند داده واقعی] را بازبینی کنید.',
      });
    } catch (err) {
      console.error('Gemini deep-stage error:', err);
      const msg = err instanceof Error ? err.message : 'خطا در تحلیل هوشمند مرحله';
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('too_many_requests') || msg.includes('quota')) {
        res.status(429).json({
          error: 'سهمیه درخواست هوش مصنوعی موقتاً پر شده است. لطفاً کمی بعد دوباره تلاش کنید یا سهمیه کلید را در Settings > Secrets بررسی کنید.',
        });
        return;
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'کلید API متصل در Settings > Secrets معتبر نیست یا مجوز دسترسی ندارد.',
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`I2E server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
