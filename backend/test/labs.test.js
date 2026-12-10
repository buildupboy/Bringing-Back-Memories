import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.NODE_ENV = 'development';
process.env.ERUKU_DEVELOPER_USER_ID = '00000000-0000-4000-8000-000000000001';
const { default: app } = await import('../src/app.js');

test('demo identity cannot access labs or invoke font creation', async () => {
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/v1/labs`;
    const access = await fetch(`${base}/access`);
    assert.equal((await access.json()).data.allowed, false);
    const result = await fetch(`${base}/font`, { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({glyphs:[]}) });
    assert.equal(result.status, 403);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
