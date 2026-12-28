import { isAuthed, json, bodyJson } from '../../_lib/auth.js';

const PROVIDERS = {
  openai: {
    env: 'OPENAI_API_KEY',
    defaultModel: 'gpt-4.1-mini',
    endpoint: 'https://api.openai.com/v1/chat/completions'
  },
  anthropic: {
    env: 'ANTHROPIC_API_KEY',
    defaultModel: 'claude-3-7-sonnet-latest',
    endpoint: 'https://api.anthropic.com/v1/messages'
  },
  google: {
    env: 'GOOGLE_API_KEY',
    defaultModel: 'gemini-3.5-flash-lite',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/'
  }
};

const corsHeaders = { 'X-Content-Type-Options': 'nosniff' };

export async function onRequestGet({ request, env }) {
  if (!await isAuthed(request, env.SESSION_SECRET || '')) return json({ error: '관리자 로그인이 필요합니다.' }, 401, corsHeaders);
  let usage = [];
  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`).run();
    const rows = await env.DB.prepare('SELECT provider, SUM(input_tokens) AS inputTokens, SUM(output_tokens) AS outputTokens, SUM(total_tokens) AS totalTokens, COUNT(*) AS requests FROM ai_usage GROUP BY provider').all();
    usage = rows.results || [];
  } catch (e) { console.error('AI usage summary failed', e); }
  return json({
    providers: Object.entries(PROVIDERS).map(([id, p]) => ({
      id, configured: Boolean(env[p.env]), defaultModel: p.defaultModel
    })),
    usage
  }, 200, corsHeaders);
}

export async function onRequestPost({ request, env }) {
  if (!await isAuthed(request, env.SESSION_SECRET || '')) return json({ error: '관리자 로그인이 필요합니다.' }, 401, corsHeaders);
  if (env.ALLOW_PAID_AI !== 'true') return json({ error: '일반 AI 채팅은 유료 사용 가능성이 있어 기본 비활성화되었습니다. 무료 AI 콘텐츠 스튜디오를 사용하세요.' }, 403, corsHeaders);
  if (!env.DB) return json({ error: 'D1 데이터베이스 바인딩이 필요합니다.' }, 503, corsHeaders);

  const body = await bodyJson(request);
  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) return json({ error: '대화 메시지를 입력해 주세요.' }, 400, corsHeaders);
  if (body.messages.length > 30) return json({ error: '한 번에 최대 30개 메시지만 보낼 수 있습니다.' }, 400, corsHeaders);

  const messages = body.messages.map(m => ({
    role: ['system','assistant','user'].includes(m?.role) ? m.role : 'user',
    content: typeof m?.content === 'string' ? m.content.slice(0, 12000) : ''
  })).filter(m => m.content.trim());
  if (!messages.length || messages.some(m => !m.content)) return json({ error: '메시지 형식이 올바르지 않습니다.' }, 400, corsHeaders);
  const requested = typeof body.provider === 'string' ? body.provider : 'auto';
  const ids = requested === 'auto' ? ['openai', 'anthropic', 'google'] : [requested];
  if (ids.some(id => !PROVIDERS[id])) return json({ error: '지원하지 않는 AI 공급자입니다.' }, 400, corsHeaders);

  const available = ids.filter(id => env[PROVIDERS[id].env]);
  if (!available.length) return json({ error: '선택한 공급자의 API 키가 서버에 설정되어 있지 않습니다. Cloudflare Secrets를 확인해 주세요.' }, 503, corsHeaders);

  const failures = [];
  for (const id of available) {
    const cfg = PROVIDERS[id];
    const model = (body.models && typeof body.models[id] === 'string' && body.models[id].trim())
      ? body.models[id].trim().slice(0, 100) : cfg.defaultModel;
    try {
      const result = await callProvider(id, env[cfg.env], model, messages);
      if (!result.text) throw new Error('모델이 빈 응답을 반환했습니다.');
      const usage = result.usage || {};
      try {
        await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_usage (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          provider TEXT NOT NULL,
          model TEXT NOT NULL,
          input_tokens INTEGER NOT NULL DEFAULT 0,
          output_tokens INTEGER NOT NULL DEFAULT 0,
          total_tokens INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`).run();
        await env.DB.prepare('INSERT INTO ai_usage(provider,model,input_tokens,output_tokens,total_tokens) VALUES(?,?,?,?,?)')
          .bind(id, model, usage.input || 0, usage.output || 0, usage.total || 0).run();
      } catch (e) { console.error('AI usage log failed', e); }
      return json({
        ok: true, provider: id, model, text: result.text,
        usage: { inputTokens: usage.input || 0, outputTokens: usage.output || 0, totalTokens: usage.total || 0 },
        fallbackUsed: requested === 'auto' && id !== available[0]
      }, 200, corsHeaders);
    } catch (e) {
      failures.push({ provider: id, message: String(e?.message || e).slice(0, 300) });
      if (requested !== 'auto') break;
    }
  }
  return json({ error: '연결된 AI 공급자에서 응답을 받지 못했습니다.', failures }, 502, corsHeaders);
}

async function callProvider(id, key, model, messages) {
  if (id === 'openai') {
    const response = await fetch(PROVIDERS.openai.endpoint, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, temperature: 0.4 })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || 'OpenAI 요청 실패 (' + response.status + ')');
    return {
      text: data.choices?.[0]?.message?.content || '',
      usage: { input: data.usage?.prompt_tokens || 0, output: data.usage?.completion_tokens || 0, total: data.usage?.total_tokens || 0 }
    };
  }
  if (id === 'anthropic') {
    const system = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
    const conversation = messages.filter(m => m.role !== 'system');
    const response = await fetch(PROVIDERS.anthropic.endpoint, {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 2048, ...(system ? { system } : {}), messages: conversation })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || 'Anthropic 요청 실패 (' + response.status + ')');
    return {
      text: (data.content || []).filter(x => x.type === 'text').map(x => x.text).join('\n'),
      usage: { input: data.usage?.input_tokens || 0, output: data.usage?.output_tokens || 0, total: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0) }
    };
  }
  const contents = messages.filter(m => m.role !== 'system').map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
  const systemInstruction = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n');
  const url = PROVIDERS.google.endpoint + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}), contents, generationConfig: { temperature: 0.4, maxOutputTokens: 2048 } })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error?.message || 'Google AI 요청 실패 (' + response.status + ')');
  const meta = data.usageMetadata || {};
  return {
    text: (data.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join(''),
    usage: { input: meta.promptTokenCount || 0, output: meta.candidatesTokenCount || 0, total: meta.totalTokenCount || 0 }
  };
}
