'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const util = require('./util');

const MAX_BYTES = 10 * 1024 * 1024;
const MIME_EXT = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp',
  'image/gif': 'gif', 'image/bmp': 'bmp', 'image/svg+xml': 'svg'
};
const EXT_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml' };

function isPrivateHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host === 'localhost.localdomain' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host === '0.0.0.0' || host === '::' || host === '::1' || host === '127.0.0.1') return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^fc[0-9a-f]{2}:|^fd[0-9a-f]{2}:|^fe80:/i.test(host)) return true;
  return false;
}

function validateRemoteUrl(raw) {
  let url;
  try { url = new URL(String(raw || '')); } catch (e) { return { ok: false, error: 'invalid_url' }; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, error: 'unsupported_protocol' };
  if (isPrivateHost(url.hostname)) return { ok: false, error: 'private_host_blocked' };
  return { ok: true, url: url.toString() };
}

function sniffMime(buffer) {
  if (!buffer || !buffer.length) return null;
  if (buffer.length >= 8 && buffer.slice(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.slice(0, 6).toString('ascii'))) return 'image/gif';
  if (buffer.length >= 12 && buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) return 'image/bmp';
  const head = buffer.slice(0, 1024).toString('utf8').trim().toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml';
  return null;
}

function sanitizeSvg(text) {
  let svg = String(text || '');
  // strip dangerous elements and attributes; keep basic vector primitives
  svg = svg.replace(/<\s*(script|style|foreignObject|iframe|embed|object|link|meta|image|use)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  svg = svg.replace(/<\s*(script|style|foreignObject|iframe|embed|object|link|meta)\b[^>]*\/?>/gi, '');
  svg = svg.replace(/\s+on[a-zA-Z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g, '');
  svg = svg.replace(/\s+(href|xlink:href)\s*=\s*("(?:javascript:|https?:|\/\/|data:(?!image\/)[^"]*)"|'(?:javascript:|https?:|\/\/|data:(?!image\/)[^']*)')/gi, '');
  svg = svg.replace(/javascript:/gi, '');
  svg = svg.replace(/url\(\s*(['"]?)(?:https?:|\/\/|javascript:)[^)]*\)/gi, 'none');
  svg = svg.replace(/<!\s*ENTITY[\s\S]*?>/gi, '');
  if (svg.length > 400000) svg = svg.slice(0, 400000) + '</svg>';
  return svg;
}

async function downloadBuffer(rawUrl, options) {
  const opts = options || {};
  const check = validateRemoteUrl(rawUrl);
  if (!check.ok) return { ok: false, error: check.error };
  if (typeof fetch !== 'function') return { ok: false, error: 'fetch_unavailable' };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), opts.timeoutMs || 15000) : null;
  try {
    const res = await fetch(check.url, {
      redirect: 'follow',
      signal: controller ? controller.signal : undefined,
      headers: { 'User-Agent': 'StickStudio/2.0 (+https://github.com/The-Omid/StickStudio)', Accept: 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/*;q=0.8,*/*;q=0.2' }
    });
    if (res.url && !validateRemoteUrl(res.url).ok) return { ok: false, error: 'redirect_to_blocked_host' };
    if (!res.ok) return { ok: false, error: 'http_' + res.status };
    const lenHeader = Number(res.headers.get('content-length') || 0);
    const maxBytes = opts.maxBytes || MAX_BYTES;
    if (lenHeader && lenHeader > maxBytes) return { ok: false, error: 'asset_too_large', bytes: lenHeader };
    let buffer;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) { try { await reader.cancel(); } catch (e) { /* ignore */ } return { ok: false, error: 'asset_too_large', bytes: total }; }
        chunks.push(Buffer.from(value));
      }
      buffer = Buffer.concat(chunks);
    } else {
      buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > maxBytes) return { ok: false, error: 'asset_too_large', bytes: buffer.length };
    }
    const mime = sniffMime(buffer);
    if (!mime) return { ok: false, error: 'unsupported_asset_type' };
    return { ok: true, buffer, mime, url: res.url || check.url, contentType: res.headers.get('content-type') || null };
  } catch (error) {
    return { ok: false, error: error && error.name === 'AbortError' ? 'timeout' : String(error.message || error) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function searchAssets(query, options) {
  const opts = options || {};
  const q = String(query || '').trim();
  if (!q) return { ok: false, error: 'query_required', results: [] };
  if (typeof fetch !== 'function') return { ok: false, error: 'fetch_unavailable', offline: true, results: [] };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), opts.timeoutMs || 12000) : null;
  try {
    const url = 'https://api.openverse.org/v1/images/?q=' + encodeURIComponent(q) + '&page_size=' + Math.max(1, Math.min(12, opts.limit || 6)) + '&mature=false';
    const res = await fetch(url, { signal: controller ? controller.signal : undefined, headers: { 'User-Agent': 'StickStudio/2.0', Accept: 'application/json' } });
    if (!res.ok) return { ok: false, error: 'http_' + res.status, results: [] };
    const data = await res.json();
    const results = (data.results || []).map((r) => ({
      title: r.title || null, url: r.url || null, thumbnail: r.thumbnail || null,
      license: r.license || null, licenseVersion: r.license_version || null, creator: r.creator || null,
      source: r.source || null, width: r.width || null, height: r.height || null, page: r.foreign_landing_url || null
    })).filter((r) => r.url);
    return { ok: true, provider: 'openverse', query: q, results };
  } catch (error) {
    return { ok: false, error: error && error.name === 'AbortError' ? 'timeout' : String(error.message || error), offline: true, results: [] };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function importAsset(input) {
  const o = input || {};
  const projectDir = o.projectDir;
  if (!projectDir) throw new Error('importAsset: projectDir required');
  let buffer;
  let mime;
  let sourceUrl = o.sourceUrl || null;
  if (o.url) {
    if (o.allowNetwork === false) return { ok: false, error: 'network_disabled' };
    const dl = await downloadBuffer(o.url, o);
    if (!dl.ok) return dl;
    buffer = dl.buffer; mime = dl.mime; sourceUrl = dl.url;
  } else if (o.file) {
    const localPath = path.resolve(String(o.file));
    if (!fs.existsSync(localPath)) return { ok: false, error: 'file_not_found' };
    const stat = fs.statSync(localPath);
    if (!stat.isFile()) return { ok: false, error: 'not_a_file' };
    if (stat.size > (o.maxBytes || MAX_BYTES)) return { ok: false, error: 'asset_too_large', bytes: stat.size };
    buffer = fs.readFileSync(localPath);
    mime = sniffMime(buffer) || EXT_MIME[path.extname(localPath).slice(1).toLowerCase()] || null;
    if (!mime) return { ok: false, error: 'unsupported_asset_type' };
    sourceUrl = o.source || ('local:' + path.basename(localPath));
  } else {
    return { ok: false, error: 'url_or_file_required' };
  }
  if (mime === 'image/svg+xml') {
    const cleaned = sanitizeSvg(buffer.toString('utf8'));
    if (!/<svg[\s>]/i.test(cleaned)) return { ok: false, error: 'invalid_svg' };
    buffer = Buffer.from(cleaned, 'utf8');
    mime = 'image/svg+xml';
  }
  const ext = MIME_EXT[mime] || 'png';
  const sha = crypto.createHash('sha256').update(buffer).digest('hex');
  const rawName = o.name || o.id || (o.url ? decodeURIComponent(new URL(sourceUrl).pathname.split('/').pop() || 'asset') : path.basename(o.file || 'asset')).replace(/\.[a-z0-9]+$/i, '');
  const safeName = String(rawName).replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).toLowerCase() || 'asset';
  const id = String(o.id || safeName).replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48) || 'asset';
  const filename = safeName + '-' + sha.slice(0, 8) + '.' + ext;
  const relFile = 'assets/' + filename;
  const fullDir = path.join(projectDir, 'assets');
  fs.mkdirSync(fullDir, { recursive: true });
  fs.writeFileSync(path.join(projectDir, relFile), buffer);
  let width = null, height = null;
  try {
    const fonts = require('./render/fonts');
    if (fonts && fonts.ensureFonts) fonts.ensureFonts();
    const canvas = require('@napi-rs/canvas');
    const img = await canvas.loadImage(buffer);
    width = img.width; height = img.height;
  } catch (e) { /* dimensions optional */ }
  return {
    ok: true,
    asset: {
      id, file: relFile, alt: o.alt ? String(o.alt) : '', width, height, mime, bytes: buffer.length,
      sha256: sha, sourceUrl, license: o.license || null, creator: o.creator || null
    }
  };
}

module.exports = { isPrivateHost, validateRemoteUrl, sniffMime, sanitizeSvg, downloadBuffer, searchAssets, importAsset, MAX_BYTES, MIME_EXT };
