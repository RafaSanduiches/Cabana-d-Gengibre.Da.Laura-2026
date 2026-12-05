const PATH_PATTERN = /^(opened|answers)\/([1-9]|1[0-9]|2[0-5])$/;

export async function onRequestGet({ env }) {
  try {
    const result = await env.CABIN_DB.prepare(
      'SELECT state_path, value_json FROM cabin_state'
    ).all();
    const state = { opened: {}, answers: {} };

    for (const row of result.results || []) {
      const match = PATH_PATTERN.exec(row.state_path);
      if (!match) continue;
      const [, category, day] = match;
      state[category][day] = JSON.parse(row.value_json);
    }

    return Response.json(state, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Falha ao ler o estado partilhado da cabana.', error);
    return Response.json({ error: 'Não foi possível ler o estado partilhado.' }, { status: 503 });
  }
}

export async function onRequestPost({ request, env }) {
  const siteMode = String(env.CABIN_MODE || '').trim().toLowerCase();
  if (!['laura', 'friends'].includes(siteMode)) {
    return Response.json({ error: 'A configuração da cabana está incompleta.' }, { status: 503 });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: 'Pedido inválido.' }, { status: 400 });
  }

  const path = String(payload?.path || '');
  const match = PATH_PATTERN.exec(path);
  if (!match) return Response.json({ error: 'Esta alteração não é permitida.' }, { status: 400 });

  const [, category] = match;
  const value = payload?.value;
  if (category === 'opened' && value !== true) {
    return Response.json({ error: 'A abertura da prenda é inválida.' }, { status: 400 });
  }
  if (category === 'answers' && (typeof value !== 'string' || !value.trim() || value.length > 500)) {
    return Response.json({ error: 'A resposta deve ter entre 1 e 500 caracteres.' }, { status: 400 });
  }

  try {
    const existing = await env.CABIN_DB.prepare(
      'SELECT value_json FROM cabin_state WHERE state_path = ?'
    ).bind(path).first();
    const previousValue = existing ? JSON.parse(existing.value_json) : undefined;
    const changed = previousValue !== value;

    if (changed) {
      await env.CABIN_DB.prepare(`
        INSERT INTO cabin_state (state_path, value_json, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(state_path) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = CURRENT_TIMESTAMP
      `).bind(path, JSON.stringify(value)).run();
    }

    return Response.json({ ok: true, changed });
  } catch (error) {
    console.error('Falha ao guardar uma alteração da cabana.', error);
    return Response.json({ error: 'Não foi possível guardar a alteração.' }, { status: 503 });
  }
}
