 import { Router } from 'express';
  import { getPacientes, getRegistros, postRegistro } from '../controllers/pacienteController.js';
  import { rota } from '../utils/rota.js';

  const router = Router();

  router.get('/', rota(getPacientes));                     // "Meus pacientes" do enfermeiro logado
  router.get('/:id/registros', rota(getRegistros));        // histórico do paciente
  router.post('/:id/registros', rota(postRegistro));       // nova evolução / intercorrência

  export default router;