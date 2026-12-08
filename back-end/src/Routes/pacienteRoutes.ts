import { Router } from 'express';
import { getPacientes, getRegistros, patchPaciente, postRegistro } from '../controllers/pacienteController.js';
import { permitirCargos } from '../middlewares/autenticador.js';
import { exigirPlantaoAberto } from '../middlewares/plantaoAberto.js';
import { rota } from '../utils/rota.js';

const router = Router();

router.get('/', rota(getPacientes));                     // "Meus pacientes" do enfermeiro logado
router.get('/:id/registros', rota(getRegistros));        // histórico do paciente
router.post('/:id/registros', exigirPlantaoAberto, rota(postRegistro));       // nova evolução / intercorrência
router.patch('/:id', permitirCargos('chefe'), rota(patchPaciente)); // trocar responsável (só chefe)

export default router;