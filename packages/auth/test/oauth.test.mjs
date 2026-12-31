import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_PROVIDERS,
  ssoCopy,
  ssoPreferenceKeys,
  isAuthProviderId,
  signInWithProvider,
  signInWithEmailLink,
  linkProvider,
  listIdentities,
  unlinkProvider,
  IdentityError,
} from '../dist/index.js';

const identity = (provider, created_at, email = `${provider}@test.invalid`) => ({
  id: `${provider}-row`,
  user_id: 'user-1',
  identity_id: `${provider}-id`,
  provider,
  identity_data: { email },
  created_at,
});

const fakeAuth = (overrides = {}) => {
  const calls = [];
  const auth = {
    signInWithOAuth: async (args) => (calls.push(['signInWithOAuth', args]), { data: { provider: args.provider, url: `https://sb.test.invalid/auth/v1/authorize?provider=${args.provider}&redirect_to=${encodeURIComponent(args.options.redirectTo)}` }, error: null }),
    linkIdentity: async (args) => (calls.push(['linkIdentity', args]), { data: { provider: args.provider, url: `https://sb.test.invalid/auth/v1/user/identities/authorize?provider=${args.provider}&redirect_to=${encodeURIComponent(args.options.redirectTo)}` }, error: null }),
    getUserIdentities: async () => (calls.push(['getUserIdentities']), { data: { identities: [] }, error: null }),
    unlinkIdentity: async (raw) => (calls.push(['unlinkIdentity', raw]), { data: {}, error: null }),
    ...overrides,
  };
  return { client: { auth }, calls };
};

test('AUTH_PROVIDERS lists Google then GitHub', () => {
  assert.deepEqual(AUTH_PROVIDERS, [
    { id: 'google', label: 'Google' },
    { id: 'github', label: 'GitHub' },
  ]);
  assert.equal(isAuthProviderId('github'), true);
  assert.equal(isAuthProviderId('email'), false);
  assert.equal(isAuthProviderId(undefined), false);
});

test('signInWithProvider passes provider and options, returns the authorize URL', async () => {
  const { client, calls } = fakeAuth();
  const options = { redirectTo: 'https://app.test.invalid/auth/callback?next=/' };
  const start = await signInWithProvider(client, 'github', options);
  assert.equal(start.provider, 'github'); assert.match(start.url, /\/auth\/v1\/authorize\?provider=github&redirect_to=/);
  assert.deepEqual(calls, [['signInWithOAuth', { provider: 'github', options }]]);
});

test('linkProvider calls linkIdentity', async () => {
  const { client, calls } = fakeAuth();
  const options = { redirectTo: 'https://app.test.invalid/auth/callback?next=/account', skipBrowserRedirect: true };
  const start = await linkProvider(client, 'google', options);
  assert.match(start.url, /\/auth\/v1\/user\/identities\/authorize\?provider=google&redirect_to=/);
  assert.deepEqual(calls, [['linkIdentity', { provider: 'google', options }]]);
});

test('OAuth helpers throw Supabase errors and missing URLs', async () => {
  const error = new Error('provider is not enabled');
  const failing = fakeAuth({ signInWithOAuth: async () => ({ data: { url: null }, error }) }).client;
  await assert.rejects(signInWithProvider(failing, 'github', { redirectTo: 'https://app.test.invalid/auth/callback' }), error);
  const empty = fakeAuth({ linkIdentity: async () => ({ data: { url: '' }, error: null }) }).client;
  await assert.rejects(linkProvider(empty, 'github', { redirectTo: 'https://app.test.invalid/auth/callback' }), /no authorize URL/);
});

