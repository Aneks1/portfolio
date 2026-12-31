import type { APIRoute } from 'astro';
import { licenseTypes, limits, platforms } from '../../../data/license-request';

export const prerender = false;
const maxBytes = 16_384;
const reply = (status: number, message: string, errors?: Record<string, string>) =>
  Response.json({ message, errors }, { status, headers: { 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async ({ request }) => {
  if (request.headers.get('origin') !== new URL(request.url).origin ||
      request.headers.get('sec-fetch-site') === 'cross-site') {
    return reply(403, 'Please submit the request from this website.');
  }
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return reply(415, 'Invalid submission format.');
  }
  if (Number(request.headers.get('content-length')) > maxBytes) return reply(413, 'The request is too large.');
  let raw: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply(400, 'Missing request body.');
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let body = '';
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { void reader.cancel().catch(() => {}); return reply(413, 'The request is too large.'); }
      body += decoder.decode(value, { stream: true });
    }
    raw = JSON.parse(body + decoder.decode());
  } catch { return reply(400, 'Invalid request body.'); }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return reply(400, 'Invalid request body.');
  const data = raw as Record<string, unknown>;
  if (data.website !== undefined && data.website !== '') return reply(400, 'Invalid submission.');

  const errors: Record<string, string> = {};
  function field(key: string, limit: number, required = false) {
    const value = data[key];
    const clean = typeof value === 'string' ? value.trim() : '';
    if (value !== undefined && typeof value !== 'string') errors[key] = 'Enter text.';
    else if (required && !clean) errors[key] = 'This field is required.';
    else if (clean.length > limit) errors[key] = `Use at most ${limit} characters.`;
    return clean;
  }
  const name = field('name', limits.name, true);
  const contact = field('contact', limits.contact, true);
  if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^@?[a-z0-9_.]{2,32}$/i.test(contact)) {
    errors.contact = 'Enter a valid email address or Discord username.';
  }
  const project = field('project', limits.project, true);
  const projectUrl = field('projectUrl', limits.projectUrl);
  if (projectUrl) {
    try {
      const url = new URL(projectUrl);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
    } catch { errors.projectUrl = 'Enter a valid HTTP or HTTPS URL without credentials.'; }
  }
  const platform = platforms.find((value) => value === data.platform);
  if (!platform) errors.platform = 'Choose a platform.';
  const other = field('otherPlatform', limits.otherPlatform, platform === 'Other');
  const license = licenseTypes.find((value) => value === data.license);
  if (!license) errors.license = 'Choose the previously agreed license type.';
  const reference = field('reference', limits.reference);
  const information = field('information', limits.information);
  if (data.accurate !== true) errors.accurate = 'Confirm that your information is accurate.';
  if (data.policies !== true) errors.policies = 'Confirm that you have read both policies and understand the review process.';

  if (Object.keys(errors).length) return reply(422, 'Please correct the highlighted fields.', errors);

  const webhook = import.meta.env.DISCORD_WEBHOOK_URL;
  if (!webhook) return reply(503, 'License requests are temporarily unavailable. Please try again later.');
  const now = new Date();
  const requestId = `${now.toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID()}`;
  const fields = [
    ['Request ID', requestId], ['Licensee name', name], ['Email address/Discord username', contact],
    ['Project name', project], ['Project URL', projectUrl], ['Platform', platform === 'Other' ? `Other: ${other}` : platform],
    ['Previously agreed license type', license], ['Invoice or commission reference', reference],
    ['Additional information', information], ['Confirmation status', 'Accuracy, Terms of Service, Privacy Policy and manual review acknowledged.'],
  ].map(([name, value]) => ({ name, value: value || 'Not provided' }));
  try {
    const response = await fetch(webhook, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{
        title: 'New License Request', color: 0x44f3ff, fields,
        timestamp: now.toISOString(), footer: { text: 'Aneks Licensing System' },
      }] }),
    });
    if (response.status === 429) return reply(503, 'Request delivery is busy. Please try again shortly.');
    if (!response.ok) return reply(502, 'Your request could not be delivered. Please try again later.');
  } catch { return reply(502, 'Delivery could not be confirmed. Please try again later.'); }
  return Response.json({ requestId }, { headers: { 'Cache-Control': 'no-store' } });
};

export const ALL: APIRoute = () => new Response(null, { status: 405, headers: { Allow: 'POST' } });
