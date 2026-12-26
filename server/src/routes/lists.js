import crypto from 'node:crypto';
import express, { Router } from 'express';
import mongoose from 'mongoose';
import { List, STATUSES, CURRENCIES, MAX_PLACES } from '../models/List.js';
import { Photo } from '../models/Photo.js';
import { HttpError, text } from '../http.js';

const router = Router();

// ---------- helpers ----------

const memberOf = (userId) => ({ $or: [{ owner: userId }, { editors: userId }] });

async function findList(req) {
  const { id } = req.params;
  const list = mongoose.isValidObjectId(id) && (await List.findOne({ _id: id, ...memberOf(req.user._id) }));
  if (!list) throw new HttpError(404, 'List not found. It may have been deleted, or you no longer have access.');
  return list;
}

function assertOwner(list, user) {
  if (!list.owner.equals(user._id)) throw new HttpError(403, 'Only the list owner can do that.');
}

async function serialize(list, user) {
  await list.populate([{ path: 'owner', select: 'name' }, { path: 'editors', select: 'name' }]);
  const person = (u) => ({ id: u.id, name: u.name });
  const isOwner = list.owner.id === user.id;
  return {
    id: list.id,
    name: list.name,
    description: list.description,
    currency: list.currency,
    status: list.status,
    completedAt: list.completedAt,
    photoUpdatedAt: list.photoUpdatedAt,
    isOwner,
    owner: person(list.owner),
    editors: list.editors.map(person),
    inviteToken: isOwner ? list.inviteToken || null : null,
    places: list.places.map((p) => ({
      id: p.id,
      name: p.name,
      travelDate: p.travelDate,
      estimatedCost: p.estimatedCost,
      visited: p.visited,
    })),
  };
}

// Keeps the status honest after places change. Each update is atomic, so
// two friends editing at once can't leave the list in an impossible state.
async function syncStatus(listId) {
  await List.updateOne(
    { _id: listId, status: 'pending', 'places.visited': true },
    { $set: { status: 'in-progress' } }
  );
  await List.updateOne(
    { _id: listId, status: 'completed', places: { $not: { $elemMatch: { visited: true } } } },
    { $set: { status: 'in-progress', completedAt: null } }
  );
}

async function respond(req, res, status = 200) {
  const list = await findList(req);
  res.status(status).json({ list: await serialize(list, req.user) });
}

function listFields(body, { creating }) {
  const out = {};
  if (creating || body.name !== undefined) out.name = text(body.name, 'List name', { max: 80, required: true });
  if (body.description !== undefined) out.description = text(body.description, 'Description', { max: 300 });
  if (body.currency !== undefined) {
    if (!CURRENCIES.includes(body.currency)) throw new HttpError(400, 'Unsupported currency.');
    out.currency = body.currency;
  }
  return out;
}

function placeFields(body, { creating }) {
  const out = {};
  if (creating || body.name !== undefined) out.name = text(body.name, 'Place name', { max: 80, required: true });
  if (body.travelDate !== undefined) {
    const date = text(body.travelDate, 'Travel date');
    const valid = !date || (/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toJSON()?.startsWith(date));
    if (!valid) throw new HttpError(400, 'Enter a valid travel date.');
    out.travelDate = date;
  }
  if (body.estimatedCost !== undefined) {
    const cost = body.estimatedCost === '' ? 0 : Number(body.estimatedCost);
    if (!Number.isFinite(cost) || cost < 0 || cost > 1e9) throw new HttpError(400, 'Cost must be 0 or more.');
    out.estimatedCost = cost;
  }
  if (body.visited !== undefined) {
    if (typeof body.visited !== 'boolean') throw new HttpError(400, 'Visited must be true or false.');
    out.visited = body.visited;
  }
  return out;
}

// ---------- lists ----------

router.get('/', async (req, res) => {
  const lists = await List.find(memberOf(req.user._id)).sort({ updatedAt: -1 });
  res.json({ lists: await Promise.all(lists.map((list) => serialize(list, req.user))) });
});

router.post('/', async (req, res) => {
  const list = await List.create({ ...listFields(req.body || {}, { creating: true }), owner: req.user._id });
  res.status(201).json({ list: await serialize(list, req.user) });
});

router.get('/:id', (req, res) => respond(req, res));