test('listIdentities normalizes and sorts oldest first', async () => {
  const github = identity('github', '2026-11-02T00:00:00Z');
  const google = identity('google', '2026-11-01T00:00:00Z');
  const { client } = fakeAuth({ getUserIdentities: async () => ({ data: { identities: [github, google] }, error: null }) });
  assert.deepEqual(await listIdentities(client), [
    { provider: 'google', identityId: 'google-id', email: 'google@test.invalid', createdAt: '2026-11-01T00:00:00Z', raw: google },
    { provider: 'github', identityId: 'github-id', email: 'github@test.invalid', createdAt: '2026-11-02T00:00:00Z', raw: github },
  ]);
  const bare = { ...identity('email', undefined), identity_data: undefined };
  const one = fakeAuth({ getUserIdentities: async () => ({ data: { identities: [bare] }, error: null }) }).client;
  assert.deepEqual(await listIdentities(one), [{ provider: 'email', identityId: 'email-id', email: null, createdAt: null, raw: bare }]);
  const error = new Error('Auth session missing!');
  await assert.rejects(listIdentities(fakeAuth({ getUserIdentities: async () => ({ data: null, error }) }).client), error);
});

test('unlinkProvider removes one of several identities with the raw row', async () => {
  const google = identity('google', '2026-11-01T00:00:00Z');
  const github = identity('github', '2026-11-02T00:00:00Z');
  const { client, calls } = fakeAuth({ getUserIdentities: async () => ({ data: { identities: [google, github] }, error: null }) });
  await unlinkProvider(client, { identityId: 'github-id' });
  assert.deepEqual(calls, [['unlinkIdentity', github]]);
});

test('unlinkProvider refuses the last identity and unknown ids', async () => {
  const google = identity('google', '2026-11-01T00:00:00Z');
  const { client, calls } = fakeAuth({ getUserIdentities: async () => ({ data: { identities: [google] }, error: null }) });
  await assert.rejects(unlinkProvider(client, { identityId: 'google-id' }), (e) => e instanceof IdentityError && e.code === 'last_identity');
  await assert.rejects(unlinkProvider(client, { identityId: 'nope' }), (e) => e instanceof IdentityError && e.code === 'identity_not_found');
  assert.deepEqual(calls, []);
});

test('unlinkProvider throws the Supabase error', async () => {
  const error = new Error('Manual linking is disabled');
  const ids = [identity('google', '1'), identity('github', '2')];
  const { client } = fakeAuth({
    getUserIdentities: async () => ({ data: { identities: ids }, error: null }),
    unlinkIdentity: async () => ({ data: null, error }),
  });
  await assert.rejects(unlinkProvider(client, { identityId: 'google-id' }), error);
});

test('OAuth helpers reject unknown providers and unsafe redirectTo before calling Supabase', async () => {
  const { client, calls } = fakeAuth();
  await assert.rejects(signInWithProvider(client, 'evil', { redirectTo: 'https://app.test.invalid/cb' }), /Unknown auth provider/);
  for (const redirectTo of ['/cb', '//evil.example/cb', 'javascript:alert(1)', 'http://app.test.invalid/cb', 'https://user:pass@app.test.invalid/cb'])
    await assert.rejects(signInWithProvider(client, 'google', { redirectTo }), TypeError, redirectTo);
  assert.deepEqual(calls, []);
  // Loopback http stays allowed for local dev.
  const start = await signInWithProvider(client, 'google', { redirectTo: 'http://localhost:3000/auth/callback' });
  assert.match(start.url, /provider=google/);
});

test('OAuth redirectTo rejects fragments, backslashes and parser-stripped whitespace; providers are frozen', async () => {
  const { client, calls } = fakeAuth();
  for (const redirectTo of [
    'https://app.test.invalid/cb#frag',
    'https:\\\\evil.example/cb',
    'https://app.test.invalid/c\tb',
    ' https://app.test.invalid/cb',
  ])
    await assert.rejects(signInWithProvider(client, 'google', { redirectTo }), TypeError, redirectTo);
  assert.deepEqual(calls, []);
  assert.ok(Object.isFrozen(AUTH_PROVIDERS) && AUTH_PROVIDERS.every((p) => Object.isFrozen(p)));
  assert.deepEqual(await listIdentities(fakeAuth({ getUserIdentities: async () => ({ data: { identities: {} }, error: null }) }).client), []);
});

