import { Router } from 'express';
import { getRelatorios } from '../controllers/relatorioController.js';
import { rota } from '../utils/rota.js';

const router = Router();

router.get('/', rota(getRelatorios)); // página "Relatórios" (gravados ao encerrar o plantão)

export default router;