router.patch('/:id', async (req, res) => {
  const list = await findList(req);
  const body = req.body || {};
  const fields = listFields(body, { creating: false });
  if (Object.keys(fields).length) await List.updateOne({ _id: list._id }, { $set: fields });

  if (body.status !== undefined && body.status !== list.status) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, 'Unknown status.');
    const filter = { _id: list._id };
    if (body.status === 'completed') filter['places.visited'] = true;
    if (body.status === 'pending') filter.places = { $not: { $elemMatch: { visited: true } } };
    const result = await List.updateOne(filter, {
      $set: { status: body.status, completedAt: body.status === 'completed' ? new Date() : null },
    });
    if (!result.matchedCount) {
      throw new HttpError(
        400,
        body.status === 'completed'
          ? 'Tick at least one visited place before completing the trip.'
          : 'Untick the visited places before moving this list back to pending.'
      );
    }
  }
  await respond(req, res);
});

router.delete('/:id', async (req, res) => {
  const list = await findList(req);
  assertOwner(list, req.user);
  await Promise.all([List.deleteOne({ _id: list._id }), Photo.deleteOne({ list: list._id })]);
  res.status(204).end();
});

// ---------- places ----------

router.post('/:id/places', async (req, res) => {
  const list = await findList(req);
  const place = placeFields(req.body || {}, { creating: true });
  const result = await List.updateOne(
    { _id: list._id, [`places.${MAX_PLACES - 1}`]: { $exists: false } },
    { $push: { places: place } }
  );
  if (!result.matchedCount) throw new HttpError(409, `A list can hold up to ${MAX_PLACES} places.`);
  await syncStatus(list._id);
  await respond(req, res, 201);
});

router.patch('/:id/places/:placeId', async (req, res) => {
  const list = await findList(req);
  if (!list.places.id(req.params.placeId)) throw new HttpError(404, 'That place was already removed.');
  const fields = placeFields(req.body || {}, { creating: false });
  const $set = Object.fromEntries(Object.entries(fields).map(([key, value]) => [`places.$.${key}`, value]));
  if (Object.keys($set).length) {
    await List.updateOne({ _id: list._id, 'places._id': req.params.placeId }, { $set });
    await syncStatus(list._id);
  }
  await respond(req, res);
});

router.delete('/:id/places/:placeId', async (req, res) => {
  const list = await findList(req);
  if (!list.places.id(req.params.placeId)) throw new HttpError(404, 'That place was already removed.');
  await List.updateOne({ _id: list._id }, { $pull: { places: { _id: req.params.placeId } } });
  await syncStatus(list._id);
  await respond(req, res);
});

// ---------- sharing ----------

router.post('/:id/invite', async (req, res) => {
  const list = await findList(req);
  assertOwner(list, req.user);
  if (!list.inviteToken || req.body?.reset === true) {
    await List.updateOne({ _id: list._id }, { $set: { inviteToken: crypto.randomBytes(24).toString('base64url') } });
  }
  await respond(req, res);
});

router.delete('/:id/invite', async (req, res) => {
  const list = await findList(req);
  assertOwner(list, req.user);
  await List.updateOne({ _id: list._id }, { $unset: { inviteToken: 1 } });
  await respond(req, res);
});

// The owner can remove anyone; an editor can only remove themselves (leave).
router.delete('/:id/editors/:userId', async (req, res) => {
  const list = await findList(req);
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) throw new HttpError(404, 'Editor not found.');
  const leaving = userId === req.user.id;
  if (!leaving) assertOwner(list, req.user);
  await List.updateOne({ _id: list._id }, { $pull: { editors: userId } });
  if (leaving) return res.status(204).end();
  await respond(req, res);
});

// ---------- memory photo ----------

function detectImage(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

router.put('/:id/photo', express.raw({ type: 'image/*', limit: '4mb' }), async (req, res) => {
  const list = await findList(req);
  if (list.status !== 'completed') throw new HttpError(400, 'Complete the trip before adding its photo.');
  const contentType = Buffer.isBuffer(req.body) && detectImage(req.body);
  if (!contentType) throw new HttpError(400, 'Upload a JPG, PNG or WebP image.');
  await Photo.updateOne({ list: list._id }, { $set: { data: req.body, contentType } }, { upsert: true });
  await List.updateOne({ _id: list._id }, { $set: { photoUpdatedAt: new Date() } });
  await respond(req, res);
});

router.get('/:id/photo', async (req, res) => {
  const list = await findList(req);
  const photo = await Photo.findOne({ list: list._id });
  if (!photo) throw new HttpError(404, 'No photo yet.');
  res.set({ 'Content-Type': photo.contentType, 'Cache-Control': 'private, no-cache' }).send(photo.data);
});

export default router;
