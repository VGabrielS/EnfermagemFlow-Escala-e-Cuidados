import { Router } from 'express';
import { getAlas } from '../controllers/alaController.js';
import { rota } from '../utils/rota.js';

const router = Router();

router.get('/', rota(getAlas));
// TODO (chefe): POST / , PATCH /:id , DELETE /:id  -> use permitirCargos('chefe')

export default router;
