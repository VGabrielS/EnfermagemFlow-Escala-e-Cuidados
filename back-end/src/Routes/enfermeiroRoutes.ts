import { Router } from 'express';
import { deleteEnfermeiro, getEnfermeiros, postEnfermeiro } from '../controllers/enfermeiroController.js';
import { permitirCargos } from '../middlewares/autenticador.js';
import { rota } from '../utils/rota.js';

const router = Router();

router.get('/', rota(getEnfermeiros)); // select "responsável" e tela Equipe
router.post('/', permitirCargos('chefe'), rota(postEnfermeiro)); // "Cadastrar enfermeiro" (só chefe)
router.delete('/:id', permitirCargos('chefe'), rota(deleteEnfermeiro)); // "Excluir enfermeiro" (só chefe)

export default router;