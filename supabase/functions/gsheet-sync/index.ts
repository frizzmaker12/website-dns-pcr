// Supabase Edge Function: gsheet-sync
// Proxy aman untuk mengirim hasil ujian / sinkron siswa ke Google Apps Script
// tanpa mengekspos SYNC_TOKEN di browser (GitHub Pages).
//
// Environment Secrets wajib di Supabase Dashboard -> Edge Functions -> Secrets:
//   - GSHEET_WEBHOOK_URL : URL Apps Script Web App (/exec)
//   - GSHEET_SYNC_TOKEN  : Token rahasia yang sama dengan CONFIG.SYNC_TOKEN di apps-script/Code.gs
//   - ALLOWED_ORIGIN     : (opsional) mis. https://frizzmaker12.github.io

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGIN = (Deno.env.get('ALLOWED_ORIGIN') || 'https://frizzmaker12.github.io').replace(/\/+$/, '');
const ALLOWED_ACTIONS = new Set(['sync_result', 'sync_batch', 'sync_users', 'sync_results_bulk']);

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

function cleanStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : (val == null ? '' : String(val).trim());
  return (s || fallback).slice(0, maxLen);
}

function toFiniteInt(val: unknown, min: number, max: number): number | null {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  const r = Math.round(n);
  if (r < min || r > max) return null;
  return r;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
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

  // 2. Cek role & status user di tabel profiles (source of truth di server)
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, name, status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.status !== 'active') {
    return jsonRes({ error: 'Account disabled' }, 403);
  }

  const isAdmin = profile.role === 'admin';

  // 3. Parse & validasi body JSON
  let payload: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!isPlainObject(parsed)) return jsonRes({ error: 'Invalid JSON object' }, 400);
    payload = parsed;
  } catch {
    return jsonRes({ error: 'Invalid JSON body' }, 400);
  }

  const action = cleanStr(payload.action, 40);
  if (!ALLOWED_ACTIONS.has(action)) {
    return jsonRes({ error: 'Unsupported action' }, 400);
  }

  let forwardBody: Record<string, unknown>;

  // 4. Otorisasi & sanitasi berbasis aksi
  if (action === 'sync_batch' || action === 'sync_users' || action === 'sync_results_bulk') {
    if (!isAdmin) return jsonRes({ error: 'Forbidden: admin only' }, 403);
    forwardBody = { ...payload, action, token: syncToken };
  } else {
    // action === 'sync_result'
    const rawRec = payload.record;
    if (!isPlainObject(rawRec)) {
      return jsonRes({ error: 'Missing or invalid record object' }, 400);
    }

    const total = toFiniteInt(rawRec.total, 1, 500);
    const correct = total !== null ? toFiniteInt(rawRec.correct, 0, total) : null;
    const durationSec = toFiniteInt(rawRec.durationSec ?? 0, 0, 86400);
    const violations = toFiniteInt(rawRec.violations ?? 0, 0, 1000);

    if (total === null || correct === null || durationSec === null || violations === null) {
      return jsonRes({ error: 'Invalid numeric exam metrics' }, 400);
    }

    const expectedPct = Math.round((correct / total) * 100);
    const computedStatus = expectedPct < 50 ? 'Penalty (<50%)' : (expectedPct >= 65 ? 'Lulus' : 'Belum Lulus');
    const verifiedName = cleanStr(profile.name || user.email, 120, 'Siswa');
    const verifiedEmail = cleanStr(user.email, 160);
    const finishedAtRaw = cleanStr(rawRec.finishedAt, 40, new Date().toISOString());
    const finishedAt = Number.isNaN(Date.parse(finishedAtRaw)) ? new Date().toISOString() : finishedAtRaw;
    const rawResultId = cleanStr(rawRec.resultId || rawRec.id, 100, '');

    const sanitizedRecord: Record<string, unknown> = {
      // Allowlist eksplisit + identitas dipaksa dari JWT & profil Supabase (anti-spoofing & anti-mass-assignment)
      ...(rawResultId ? { resultId: rawResultId, id: rawResultId } : {}),
      email: verifiedEmail,
      username: verifiedEmail,
      name: verifiedName,
      role: isAdmin ? 'admin' : 'student',
      category: cleanStr(rawRec.category, 40, 'UMUM'),
      mode: cleanStr(rawRec.mode, 30, 'Ujian'),
      part: cleanStr(rawRec.part, 120, '-'),
      correct,
      total,
      scorePct: expectedPct,
      durationSec,
      violations,
      status: computedStatus,
      finishedAt,
    };

    forwardBody = {
      action: 'sync_result',
      email: verifiedEmail,
      username: verifiedEmail,
      name: verifiedName,
      record: sanitizedRecord,
      token: syncToken,
    };
  }

  // 5. Teruskan ke Google Apps Script dengan SYNC_TOKEN rahasia
  try {
    const gsRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(forwardBody),
      signal: AbortSignal.timeout(15000),
    });

    const text = await gsRes.text();
    return new Response(text, {
      status: gsRes.ok ? 200 : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return jsonRes({ error: `Webhook request failed: ${(err as Error)?.message || 'unknown'}` }, 502);
  }
});
