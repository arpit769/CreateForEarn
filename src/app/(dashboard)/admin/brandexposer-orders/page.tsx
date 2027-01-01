'use client';

import { useEffect, useState } from 'react';

type BeOrder = {
  id: string;
  request_id: string;
  client_email: string;
  plan_id: string;
  discount_percent: number;
  brand: { name?: string; website?: string; description?: string };
  post: { platform?: string; title?: string; url?: string; subreddit?: string };
  comment_mode: string | null;
  comment_text: string | null;
  status: string;
  published_url: string | null;
  admin_note: string | null;
  created_at: string;
};

const PLATFORM_COLORS: Record<string, string> = {
  reddit: '#ff4500',
  youtube: '#dc2626',
  x: '#64748b',
  instagram: '#db2777',
  facebook: '#2563eb',
  quora: '#b92b27',
  linkedin: '#0284c7',
};

function detectDarkTheme(): boolean {
  if (typeof window === 'undefined') return false;
  const html = document.documentElement;
  const body = document.body;
  if (
    html.classList.contains('dark') ||
    body.classList.contains('dark') ||
    html.dataset.theme === 'dark' ||
    body.dataset.theme === 'dark'
  ) {
    return true;
  }
  const bg = getComputedStyle(body).backgroundColor || getComputedStyle(html).backgroundColor;
  const m = bg.match(/\d+/g);
  if (m && m.length >= 3) {
    const lum = (Number(m[0]) * 299 + Number(m[1]) * 587 + Number(m[2]) * 114) / 1000;
    return lum < 128;
  }
  return false;
}

function getStatusStyle(status: string, dark: boolean) {
  if (status === 'published') {
    return {
      bg: dark ? 'rgba(16, 185, 129, 0.14)' : '#ecfdf5',
      border: dark ? 'rgba(16, 185, 129, 0.35)' : '#a7f3d0',
      color: dark ? '#34d399' : '#059669',
    };
  }
  if (status === 'rejected') {
    return {
      bg: dark ? 'rgba(239, 68, 68, 0.14)' : '#fef2f2',
      border: dark ? 'rgba(239, 68, 68, 0.35)' : '#fecaca',
      color: dark ? '#f87171' : '#dc2626',
    };
  }
  return {
    bg: dark ? 'rgba(245, 158, 11, 0.14)' : '#fffbeb',
    border: dark ? 'rgba(245, 158, 11, 0.35)' : '#fde68a',
    color: dark ? '#fbbf24' : '#d97706',
  };
}

