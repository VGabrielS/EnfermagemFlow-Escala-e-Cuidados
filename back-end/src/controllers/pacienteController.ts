 import { Request, Response } from 'express';
  import { usuarioLogado } from '../middlewares/autenticador.js';
  import { listarPacientesDoEnfermeiro } from '../services/pacienteService.js';
  import { criarRegistro, listarRegistros } from '../services/registroService.js';
  import { validarNovoRegistro } from '../validators/registroValidator.js';
  import { validarId } from '../validators/tarefaValidator.js';

  export async function getPacientes(_req: Request, res: Response): Promise<void> {
    const usuario = usuarioLogado(res);
    const pacientes = await listarPacientesDoEnfermeiro(usuario.id);
    res.status(200).json({ dados: pacientes });
  }

  export async function getRegistros(req: Request, res: Response): Promise<void> {
    const pacienteId = validarId(req.params.id);
    const registros = await listarRegistros(pacienteId);
    res.status(200).json({ dados: registros });
  }

  export async function postRegistro(req: Request, res: Response): Promise<void> {
    const pacienteId = validarId(req.params.id);
    const dados = validarNovoRegistro(req.body);
    const registro = await criarRegistro(pacienteId, dados, usuarioLogado(res));
    res.status(201).json(registro);
  }