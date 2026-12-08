import { Router } from 'express';
import { getTarefa, getTarefas, patchConcluir, patchMaterial, postTarefa } from '../controllers/tarefaController.js';
import { rota } from '../utils/rota.js'
import { exigirPlantaoAberto } from '../middlewares/plantaoAberto.js';;

const router = Router();

router.get('/', rota(getTarefas));                         // filtros: ?ala_id&leito_id&status&atrasada&data&turno...
router.get('/:id', rota(getTarefa));
router.post('/', exigirPlantaoAberto, rota(postTarefa));                        // "Novo cuidado"
router.patch('/:id/material', exigirPlantaoAberto, rota(patchMaterial));        // etapa 1: separar o material
router.patch('/:id/concluir', exigirPlantaoAberto, rota(patchConcluir));        // etapa 2: aplicar no paciente
// TODO: cancelar tarefa (PATCH /:id/cancelar) -> permitirCargos('chefe')

export default router;