export default function BrandExposerOrdersPage() {
  const [dark, setDark] = useState(false);
  const [orders, setOrders] = useState<BeOrder[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending_approval' | 'published' | 'rejected'>('all');
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const sync = () => setDark(detectDarkTheme());
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true });
    obs.observe(document.body, { attributes: true });
    return () => obs.disconnect();
  }, []);

  async function loadOrders() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/brandexposer-orders');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load orders');
      setOrders(data.orders || []);
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function handleAction(requestId: string, status: 'published' | 'rejected') {
    setBusyId(requestId);
    setToast(null);
    try {
      const res = await fetch('/api/admin/brandexposer-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          status,
          publishedUrl: urls[requestId] || undefined,
          note: notes[requestId] || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setToast({ type: 'ok', text: `Order marked "${status}" and synced back to BrandExposer.` });
      await loadOrders();
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Update failed' });
    } finally {
      setBusyId(null);
    }
  }

  const t = dark
    ? {
        ink: '#f4f4f5',
        muted: '#a1a1aa',
        subtle: '#71717a',
        card: '#111114',
        cardAlt: '#09090b',
        border: 'rgba(255,255,255,0.1)',
        inputBorder: 'rgba(255,255,255,0.16)',
        btnBg: '#18181b',
        btnText: '#f4f4f5',
        accent: '#34d399',
        accentBg: 'rgba(16, 185, 129, 0.14)',
        accentBorder: 'rgba(52, 211, 153, 0.45)',
        pillBg: 'rgba(255,255,255,0.06)',
        pillText: '#d4d4d8',
        shadow: 'none',
      }
    : {
        ink: '#0f172a',
        muted: '#475569',
        subtle: '#64748b',
        card: '#ffffff',
        cardAlt: '#f8fafc',
        border: '#e2e8f0',
        inputBorder: '#cbd5e1',
        btnBg: '#ffffff',
        btnText: '#0f172a',
        accent: '#059669',
        accentBg: '#ecfdf5',
        accentBorder: '#a7f3d0',
        pillBg: '#f1f5f9',
        pillText: '#334155',
        shadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
      };

  const pendingCount = orders.filter((o) => o.status === 'pending_approval').length;
  const publishedCount = orders.filter((o) => o.status === 'published').length;
  const rejectedCount = orders.filter((o) => o.status === 'rejected').length;
  const filtered = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  return (
    <div style={{ padding: '28px 32px', maxWidth: '1120px', margin: '0 auto', color: t.ink, display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: t.accent, marginBottom: '6px' }}>
            BrandExposer Integration
          </div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, letterSpacing: '-0.02em', color: t.ink }}>
            Incoming Comment Orders
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: '13.5px', color: t.muted }}>
            Review drafts from BrandExposer, publish on target platforms, and paste the live comment URL to notify the client.
          </p>
        </div>
        <button type="button" onClick={loadOrders} style={{ padding: '9px 18px', borderRadius: '10px', border: `1px solid ${t.border}`, background: t.btnBg, color: t.btnText, fontSize: '13px', fontWeight: 600, cursor: 'pointer', boxShadow: t.shadow }}>
          ↻ Refresh
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
        {[
          { label: 'Total Orders', value: orders.length, accent: t.ink },
          { label: 'Pending Approval', value: pendingCount, accent: dark ? '#fbbf24' : '#d97706' },
          { label: 'Published', value: publishedCount, accent: t.accent },
          { label: 'Rejected', value: rejectedCount, accent: dark ? '#f87171' : '#dc2626' },
        ].map((stat) => (
          <div key={stat.label} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: '14px', padding: '16px 18px', boxShadow: t.shadow }}>
            <div style={{ fontSize: '12px', color: t.muted, fontWeight: 500 }}>{stat.label}</div>
            <div style={{ fontSize: '26px', fontWeight: 700, color: stat.accent, marginTop: '4px' }}>{stat.value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {([['all', 'All Orders'], ['pending_approval', 'Pending'], ['published', 'Published'], ['rejected', 'Rejected']] as const).map(([key, label]) => {
          const active = filter === key;
          return (
            <button key={key} type="button" onClick={() => setFilter(key)} style={{ padding: '7px 14px', borderRadius: '999px', border: `1px solid ${active ? t.accentBorder : t.border}`, background: active ? t.accentBg : t.card, color: active ? t.accent : t.muted, fontSize: '12.5px', fontWeight: 600, cursor: 'pointer', boxShadow: t.shadow }}>
              {label}
            </button>
          );
        })}
      </div>

      {toast ? (
        <div style={{ padding: '12px 16px', borderRadius: '10px', border: toast.type === 'ok' ? `1px solid ${t.accentBorder}` : '1px solid rgba(239,68,68,0.4)', background: toast.type === 'ok' ? t.accentBg : 'rgba(239,68,68,0.1)', color: toast.type === 'ok' ? t.accent : dark ? '#fca5a5' : '#dc2626', fontSize: '13px', fontWeight: 500 }}>
          {toast.text}
        </div>
      ) : null}

      {loading ? (
        <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: '14px', padding: '32px', textAlign: 'center', color: t.muted, fontSize: '14px', boxShadow: t.shadow }}>
          Loading BrandExposer orders...
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ background: t.card, border: `1px dashed ${t.inputBorder}`, borderRadius: '16px', padding: '44px 24px', textAlign: 'center', boxShadow: t.shadow }}>
          <div style={{ fontSize: '16px', fontWeight: 600, color: t.ink, marginBottom: '6px' }}>
            No {filter === 'all' ? 'BrandExposer' : filter.replace('_', ' ')} orders yet
          </div>
          <p style={{ margin: 0, fontSize: '13px', color: t.subtle }}>
            Webhook listener is ready at <code>/api/webhooks/brandexposer</code>. New client orders from BrandExposer will appear here automatically.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {filtered.map((o) => {
            const st = getStatusStyle(o.status, dark);
            const platform = (o.post?.platform || 'social').toLowerCase();
            const pColor = PLATFORM_COLORS[platform] || t.muted;
            return (
              <div key={o.id} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: '16px', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: t.shadow }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '999px', background: t.pillBg, border: `1px solid ${t.border}`, color: pColor, fontSize: '11.5px', fontWeight: 700, textTransform: 'uppercase' }}>{platform}</span>
                    <span style={{ fontSize: '14.5px', fontWeight: 700, color: t.ink }}>{o.brand?.name || 'Brand'}</span>
                    <span style={{ fontSize: '12.5px', color: t.subtle }}>{o.client_email}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '999px', background: t.pillBg, border: `1px solid ${t.border}`, color: t.pillText, fontSize: '11.5px', fontWeight: 600 }}>
                      {o.plan_id.toUpperCase()} · {o.discount_percent}% BE discount
                    </span>
                    <span style={{ padding: '4px 11px', borderRadius: '999px', background: st.bg, border: `1px solid ${st.border}`, color: st.color, fontSize: '11.5px', fontWeight: 700 }}>{o.status}</span>
                  </div>
                </div>
                {o.post?.url ? (
                  <a href={o.post.url} target="_blank" rel="noopener noreferrer" style={{ color: t.ink, fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}>
                    {o.post.title || o.post.url} <span style={{ color: t.accent }}>↗</span>
                  </a>
                ) : null}
                <div style={{ background: t.cardAlt, border: `1px solid ${t.border}`, borderRadius: '10px', padding: '12px 14px', fontSize: '13.5px', lineHeight: 1.55, color: t.ink }}>
                  {o.comment_text ? o.comment_text : <em style={{ color: t.subtle }}>Left blank — CFE team to write transparent brand-disclosed reply.</em>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                  <input type="url" placeholder="Published comment URL (https://...)" value={urls[o.request_id] ?? o.published_url ?? ''} onChange={(e) => setUrls((prev) => ({ ...prev, [o.request_id]: e.target.value }))} style={{ padding: '10px 12px', borderRadius: '9px', border: `1px solid ${t.inputBorder}`, background: t.cardAlt, color: t.ink, fontSize: '13px' }} />
                  <input type="text" placeholder="Optional admin note for client" value={notes[o.request_id] ?? o.admin_note ?? ''} onChange={(e) => setNotes((prev) => ({ ...prev, [o.request_id]: e.target.value }))} style={{ padding: '10px 12px', borderRadius: '9px', border: `1px solid ${t.inputBorder}`, background: t.cardAlt, color: t.ink, fontSize: '13px' }} />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                  <button type="button" disabled={busyId === o.request_id} onClick={() => handleAction(o.request_id, 'published')} style={{ padding: '9px 18px', borderRadius: '9px', border: 'none', background: '#10b981', color: '#ffffff', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                    {busyId === o.request_id ? 'Updating...' : '✓ Approve & Mark Published'}
                  </button>
                  <button type="button" disabled={busyId === o.request_id} onClick={() => handleAction(o.request_id, 'rejected')} style={{ padding: '9px 16px', borderRadius: '9px', border: dark ? '1px solid rgba(239,68,68,0.35)' : '1px solid #fecaca', background: dark ? 'rgba(239,68,68,0.1)' : '#fef2f2', color: dark ? '#f87171' : '#dc2626', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                    Reject
                  </button>
                  {o.published_url ? (
                    <a href={o.published_url} target="_blank" rel="noopener noreferrer" style={{ marginLeft: 'auto', fontSize: '12.5px', color: t.accent, textDecoration: 'underline' }}>Live comment link ↗</a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