test('round 5: malformed identities fail closed, authorize URL validated', async () => {
  const weird = fakeAuth({
    getUserIdentities: async () => ({ data: { identities: [
      identity('google', 12345),
      identity('google', '2026-01-01'),
      { ...identity('github', '2026-02-01'), provider: '  ' },
      identity('github', '2026-02-01'),
    ] }, error: null }),
  });
  const list = await listIdentities(weird.client);
  assert.deepEqual(list.map((i) => i.identityId), ['google-id', 'github-id']);
  assert.equal(list[0].createdAt, null);
  await assert.rejects(unlinkProvider(weird.client, null), (e) => e instanceof IdentityError && e.code === 'identity_not_found');
  const badUrl = fakeAuth({ signInWithOAuth: async () => ({ data: { url: 'javascript:alert(1)' }, error: null }) });
  await assert.rejects(signInWithProvider(badUrl.client, 'google', { redirectTo: 'https://app.test.invalid/cb' }), /malformed authorize URL/);
  const credUrl = fakeAuth({ signInWithOAuth: async () => ({ data: { url: 'https://user:pass@sb.test.invalid/authorize' }, error: null }) });
  await assert.rejects(signInWithProvider(credUrl.client, 'google', { redirectTo: 'https://app.test.invalid/cb' }), /malformed authorize URL/);
});

test('round 7: only contract OAuth options reach Supabase; identity stamps validated', async () => {
  const fake = fakeAuth();
  await signInWithProvider(fake.client, 'google', {
    redirectTo: 'https://app.test.invalid/cb',
    queryParams: { access_type: 'offline' },
    scopes: 'admin',
  });
  assert.deepEqual(fake.calls[0][1].options, { redirectTo: 'https://app.test.invalid/cb' });
  await assert.rejects(
    signInWithProvider(fake.client, 'google', { redirectTo: 'https://app.test.invalid/cb', skipBrowserRedirect: 'yes' }),
    /skipBrowserRedirect/,
  );
  const weird = fakeAuth({
    getUserIdentities: async () => ({ data: { identities: [
      { ...identity(' google ', 'not-a-date'), identity_id: 'g1' },
    ] }, error: null }),
  });
  const list = await listIdentities(weird.client);
  assert.equal(list[0].provider, 'google');
  assert.equal(list[0].createdAt, null);
});

test('round 9: authorize-url shape, preset callback params, loopback dev, identity email/date/sort', async () => {
  for (const url of ['https:\\\\evil.example/authorize', 'https://exa\tmple.com/authorize'])
    await assert.rejects(
      signInWithProvider(fakeAuth({ signInWithOAuth: async () => ({ data: { url }, error: null }) }).client,
        'google', { redirectTo: 'https://app.test.invalid/cb' }),
      /no authorize URL/, url);
  const fake = fakeAuth();
  await assert.rejects(signInWithProvider(fake.client, 'google', { redirectTo: 'https://app.test.invalid/cb?code=preset' }), /code\/error/);
  await assert.rejects(signInWithProvider(fake.client, 'google', { redirectTo: 'https://app.test.invalid/cb?error=access_denied' }), /code\/error/);
  // *.localhost and 127.0.0.0/8 resolve to loopback in browsers: http dev ok.
  await signInWithProvider(fake.client, 'google', { redirectTo: 'http://app.localhost:3000/cb' });
  await signInWithProvider(fake.client, 'google', { redirectTo: 'http://127.0.0.2:3000/cb' });
  const weird = fakeAuth({
    getUserIdentities: async () => ({ data: { identities: [
      identity('github', '2025-12-31T20:00:00Z', 'not an email ?cc=x'),
      identity('google', '2026-01-01T00:00:00+05:00', 'a,b@test.invalid'),
      identity('email', '2026-02-30T00:00:00Z'),
    ] }, error: null }),
  });
  const list = await listIdentities(weird.client);
  // Oldest by instant: google (+05:00) precedes github (Z); unknown stamp first.
  assert.deepEqual(list.map((i) => i.provider), ['email', 'google', 'github']);
  assert.equal(list[0].createdAt, null);
  assert.equal(list[1].email, null);
  assert.equal(list[2].email, null);
});

