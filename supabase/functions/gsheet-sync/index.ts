// Supabase Edge Function: gsheet-sync
// Proxy aman untuk mengirim hasil ujian / sinkron siswa ke Google Apps Script
// tanpa mengekspos SYNC_TOKEN di browser (GitHub Pages).
//
// Environment Secrets wajib di Supabase Dashboard -> Edge Functions -> Secrets:
//   - GSHEET_WEBHOOK_URL : URL Apps Script Web App (/exec)
//   - GSHEET_SYNC_TOKEN  : Token rahasia yang sama dengan CONFIG.SYNC_TOKEN di apps-script/Code.gs
//   - ALLOWED_ORIGIN     : (opsional) mis. https://frizzmaker12.github.io

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') || '*';
const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonRes({ error: 'Method not allowed' }, 405);

  const webhookUrl = Deno.env.get('GSHEET_WEBHOOK_URL');
  const syncToken = Deno.env.get('GSHEET_SYNC_TOKEN');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');

  if (!webhookUrl || !syncToken || !supabaseUrl || !supabaseAnonKey) {
    return jsonRes({ error: 'Server secrets not configured' }, 500);
  }

  // 1. Verifikasi JWT user dari Supabase Auth
  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonRes({ error: 'Unauthorized' }, 401);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) return jsonRes({ error: 'Invalid session' }, 401);

  // 2. Cek role user di tabel profiles (source of truth di server)
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.status === 'disabled') {
    return jsonRes({ error: 'Account disabled' }, 403);
  }

  const isAdmin = profile.role === 'admin';

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonRes({ error: 'Invalid JSON body' }, 400);
  }

  const action = String(payload.action || '');

  // 3. Otorisasi berbasis aksi (jangan percaya email/role kiriman client)
  if (action === 'sync_users' || action === 'sync_results_bulk') {
    if (!isAdmin) return jsonRes({ error: 'Forbidden: admin only' }, 403);
  } else {
    // Pengiriman hasil ujian tunggal: paksa identitas sesuai JWT yang terverifikasi
    payload.email = user.email;
    payload.username = user.email;
    if (!payload.name) payload.name = profile.full_name || user.email;
  }

  // 4. Teruskan ke Google Apps Script dengan SYNC_TOKEN rahasia
  const forwardBody = { ...payload, token: syncToken };
  const gsRes = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(forwardBody),
  });

  const text = await gsRes.text();
  return new Response(text, {
    status: gsRes.ok ? 200 : 502,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
