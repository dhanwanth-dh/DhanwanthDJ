// Vercel function: POST /api/contact. Set FORMSPREE_URL in the Vercel project settings to receive messages.
// It only reports success when the message was really delivered; otherwise the page offers a ready-made email.
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  if (b.website) return res.status(200).json({ success: true }); // a bot filled in the hidden field

  const brief = {
    name: text(b.name, 120), email: text(b.email, 200), company: text(b.company, 200), budget: text(b.budget, 60),
    needs: Array.isArray(b.needs) ? b.needs.slice(0, 10).map((n: unknown) => text(n, 60)).join(', ') : '',
    message: text(b.message, 5000)
  };
  if (!brief.name || !brief.message || !/^\S+@\S+\.\S+$/.test(brief.email)) return res.status(400).json({ error: 'Name, a valid email and a message are needed.' });

  const url = process.env.FORMSPREE_URL;
  if (!url) return res.status(503).json({ error: 'FORMSPREE_URL is not set.' });
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(brief) });
    if (!r.ok) throw new Error(`Formspree answered ${r.status}`);
    return res.status(200).json({ success: true });
  } catch (e) {
    console.error('Contact form:', e);
    return res.status(502).json({ error: 'The message could not be delivered.' });
  }
}