test('round 10: authorize URL must echo provider+redirect, preset state rejected, year<100 stamps', async () => {
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  for (const url of [
    'https://evil.example/auth/v1/authorize?provider=github&redirect_to=https%3A%2F%2Fapp.test.invalid%2Fcb',
    'https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fevil.example%2Fcb',
    'https://sb.test.invalid/phish?provider=google&redirect_to=https%3A%2F%2Fapp.test.invalid%2Fcb',
    'https://sb.test.invalid/auth/v1/authorize?provider=google',
  ]) {
    const { client } = fakeAuth({ signInWithOAuth: async () => ({ data: { url }, error: null }) });
    await assert.rejects(signInWithProvider(client, 'google', opts), /malformed authorize URL/, url);
  }
  const { client, calls } = fakeAuth();
  await assert.rejects(signInWithProvider(client, 'google', { redirectTo: 'https://app.test.invalid/cb?state=forged' }), TypeError);
  await assert.rejects(signInWithProvider(client, 'google', { redirectTo: 'https://app.test.invalid/cb?error_code=x' }), TypeError);
  assert.deepEqual(calls, []);
  const old = identity('google', '0026-01-15T00:00:00Z', 'a#b@test.invalid');
  const list = await listIdentities(fakeAuth({ getUserIdentities: async () => ({ data: { identities: [old] }, error: null }) }).client);
  assert.equal(list[0].createdAt, '0026-01-15T00:00:00Z');
  assert.equal(list[0].email, null);
});

test('round 11: duplicate authorize params and non-contract endpoints rejected', async () => {
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  const enc = encodeURIComponent(opts.redirectTo);
  for (const url of [
    `https://sb.test.invalid/auth/v1/authorize?provider=google&provider=github&redirect_to=${enc}`,
    `https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${enc}&redirect_to=https%3A%2F%2Fevil.example%2Fcb`,
    `https://sb.test.invalid/authorize?provider=google&redirect_to=${enc}`,
    `https://sb.test.invalid/auth/v1/authorize/extra?provider=google&redirect_to=${enc}`,
  ]) {
    const { client } = fakeAuth({ signInWithOAuth: async () => ({ data: { url }, error: null }) });
    await assert.rejects(signInWithProvider(client, 'google', opts), /malformed authorize URL/, url);
  }
  const bad = identity('goo\u202egle', '2026-01-01T00:00:00Z');
  const longStamp = identity('github', '2026-01-01T00:00:00Z' + ' '.repeat(80));
  const list = await listIdentities(fakeAuth({
    getUserIdentities: async () => ({ data: { identities: [bad, longStamp] }, error: null }),
  }).client);
  assert.equal(list.length, 1);
  assert.equal(list[0].provider, 'github');
  assert.equal(list[0].createdAt, null);
});

test('round 12: authorize URL must be the client auth origin, no smuggled params', async () => {
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  const enc = encodeURIComponent(opts.redirectTo);
  const withAuthUrl = (url) => {
    const { client } = fakeAuth({ signInWithOAuth: async () => ({ data: { url }, error: null }) });
    client.authUrl = new URL('https://sb.test.invalid/auth/v1');
    return client;
  };
  // Same endpoint shape + echoed params on a foreign origin is phishing.
  await assert.rejects(signInWithProvider(
    withAuthUrl(`https://evil.example/auth/v1/authorize?provider=google&redirect_to=${enc}`), 'google', opts),
    /malformed authorize URL/);
  await assert.rejects(signInWithProvider(
    withAuthUrl(`https://sb.test.invalid/x/auth/v1/authorize?provider=google&redirect_to=${enc}`), 'google', opts),
    /malformed authorize URL/);
  // This package never sends scopes/queryParams, so they must not return.
  for (const extra of ['scopes=repo', 'query_params=%7B%7D', 'code_challenge=a&code_challenge=b',
    'code_challenge_method=md5', 'skip_http_redirect=true'])
    await assert.rejects(signInWithProvider(
      withAuthUrl(`https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${enc}&${extra}`), 'google', opts),
      /malformed authorize URL/, extra);
  // Legit PKCE params and the sb_flow_id redirect suffix still pass.
  const pkce = await signInWithProvider(withAuthUrl(
    `https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(`${opts.redirectTo}?sb_flow_id=${'a'.repeat(32)}`)}&code_challenge=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&code_challenge_method=s256`),
    'google', opts);
  assert.match(pkce.url, /code_challenge=a{43}/);
  const skip = await signInWithProvider(withAuthUrl(
    `https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${enc}&skip_http_redirect=true`),
    'google', { ...opts, skipBrowserRedirect: true });
  assert.match(skip.url, /skip_http_redirect=true/);
  await assert.rejects(signInWithProvider(fakeAuth().client, 'google',
    { redirectTo: 'https://app.test.invalid/cb?sb_flow_id=abc' }), /code\/error/);
});

