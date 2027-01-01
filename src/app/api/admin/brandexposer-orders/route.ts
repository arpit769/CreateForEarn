import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getCurrentUserProfileSlim } from '@/actions/users';

async function requireCfeAdmin() {
  const profile = await getCurrentUserProfileSlim();
  if (!profile || profile.role !== 'admin') return null;
  return profile;
}

function getAdminDb() {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing');
  }
  return createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET() {
  const admin = await requireCfeAdmin();
  if (!admin) return Response.json({ error: 'Admin access required' }, { status: 403 });

  const supabase = getAdminDb();
  const { data, error } = await supabase
    .from('brandexposer_orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ orders: data || [] });
}

export async function POST(req: Request) {
  const admin = await requireCfeAdmin();
  if (!admin) return Response.json({ error: 'Admin access required' }, { status: 403 });

  const body = await req.json();
  const requestId = String(body.requestId || '').trim();
  const status = String(body.status || 'published').trim();
  const publishedUrl = body.publishedUrl ? String(body.publishedUrl).trim() : null;
  const note = String(body.note || '').trim();

  if (!requestId) {
    return Response.json({ error: 'requestId is required' }, { status: 400 });
  }

  const supabase = getAdminDb();
  const { data: order, error } = await supabase
    .from('brandexposer_orders')
    .update({ status, published_url: publishedUrl, admin_note: note })
    .eq('request_id', requestId)
    .select()
    .single();

  if (error || !order) {
    return Response.json({ error: error?.message || 'Order not found' }, { status: 404 });
  }

  if (order.callback_url) {
    const secret = (process.env.BRANDEXPOSER_WEBHOOK_SECRET || '').trim();
    const cbBody = JSON.stringify({ requestId, status, publishedUrl, note });
    const sig = createHmac('sha256', secret).update(cbBody).digest('hex');

    const cbRes = await fetch(order.callback_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BrandExposer-Signature': sig,
      },
      body: cbBody,
    });

    if (!cbRes.ok) {
      return Response.json({ error: `BE callback HTTP ${cbRes.status}` }, { status: 502 });
    }
  }

  return Response.json({ ok: true, order });
}
