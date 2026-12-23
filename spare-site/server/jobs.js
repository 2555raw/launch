import { randomUUID } from 'node:crypto';
import { db, tx, addCredits } from './db.js';
import { byId, units, outputOf } from './catalog.js';
import { config } from './config.js';
import { figxiBalance } from './chain.js';
import * as fal from './fal.js';

const MAX_PROMPT = { image: 1000, video: 1000, voice: 5000 };
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_RUNNING = 3;
const GIVE_UP_MS = 30 * 60 * 1000;

const fail = code => Object.assign(new Error(code), { code });

// free outputs per UTC day for wallets holding enough $FIGXI
async function freeLeft(address, kind) {
  const limit = config.freePerDay[kind];
  if (!config.figxiToken || !limit) return { eligible: false };
  const held = await figxiBalance(address).catch(() => 0);
  if (held < config.holderMin) return { eligible: false, held };
  const r = await db().query(
    "select count(*)::int n from jobs where address = $1 and kind = $2 and free and status <> 'failed' and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'",
    [address, kind]
  );
  return { eligible: r.rows[0].n < limit, held, used: r.rows[0].n, limit };
}

export async function holderStatus(address) {
  if (!config.figxiToken) return null;
  const held = await figxiBalance(address).catch(() => null);
  const out = { held, min: config.holderMin, free: {} };
  for (const kind of Object.keys(config.freePerDay)) {
    const r = await db().query(
      "select count(*)::int n from jobs where address = $1 and kind = $2 and free and status <> 'failed' and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'",
      [address, kind]
    );
    out.free[kind] = { used: r.rows[0].n, limit: config.freePerDay[kind] };
  }
  return out;
}

export async function createJob(address, body) {
  const m = byId(body?.model);
  if (!m) throw fail('unknown_model');
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  let image = null;
  if (m.needsImage) {
    image = typeof body.image === 'string' ? body.image : '';
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) throw fail('need_image');
    if (Math.floor(image.length * 0.75) > MAX_IMAGE_BYTES) throw fail('image_too_large');
  } else {
    if (!prompt) throw fail('empty_prompt');
    if ([...prompt].length > MAX_PROMPT[m.kind]) throw fail('prompt_too_long');
  }
  const running = await db().query("select count(*)::int n from jobs where address = $1 and status in ('queued', 'running')", [address]);
  if (running.rows[0].n >= MAX_RUNNING) throw fail('too_many_running');

  const cost = Number((m.price * units(m, prompt)).toFixed(6));
  const free = (await freeLeft(address, m.kind)).eligible === true;
  const id = randomUUID();
  const input = m.input({ prompt, image });
  // what we keep of the request: the prompt, not the uploaded image
  const stored = { prompt: prompt || null, image: image ? 'uploaded' : null };

  await tx(async q => {
    await q.query('insert into jobs (id, address, model, kind, input, cost, free, status) values ($1, $2, $3, $4, $5, $6, $7, $8)',
      [id, address, m.id, m.kind, stored, free ? 0 : cost, free, 'queued']);
    if (!free) {
      const left = await addCredits(q, address, -cost, 'output', id);
      if (left === null) throw fail('insufficient_credits');
    }
  });

  try {
    const { statusUrl, responseUrl } = await fal.submit(m.fal, input);
    await db().query("update jobs set status = 'running', fal_status_url = $2, fal_response_url = $3, updated_at = now() where id = $1", [id, statusUrl, responseUrl]);
  } catch (e) {
    await finishFailed(id, 'provider_unavailable');
    throw fail('provider_unavailable');
  }
  return getJob(address, id);
}

// mark failed and give the credits back, once
async function finishFailed(id, error) {
  await tx(async q => {
    const r = await q.query("update jobs set status = 'failed', error = $2, updated_at = now() where id = $1 and status in ('queued', 'running') returning address, cost, free", [id, error]);
    const j = r.rows[0];
    if (j && !j.free && Number(j.cost) > 0) await addCredits(q, j.address, j.cost, 'refund', id);
  });
}

// advance one running job by asking fal.ai where it is
export async function progress(job) {
  if (!['queued', 'running'].includes(job.status) || !job.fal_status_url) return;
  if (Date.now() - new Date(job.created_at).getTime() > GIVE_UP_MS) return finishFailed(job.id, 'timeout');
  let st;
  try {
    st = await fal.status(job.fal_status_url);
  } catch (e) {
    if (e.status && e.status < 500 && e.status !== 429) return finishFailed(job.id, 'provider_error');
    return; // network trouble: try again on the next pass
  }
  if (st !== 'COMPLETED') return;
  let res;
  try {
    res = await fal.result(job.fal_response_url);
  } catch (e) {
    if (e.status && e.status < 500 && e.status !== 429) return finishFailed(job.id, e.status === 422 ? 'rejected' : 'provider_error');
    return;
  }
  const out = outputOf(job.kind, res);
  if (!out) return finishFailed(job.id, res?.has_nsfw_concepts?.[0] ? 'safety_filter' : 'no_output');
  if (res?.has_nsfw_concepts?.[0]) return finishFailed(job.id, 'safety_filter');
  await db().query("update jobs set status = 'done', output = $2, updated_at = now() where id = $1 and status in ('queued', 'running')", [job.id, out]);
}

const view = j => ({
  id: j.id, model: j.model, kind: j.kind, status: j.status, cost: Number(j.cost), free: j.free,
  prompt: j.input?.prompt || null, output: j.output || null, error: j.error || null, createdAt: j.created_at,
});

export async function getJob(address, id) {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) throw fail('not_found');
  const r = await db().query('select * from jobs where id = $1 and address = $2', [id, address]);
  if (!r.rows[0]) throw fail('not_found');
  let j = r.rows[0];
  if (['queued', 'running'].includes(j.status)) {
    await progress(j);
    j = (await db().query('select * from jobs where id = $1', [id])).rows[0];
  }
  return view(j);
}

export async function listJobs(address) {
  const r = await db().query('select * from jobs where address = $1 order by created_at desc limit 30', [address]);
  return r.rows.map(view);
}

// background pass, so jobs finish (or get refunded) even when nobody is watching
export function startSweeper() {
  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const r = await db().query("select * from jobs where status in ('queued', 'running') order by updated_at limit 20");
      for (const j of r.rows) await progress(j).catch(() => {});
    } catch {}
    busy = false;
  }, 10000).unref();
}
