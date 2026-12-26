import { Router } from 'express';
import { List } from '../models/List.js';
import { requireAuth } from '../auth.js';
import { HttpError } from '../http.js';

const router = Router();
const MAX_EDITORS = 20;

async function findByToken(token) {
  const list = await List.findOne({ inviteToken: token }).populate('owner', 'name');
  if (!list) throw new HttpError(404, 'This invite link no longer works. Ask your friend for a new one.');
  return list;
}

router.get('/:token', async (req, res) => {
  const list = await findByToken(req.params.token);
  res.json({ listName: list.name, ownerName: list.owner?.name ?? 'A friend', placeCount: list.places.length });
});

router.post('/:token/accept', requireAuth, async (req, res) => {
  const list = await findByToken(req.params.token);
  const isMember = list.owner.id === req.user.id || list.editors.some((id) => id.equals(req.user._id));
  if (!isMember) {
    const result = await List.updateOne(
      { _id: list._id, [`editors.${MAX_EDITORS - 1}`]: { $exists: false } },
      { $addToSet: { editors: req.user._id } }
    );
    if (!result.matchedCount) throw new HttpError(409, 'This list already has the maximum number of editors.');
  }
  res.json({ listId: list.id });
});

export default router;
