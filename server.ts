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
      const status = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
      res.status(status).json({ error: msg });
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
