import { Router } from 'express';
import { getPlantaoAtual, getRelatorio, patchEncerrar } from '../controllers/plantaoController.js';
import { rota } from '../utils/rota.js';

const router = Router();

router.get('/atual', rota(getPlantaoAtual));
router.get('/relatorio', rota(getRelatorio));   // modal "Relatório final de turno"
router.patch('/encerrar', rota(patchEncerrar)); // botão "Encerrar plantão"

export default router;