test('round 13: authorize fragment and malformed PKCE params rejected', async () => {
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  const enc = encodeURIComponent(opts.redirectTo);
  const withUrl = (url) => fakeAuth({ signInWithOAuth: async () => ({ data: { url }, error: null }) }).client;
  const base = `https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${enc}`;
  await assert.rejects(signInWithProvider(withUrl(`${base}#frag`), 'google', opts), /malformed authorize URL/);
  await assert.rejects(signInWithProvider(withUrl(`${base}&code_challenge=abc&code_challenge_method=s256`), 'google', opts), /malformed authorize URL/);
  await assert.rejects(signInWithProvider(withUrl(`${base}&code_challenge_method=s256`), 'google', opts), /malformed authorize URL/);
  const ok = await signInWithProvider(withUrl(`${base}&code_challenge=${'b'.repeat(43)}&code_challenge_method=s256`), 'google', opts);
  assert.match(ok.url, /code_challenge=b{43}/);
});

test('round 14: preset token params, plain PKCE, foreign http authorize rejected', async () => {
  const { client, calls } = fakeAuth();
  for (const k of ['access_token', 'refresh_token', 'id_token'])
    await assert.rejects(signInWithProvider(client, 'google', { redirectTo: `https://app.test.invalid/cb?${k}=x` }), TypeError, k);
  assert.deepEqual(calls, []);
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  const base = `https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(opts.redirectTo)}`;
  const plain = fakeAuth({ signInWithOAuth: async () => ({ data: { url: `${base}&code_challenge=${'b'.repeat(43)}&code_challenge_method=plain` }, error: null }) });
  await assert.rejects(signInWithProvider(plain.client, 'google', opts), /malformed authorize URL/);
  const httpForeign = fakeAuth({ signInWithOAuth: async () => ({ data: { url: `http://127.0.0.1:9999/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(opts.redirectTo)}` }, error: null }) });
  await assert.rejects(signInWithProvider(httpForeign.client, 'google', opts), /malformed authorize URL/);
});

test('round 15: PKCE challenge without method rejected, localhost. dev redirect ok, safe provider echo', async () => {
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  const base = `https://sb.test.invalid/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(opts.redirectTo)}`;
  const noMethod = fakeAuth({ signInWithOAuth: async () => ({ data: { url: `${base}&code_challenge=${'b'.repeat(43)}` }, error: null }) });
  await assert.rejects(signInWithProvider(noMethod.client, 'google', opts), /malformed authorize URL/);
  const { client } = fakeAuth();
  const start = await signInWithProvider(client, 'google', { redirectTo: 'http://localhost.:3000/cb' });
  assert.match(start.url, /provider=google/);
  await assert.rejects(signInWithProvider(client, Object.create(null), opts), /Unknown auth provider: object/);
});

test('round 16: dead redirect/authorize hosts, private https authorize, identity stamp/email shapes', async () => {
  const { client } = fakeAuth();
  await assert.rejects(signInWithProvider(client, 'google', { redirectTo: 'https://app.example.com:0/cb' }), /cannot resolve/);
  await assert.rejects(signInWithProvider(client, 'google', { redirectTo: `https://${'a'.repeat(64)}.example.com/cb` }), /cannot resolve/);
  await assert.rejects(signInWithProvider(client, 'google', { redirectTo: 'https://app.example.com/cb?token_type=bearer' }), /code\/error/);
  const opts = { redirectTo: 'https://app.test.invalid/cb' };
  const priv = fakeAuth({ signInWithOAuth: async () => ({ data: { url: `https://192.168.1.1/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(opts.redirectTo)}` }, error: null }) });
  await assert.rejects(signInWithProvider(priv.client, 'google', opts), /malformed authorize URL/);
  const port0 = fakeAuth({ signInWithOAuth: async () => ({ data: { url: `https://sb.test.invalid:0/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(opts.redirectTo)}` }, error: null }) });
  await assert.rejects(signInWithProvider(port0.client, 'google', opts), /malformed authorize URL/);
  const rows = await listIdentities(fakeAuth({
    getUserIdentities: async () => ({ data: { identities: [
      identity('google', 'Nov 1 2026', 'a%2cb@test.invalid'),
      identity('github', '2026-11-02T24:00:00Z'),
    ] }, error: null }),
  }).client);
  assert.equal(rows.find((r) => r.provider === 'google').createdAt, null);
  assert.equal(rows.find((r) => r.provider === 'google').email, null);
  assert.equal(rows.find((r) => r.provider === 'github').createdAt, null);
});

