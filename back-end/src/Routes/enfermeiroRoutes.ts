import { Router } from 'express';
import { getEnfermeiros } from '../controllers/enfermeiroController.js';
import { rota } from '../utils/rota.js';
const router = Router();
router.get('/', rota(getEnfermeiros)); // popula o campo "responsável"
export default router;