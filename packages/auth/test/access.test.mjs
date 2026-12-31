import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestAppAccess, ensureAppAccess } from '../dist/index.js';

const u = 'user-1';
const request = (status) => ({
  id: 'req-1',
  user_id: u,
  app: 'gspace',
  email: 'dee@test.invalid',
  name: null,
  status,
  requested_role: 'member',
  created_at: '2026-11-25T00:00:00Z',
  decided_at: null,
  decided_by: null,
});

const fakeClient = ({ roles = [], rpc = { data: null, error: null }, existing = { data: null, error: null } } = {}) => {
  const calls = [];
  const client = {
    rpc: async (fn, args) => (calls.push(['rpc', fn, args]), rpc),
    from: (table) => ({
      select: (cols) => {
        const filters = [];
        const chain = {
          eq: (col, val) => {
            filters.push([col, val]);
            if (table === 'user_roles') {
              calls.push(['select', table, cols, filters]);
              return Promise.resolve({ data: roles, error: null });
            }
            return chain;
          },
          maybeSingle: async () => (calls.push(['select', table, cols, filters]), existing),
        };
        return chain;
      },
    }),
  };
  return { client, calls };
};

test('requestAppAccess calls request_access and returns the row', async () => {
  const row = request('pending');
  const { client, calls } = fakeClient({ rpc: { data: row, error: null } });
  assert.deepEqual(await requestAppAccess(client, 'gspace'), row);
  assert.deepEqual(calls, [['rpc', 'request_access', { p_app: 'gspace' }]]);
  const error = Object.assign(new Error('rpc failed'), { code: '22023' });
  await assert.rejects(requestAppAccess(fakeClient({ rpc: { data: null, error } }).client, 'gspace'), error);
  // Unknown apps are rejected before the RPC is called.
  const unknown = fakeClient();
  await assert.rejects(requestAppAccess(unknown.client, 'x'), /Unknown app/);
  assert.deepEqual(unknown.calls, []);
});

test('ensureAppAccess: admins, super admins and members file nothing', async () => {
  const cases = [
    [[{ user_id: u, app: '*', role: 'super_admin' }], 'admin'],
    [[{ user_id: u, app: 'gspace', role: 'admin' }], 'admin'],
    [[{ user_id: u, app: 'gspace', role: 'member' }], 'member'],
  ];
  for (const [roles, status] of cases) {
    const { client, calls } = fakeClient({ roles });
    assert.deepEqual(await ensureAppAccess(client, u, 'gspace'), { status, roles, request: null });
    assert.equal(calls.some((c) => c[0] === 'rpc'), false);
  }
});

test('ensureAppAccess files a request for users without a role', async () => {
  const roles = [{ user_id: u, app: 'gym', role: 'admin' }];
  for (const [status, expected] of [['pending', 'pending'], ['denied', 'denied'], ['approved', 'none']]) {
    const row = request(status);
    const { client, calls } = fakeClient({ roles, rpc: { data: row, error: null } });
    assert.deepEqual(await ensureAppAccess(client, u, 'gspace'), { status: expected, roles, request: row });
    assert.deepEqual(calls.at(-1), ['rpc', 'request_access', { p_app: 'gspace' }]);
  }
});

test('ensureAppAccess with fileRequest false only reads', async () => {
  const none = fakeClient();
  assert.deepEqual(await ensureAppAccess(none.client, u, 'studio', { fileRequest: false }), { status: 'none', roles: [], request: null });
  assert.deepEqual(none.calls.at(-1), ['select', 'access_requests', '*', [['user_id', u], ['app', 'studio']]]);
  assert.equal(none.calls.some((c) => c[0] === 'rpc'), false);

  const row = request('pending');
  const pending = fakeClient({ existing: { data: row, error: null } });
  assert.deepEqual(await ensureAppAccess(pending.client, u, 'gspace', { fileRequest: false }), { status: 'pending', roles: [], request: row });

  const error = new Error('permission denied');
  await assert.rejects(ensureAppAccess(fakeClient({ existing: { data: null, error } }).client, u, 'gspace', { fileRequest: false }), error);
});

test('malformed or foreign access rows are never trusted', async () => {
  await assert.rejects(requestAppAccess(fakeClient({ rpc: { data: null, error: null } }).client, 'gspace'), /Malformed access request/);
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), app: 'gym' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  const foreign = fakeClient({ existing: { data: { ...request('pending'), user_id: 'other' }, error: null } });
  await assert.rejects(ensureAppAccess(foreign.client, u, 'gspace', { fileRequest: false }), /Malformed access request/);
  await assert.rejects(ensureAppAccess(fakeClient().client, '', 'gspace'), /userId/);
  await assert.rejects(ensureAppAccess(fakeClient().client, u, 'evil'), /Unknown app/);
});