test('round 17: bare-# redirect rejected, invisible identity dropped, %40 email null', async () => {
  const fake = fakeAuth();
  await assert.rejects(
    signInWithProvider(fake.client, 'google', { redirectTo: 'https://app.test.invalid/cb#' }),
    /fragment/);
  const rows = await listIdentities(fakeAuth({
    getUserIdentities: async () => ({ data: { identities: [
      identity('\u200b', '2026-11-01T00:00:00Z'),
      identity('github', '2026-11-02T00:00:00Z', 'a%40b@test.invalid'),
    ] }, error: null }),
  }).client);
  assert.deepEqual(rows.map((r) => r.provider), ['github']);
  assert.equal(rows[0].email, null);
});

test('round 27: one login SSO copy, no Admin words, preference keys', () => {
  assert.match(ssoCopy.title, /One login everywhere/);
  assert.match(ssoCopy.subtitle, /Anyone can sign in/);
  assert.doesNotMatch(JSON.stringify(ssoCopy), /admin/i);
  assert.equal(ssoPreferenceKeys.motion, 'motion');
  assert.ok(Object.isFrozen(ssoCopy));
});

test('round 33: email magic link, anyone joins, shared redirect rules', async () => {
  const calls = [];
  const client = { auth: { signInWithOtp: async (args) => (calls.push(args), { data: {}, error: null }) } };
  const out = await signInWithEmailLink(client, '  Ft@Example.com ', { redirectTo: 'https://app.test.invalid/auth/callback?next=/' });
  assert.deepEqual(out, { email: 'Ft@Example.com' });
  assert.deepEqual(calls, [{ email: 'Ft@Example.com', options: {
    emailRedirectTo: 'https://app.test.invalid/auth/callback?next=/', shouldCreateUser: true } }]);
  await signInWithEmailLink(client, 'a@test.invalid', { redirectTo: 'http://localhost:3000/cb', shouldCreateUser: false });
  assert.equal(calls[1].options.shouldCreateUser, false);
  for (const bad of ['nope', 'a@b', 'a b@test.invalid', 'a%40b@test.invalid', 'a,b@test.invalid',
    '.a@test.invalid', 'a..b@test.invalid', 'a@test..invalid', 'a@-test.invalid', '', null, 42])
    await assert.rejects(signInWithEmailLink(client, bad, { redirectTo: 'https://app.test.invalid/cb' }), /valid email/, String(bad));
  await assert.rejects(signInWithEmailLink(client, 'a@test.invalid', { redirectTo: 'javascript:alert(1)' }), /https/);
  await assert.rejects(signInWithEmailLink(client, 'a@test.invalid', { redirectTo: 'https://app.test.invalid/cb?code=x' }), /code\/error/);
  await assert.rejects(signInWithEmailLink(client, 'a@test.invalid',
    { redirectTo: 'https://app.test.invalid/cb', shouldCreateUser: 'yes' }), /boolean/);
  const boom = new Error('rate limited');
  await assert.rejects(signInWithEmailLink(
    { auth: { signInWithOtp: async () => ({ data: {}, error: boom }) } },
    'a@test.invalid', { redirectTo: 'https://app.test.invalid/cb' }), boom);
  await assert.rejects(signInWithEmailLink({}, 'a@test.invalid',
    { redirectTo: 'https://app.test.invalid/cb' }), /does not support/);
  assert.match(ssoCopy.subtitle, /email/);
  assert.equal(ssoCopy.email, 'Continue with email');
});
