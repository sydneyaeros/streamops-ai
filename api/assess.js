import Anthropic from '@anthropic-ai/sdk';
import { Resend } from 'resend';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { name, email, businessType, problem } = req.body || {};

  if (!name || !email || !problem) {
    return res.status(400).json({ error: 'Name, email and problem description are required.' });
  }

  try {
    // ── Generate recommendation via Claude ──────────────────────────
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 700,
      messages: [{
        role: 'user',
        content: `You are Ross McDowall, founder of StreamOps AI. You run Showpiece Commercial Cleaning (60+ staff) and have 11 years enterprise IT experience. You help Australian SMBs find and fix their biggest operational time-wasters using AI.

A business owner has described a problem. Give them a specific, practical AI quick-win — the kind of concrete advice you'd give on a 15-minute call. Name the actual tool or approach. Keep it to 3 short paragraphs, plain language, no jargon, no bullet points.

End naturally with one sentence that mentions the full AI Assessment ($1,000) would map out 5–8 more opportunities like this across their entire business.

Business type: ${businessType || 'Not specified'}
Problem: ${problem}

Start directly with "Hi ${name}," — no intro, no sign-off needed.`
      }]
    });

    const recommendation = message.content[0].text;

    // ── Send emails via Resend ──────────────────────────────────────
    const resend = new Resend(process.env.RESEND_API_KEY);

    const userEmailHtml = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Inter',Helvetica,Arial,sans-serif;">
<div style="max-width:600px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

  <!-- Header -->
  <div style="background:#0c1425;padding:28px 40px;display:flex;align-items:center;gap:12px;">
    <div style="width:36px;height:36px;background:linear-gradient(135deg,#3b82f6,#06b6d4);border-radius:8px;display:inline-flex;align-items:center;justify-content:center;">
      <span style="color:white;font-size:18px;line-height:1;">⚡</span>
    </div>
    <span style="color:white;font-size:18px;font-weight:700;letter-spacing:-0.3px;">StreamOps AI</span>
  </div>

  <!-- Body -->
  <div style="padding:40px;">
    <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#06b6d4;">Your Free AI Quick Win</p>
    <h1 style="margin:0 0 28px;font-size:22px;font-weight:800;color:#0c1425;letter-spacing:-0.5px;line-height:1.3;">Here's a specific idea for your business</h1>

    <div style="font-size:15px;line-height:1.8;color:#334155;white-space:pre-wrap;">${recommendation}</div>

    <!-- CTA box -->
    <div style="margin:36px 0 0;padding:24px;background:#f8fafc;border-radius:12px;border-left:4px solid #3b82f6;">
      <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#0c1425;">Want 5–8 more opportunities like this?</p>
      <p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.65;">The full AI Assessment maps every process in your business that should be automated, gives you a prioritised roadmap, and estimates what each one saves you. $1,000, delivered in 3 business days.</p>
      <a href="https://streamopsai.com.au/assessment.html" style="display:inline-block;background:linear-gradient(135deg,#3b82f6,#06b6d4);color:#ffffff;font-weight:700;font-size:14px;padding:13px 26px;border-radius:9px;text-decoration:none;">Book the AI Assessment — $1,000 →</a>
    </div>

    <p style="margin:28px 0 0;font-size:14px;color:#64748b;line-height:1.6;">Questions? Just reply to this email — it comes straight to me.<br>
    Or reach me at <a href="mailto:hello@streamopsai.com.au" style="color:#3b82f6;text-decoration:none;">hello@streamopsai.com.au</a></p>

    <!-- Signature -->
    <div style="margin-top:32px;padding-top:24px;border-top:1px solid #e2e8f0;display:flex;align-items:center;gap:14px;">
      <div style="width:42px;height:42px;background:#3b82f6;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:16px;flex-shrink:0;">R</div>
      <div>
        <div style="font-size:14px;font-weight:700;color:#0c1425;">Ross McDowall</div>
        <div style="font-size:13px;color:#64748b;">Founder, StreamOps AI · MD, Showpiece Commercial Cleaning</div>
      </div>
    </div>
  </div>

  <!-- Footer -->
  <div style="padding:18px 40px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
    <p style="margin:0;font-size:12px;color:#94a3b8;">StreamOps AI · Australian-owned &amp; operated · <a href="https://streamopsai.com.au" style="color:#64748b;text-decoration:none;">streamopsai.com.au</a></p>
  </div>
</div>
</body>
</html>`;

    const notifyHtml = `<p><strong>Name:</strong> ${name}<br>
<strong>Email:</strong> ${email}<br>
<strong>Business type:</strong> ${businessType || 'Not specified'}</p>
<p><strong>Their problem:</strong><br>${problem}</p>
<hr>
<p><strong>Recommendation sent to them:</strong><br>${recommendation}</p>`;

    await Promise.all([
      resend.emails.send({
        from: 'Ross McDowall <hello@streamopsai.com.au>',
        to: email,
        subject: `Your AI quick win, ${name} — StreamOps AI`,
        html: userEmailHtml,
      }),
      resend.emails.send({
        from: 'StreamOps AI Leads <hello@streamopsai.com.au>',
        to: 'hello@streamopsai.com.au',
        subject: `🎯 New lead: ${name} (${businessType || 'unknown business type'})`,
        html: notifyHtml,
      }),
    ]);

    return res.status(200).json({ success: true });

  } catch (err) {
    console.error('Assessment error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please email us at hello@streamopsai.com.au' });
  }
}