test('round 5: full access-row shape and options validated', async () => {
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), requested_role: 'super_admin' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), email: { x: 1 } }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  await assert.rejects(ensureAppAccess(fakeClient().client, u, 'gspace', { fileRequest: 'yes' }), /fileRequest/);
  const ok = await ensureAppAccess(fakeClient({ rpc: { data: request('pending'), error: null } }).client, u, 'gspace', null);
  assert.equal(ok.status, 'pending');
});

test('round 7: filed foreign row and unparseable stamps are never trusted', async () => {
  const foreign = fakeClient({ rpc: { data: { ...request('pending'), user_id: 'other' }, error: null } });
  await assert.rejects(ensureAppAccess(foreign.client, u, 'gspace'), /Malformed access request/);
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), created_at: 'not-a-date' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('denied'), decided_at: 'junk' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), email: '  ' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
});

test('round 8: access email shape, blank display fields normalised, padded userId rejected', async () => {
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), email: 'a@b.co?cc=evil@x.co' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  const ok = await requestAppAccess(
    fakeClient({ rpc: { data: { ...request('pending'), email: ' dee@test.invalid ', name: '  ', decided_by: '' }, error: null } }).client,
    'gspace',
  );
  assert.equal(ok.email, 'dee@test.invalid');
  assert.equal(ok.name, null);
  assert.equal(ok.decided_by, null);
  await assert.rejects(ensureAppAccess(fakeClient().client, ' user-1 ', 'gspace'), /userId/);
});

test('round 9: access email separators, impossible dates, display caps', async () => {
  for (const row of [
    { ...request('pending'), email: 'a,b@test.invalid' },
    { ...request('pending'), created_at: '2026-02-30T00:00:00Z' },
    { ...request('approved'), decided_at: '2026-02-30T00:00:00Z' },
    { ...request('pending'), name: 'x'.repeat(321) },
    { ...request('pending'), id: 'x'.repeat(129) },
  ])
    await assert.rejects(
      requestAppAccess(fakeClient({ rpc: { data: row, error: null } }).client, 'gspace'),
      /Malformed access request/);
});

test('round 11: extra row columns never ship, bidi name and junk options rejected', async () => {
  const row = { ...request('pending'), internal_note: 'secret', decided_by: 'admin' };
  const got = await requestAppAccess(fakeClient({ rpc: { data: row, error: null } }).client, 'gspace');
  assert.equal('internal_note' in got, false);
  assert.equal(got.decided_by, 'admin');
  await assert.rejects(
    requestAppAccess(fakeClient({ rpc: { data: { ...request('pending'), name: 'Dee\u202e' }, error: null } }).client, 'gspace'),
    /Malformed access request/,
  );
  await assert.rejects(ensureAppAccess(fakeClient().client, u, 'gspace', 'yes'), /options must be an object/);
  await assert.rejects(ensureAppAccess(fakeClient().client, 'x'.repeat(129), 'gspace'), /userId/);
});

test('round 15: padded/control ids and non-ISO stamps rejected, safe app echo', async () => {
  for (const row of [
    { ...request('pending'), id: ' req-1 ' },
    { ...request('pending'), user_id: 'user\u202e-1' },
    { ...request('pending'), created_at: '2026-11-25' },
    { ...request('pending'), created_at: 'Nov 25 2026' },
  ])
    await assert.rejects(
      requestAppAccess(fakeClient({ rpc: { data: row, error: null } }).client, 'gspace'),
      /Malformed access request/);
  await assert.rejects(requestAppAccess(fakeClient().client, Object.create(null)), /Unknown app: object/);
});

test('round 16: 24:00 stamp, encoded-separator email, invisible name normalises null', async () => {
  for (const row of [
    { ...request('pending'), created_at: '2026-11-25T24:00:00Z' },
    { ...request('pending'), email: 'a%2cb@test.invalid' },
    { ...request('pending'), email: 'a\u200f@test.invalid' },
  ])
    await assert.rejects(
      requestAppAccess(fakeClient({ rpc: { data: row, error: null } }).client, 'gspace'),
      /Malformed access request/);
  const ok = await requestAppAccess(
    fakeClient({ rpc: { data: { ...request('pending'), name: '\u200b' }, error: null } }).client, 'gspace');
  assert.equal(ok.name, null);
});
