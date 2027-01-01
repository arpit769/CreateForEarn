import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

function verifySignature(rawBody: string, headerSig: string | null, secret: string): boolean {
  const sig = String(headerSig || '').trim().replace(/^sha256=/i, '').toLowerCase();
  if (!sig || !secret) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const secret = (process.env.BRANDEXPOSER_WEBHOOK_SECRET || '').trim();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!secret || !supabaseUrl || !serviceKey) {
    return Response.json({ error: 'Server webhook or Supabase env missing' }, { status: 503 });
  }

  const rawBody = await req.text();
  const sig = req.headers.get('x-brandexposer-signature');
  if (!verifySignature(rawBody, sig, secret)) {
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }

  const payload = JSON.parse(rawBody || '{}');
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase.from('brandexposer_orders').upsert(
    {
      request_id: payload.requestId,
      callback_url: payload.callbackUrl || null,
      client_email: payload.clientEmail || '',
      plan_id: payload.planId || 'free',
      discount_percent: Number(payload.discountPercent || 0),
      brand: payload.brand || {},
      post: payload.post || {},
      comment_mode: payload.commentMode || null,
      comment_text: payload.commentText || '',
      status: 'pending_approval',
      created_at: payload.createdAt || new Date().toISOString(),
    },
    { onConflict: 'request_id' }
  );

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ ok: true, requestId: payload.requestId });
}
