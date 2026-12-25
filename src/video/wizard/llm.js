'use strict';

const util = require('../util');

function createProvider(options) {
  const opts = options || {};
  const baseUrl = String(opts.baseUrl || process.env.STICKSTUDIO_LLM_BASE_URL || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const apiKey = opts.apiKey !== undefined ? opts.apiKey : (process.env.STICKSTUDIO_LLM_API_KEY || process.env.OPENAI_API_KEY || '');
  const model = opts.model || process.env.STICKSTUDIO_LLM_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const fetchImpl = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const timeoutMs = opts.timeoutMs || 45000;
  const maxRetries = opts.maxRetries === undefined ? 2 : opts.maxRetries;
  const stats = { calls: 0, failures: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  function redact(text) {
    return String(text || '').replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***').replace(/Bearer\s+[A-Za-z0-9._-]+/g, 'Bearer ***').replace(/https?:\/\/[^\s"']+/g, (u) => u.replace(/\/\/[^/]+/, '//***'));
  }

  function extractJson(text) {
    const raw = String(text || '').trim();
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidates = [];
    if (fenced) candidates.push(fenced[1].trim());
    candidates.push(raw);
    const first = raw.indexOf('{');
    const last = raw.lastIndexOf('}');
    if (first !== -1 && last > first) candidates.push(raw.slice(first, last + 1));
    for (const c of candidates) {
      try { return { ok: true, value: JSON.parse(c), text: c }; } catch (e) { /* next */ }
    }
    return { ok: false, error: 'no_json_found', text: raw.slice(0, 500) };
  }

  async function once(payload) {
    if (!fetchImpl) throw new Error('llm: fetch is not available');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetchImpl(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, apiKey ? { Authorization: 'Bearer ' + apiKey } : {}),
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined
      });
      const bodyText = await response.text();
      if (!response.ok) {
        throw new Error('llm_http_' + response.status + ': ' + redact(bodyText).slice(0, 240));
      }
      let data;
      try { data = JSON.parse(bodyText); } catch (e) { throw new Error('llm_invalid_response_json'); }
      const content = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
      const usage = data.usage || {};
      stats.calls++;
      stats.promptTokens += usage.prompt_tokens || 0;
      stats.completionTokens += usage.completion_tokens || 0;
      stats.totalTokens += usage.total_tokens || 0;
      return { content, usage, model: data.model || model, id: data.id || null };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function complete(request) {
    const req = request || {};
    if (!fetchImpl) throw new Error('llm: fetch is not available');
    const messages = [];
    if (req.system) messages.push({ role: 'system', content: req.system });
    for (const m of req.messages || []) messages.push({ role: m.role || 'user', content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) });
    if (!messages.length) messages.push({ role: 'user', content: String(req.prompt || '') });
    const payload = {
      model: req.model || model,
      messages,
      temperature: req.temperature === undefined ? 0.2 : req.temperature,
      max_tokens: req.maxTokens || 4096
    };
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await once(payload);
        const parsed = extractJson(result.content);
        let validated = parsed.ok;
        let errors = [];
        if (parsed.ok && req.schema) {
          const schemaLib = require('../schema');
          const v = schemaLib.validateAgainst(req.schema, parsed.value, { root: req.schema });
          validated = v.length === 0;
          errors = v;
        }
        if (!parsed.ok) throw new Error('llm_json_parse_failed');
        return {
          ok: true,
          text: result.content,
          rawText: result.content,
          json: parsed.value,
          validated,
          errors,
          usage: result.usage,
          model: result.model,
          attempts: attempt + 1
        };
      } catch (error) {
        lastError = error;
        stats.failures++;
        if (attempt === maxRetries) break;
        await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
      }
    }
    const err = new Error('llm_failed: ' + redact(lastError && lastError.message));
    err.cause = lastError;
    throw err;
  }

  return {
    name: 'openai-compatible',
    model,
    baseUrl,
    complete,
    stats,
    configured: Boolean(apiKey),
    extractJson,
    redact,
    _fetch: fetchImpl,
    _baseUrl: baseUrl
  };
}

function providerFromEnv(options) {
  const opts = options || {};
  if (opts.provider === 'mock' || opts.mock || !(process.env.STICKSTUDIO_LLM_API_KEY || process.env.OPENAI_API_KEY)) {
    return require('./mock-provider').create(options);
  }
  return createProvider(opts);
}

module.exports = { createProvider, providerFromEnv, extractJson: (t) => createProvider({ fetchImpl: () => { throw new Error('noop'); } }).extractJson(t) };
