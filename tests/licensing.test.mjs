import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

const moduleUrl = (source) => 'data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(source)).toString('base64');
const config = moduleUrl(await readFile(new URL('../src/data/license-request.ts', import.meta.url), 'utf8'));
const endpoint = await readFile(new URL('../src/pages/api/licensing/request.ts', import.meta.url), 'utf8');
const { POST } = await import(moduleUrl(endpoint.replace('../../../data/license-request', config)
  .replace('import.meta.env.DISCORD_WEBHOOK_URL', "'https://discord.invalid/mock'")));
const origin = 'https://portfolio.example';
const valid = {
  name: 'Test studio', contact: 'test@example.com', project: 'Test game', projectUrl: 'https://example.com/game',
  platform: 'Other', otherPlatform: 'Console', license: 'Custom agreement', accurate: true, policies: true,
};
const submit = (payload, from = origin) => POST({ request: new Request(origin + '/api/licensing/request', {
  method: 'POST', headers: { origin: from, 'content-type': 'application/json' }, body: JSON.stringify(payload),
}) });

test('validates requests and only confirms after mocked Discord delivery', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  for (const [payload, status] of [
    [{ ...valid, contact: 'bad@email', projectUrl: 'javascript:alert(1)', accurate: false }, 422],
    [{ ...valid, website: 'bot' }, 400],
    [{ ...valid, information: 'a'.repeat(17_000) }, 413],
  ]) assert.equal((await submit(payload)).status, status);
  assert.equal((await submit(valid, 'https://other.example')).status, 403);
  assert.equal(mock.mock.callCount(), 0);

  const result = await submit(valid);
  assert.equal(result.status, 200);
  const { requestId } = await result.json();
  assert.match(requestId, /^\d{8}-[a-f0-9-]{36}$/);
  const { embeds: [embed], allowed_mentions } = JSON.parse(mock.mock.calls[0].arguments[1].body);
  assert.equal(embed.title, 'New License Request');
  assert.deepEqual(allowed_mentions.parse, []);
  assert.equal(embed.fields.some(({ name }) => name.startsWith('Track')), false);

  for (const status of [429, 500]) {
    mock.mock.mockImplementation(async () => new Response(null, { status }));
    const failure = await submit(valid);
    assert.equal(failure.status, status === 429 ? 503 : 502);
    assert.equal((await failure.json()).requestId, undefined);
  }
  mock.mock.mockImplementation(async () => { throw new DOMException('Mock timeout', 'TimeoutError'); });
  assert.equal((await submit(valid)).status, 502);
});
