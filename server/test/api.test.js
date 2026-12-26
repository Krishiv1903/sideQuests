// Run with: MONGODB_URI_TEST=mongodb://127.0.0.1:27017/sidequests_test npm test
// The test database is wiped, so never point this at real data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';

const uri = process.env.MONGODB_URI_TEST;
let server;
let base;

before(async () => {
  if (!uri) return;
  process.env.JWT_SECRET = 'test-secret';
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
});

async function call(method, path, { token, body, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  if (raw) headers['Content-Type'] = 'image/jpeg';
  const res = await fetch(base + path, { method, headers, body: raw ?? (body && JSON.stringify(body)) });
  const json = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  return { status: res.status, body: json };
}

const signup = async (name) =>
  (await call('POST', '/auth/register', { body: { name, email: `${name}@example.com`, password: 'password123' } })).body
    .token;

test('lists, sharing, statuses and photo', { skip: !uri && 'set MONGODB_URI_TEST to run' }, async () => {
  const owner = await signup('asha');
  const friend = await signup('ravi');
  const stranger = await signup('meera');

  let res = await call('POST', '/auth/login', { body: { email: { $ne: null }, password: 'password123' } });
  assert.equal(res.status, 400);

  res = await call('POST', '/lists', { token: owner, body: { name: 'Himachal' } });
  assert.equal(res.status, 201);
  const id = res.body.list.id;
  assert.equal(res.body.list.status, 'pending');

  assert.equal((await call('GET', `/lists/${id}`, { token: stranger })).status, 404);
  assert.equal((await call('GET', `/lists/${id}`)).status, 401);
  assert.equal((await call('PATCH', `/lists/${id}`, { token: owner, body: { status: 'completed' } })).status, 400);

  res = await call('POST', `/lists/${id}/places`, {
    token: owner,
    body: { name: 'Kasol', travelDate: '2027-03-10', estimatedCost: 4500 },
  });
  assert.equal(res.status, 201);
  const placeId = res.body.list.places[0].id;
  res = await call('POST', `/lists/${id}/places`, { token: owner, body: { name: 'x', travelDate: '2027-02-31' } });
  assert.equal(res.status, 400);

  const invite = (await call('POST', `/lists/${id}/invite`, { token: owner })).body.list.inviteToken;
  assert.equal((await call('GET', `/invites/${invite}`)).body.listName, 'Himachal');
  assert.equal((await call('POST', `/invites/${invite}/accept`, { token: friend })).status, 200);

  res = await call('PATCH', `/lists/${id}/places/${placeId}`, { token: friend, body: { visited: true } });
  assert.equal(res.body.list.status, 'in-progress');
  assert.equal(res.body.list.places[0].estimatedCost, 4500);
  assert.equal(res.body.list.inviteToken, null, 'editors must not see the invite token');
  assert.equal((await call('DELETE', `/lists/${id}`, { token: friend })).status, 403);
  assert.equal((await call('POST', `/lists/${id}/invite`, { token: friend })).status, 403);

  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal((await call('PUT', `/lists/${id}/photo`, { token: friend, raw: jpeg })).status, 400);
  res = await call('PATCH', `/lists/${id}`, { token: friend, body: { status: 'completed' } });
  assert.equal(res.body.list.status, 'completed');
  assert.equal((await call('PUT', `/lists/${id}/photo`, { token: friend, raw: Buffer.from('not an image!!') })).status, 400);
  assert.equal((await call('PUT', `/lists/${id}/photo`, { token: friend, raw: jpeg })).status, 200);
  assert.equal((await call('GET', `/lists/${id}/photo`, { token: owner })).status, 200);
  assert.equal((await call('GET', `/lists/${id}/photo`, { token: stranger })).status, 404);

  res = await call('PATCH', `/lists/${id}/places/${placeId}`, { token: owner, body: { visited: false } });
  assert.equal(res.body.list.status, 'in-progress', 'no visited places means not completed');

  await call('DELETE', `/lists/${id}/invite`, { token: owner });
  assert.equal((await call('GET', `/invites/${invite}`)).status, 404);
  const friendId = (await call('GET', '/auth/me', { token: friend })).body.user.id;
  assert.equal((await call('DELETE', `/lists/${id}/editors/${friendId}`, { token: owner })).status, 200);
  assert.equal((await call('GET', `/lists/${id}`, { token: friend })).status, 404);
  assert.equal((await call('DELETE', `/lists/${id}`, { token: owner })).status, 204);
});
