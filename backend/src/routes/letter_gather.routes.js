import { Router, raw } from 'express';
import { requireAuth } from '../middlewares/requireAuth.js';
import * as controller from '../controllers/letter_gather.controller.js';

const owner = Router();
owner.post('/', requireAuth, controller.createInvite);
owner.get('/inbox', requireAuth, controller.getInbox);
owner.delete('/inbox/:id', requireAuth, controller.deleteSubmission);
owner.delete('/:token', requireAuth, controller.revokeInvite);

const guest = Router();
guest.get('/:token', controller.getInvite);
guest.post('/:token/submissions', controller.submitText);
guest.post('/:token/image', raw({ type: 'application/octet-stream', limit: '50mb' }), controller.submitImage);

export { owner as letterGatherOwnerRoutes, guest as letterInviteRoutes };
