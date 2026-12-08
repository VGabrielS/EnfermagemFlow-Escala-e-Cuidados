import { Request, Response } from 'express';
import { usuarioLogado } from '../middlewares/autenticador.js';
import { criarEnfermeiro, desativarEnfermeiro, listarEnfermeiros } from '../services/enfermeiroService.js';
import { validarNovoEnfermeiro } from '../validators/enfermeiroValidator.js';
import { validarId } from '../validators/tarefaValidator.js';

/** GET /enfermeiros  (?plantao=atual: só os escalados no plantão de agora) */
export async function getEnfermeiros(req: Request, res: Response): Promise<void> {
  const apenasDoPlantao = req.query.plantao === 'atual';
  const enfermeiros = await listarEnfermeiros(apenasDoPlantao);
  res.status(200).json({ dados: enfermeiros });
}

/** POST /enfermeiros: só chefe. A resposta traz a senha provisória (única vez). */
export async function postEnfermeiro(req: Request, res: Response): Promise<void> {
  const dados = validarNovoEnfermeiro(req.body);
  const enfermeiro = await criarEnfermeiro(dados);
  res.status(201).json(enfermeiro);
}

/** DELETE /enfermeiros/:id: só chefe. Desativa (perde o acesso) e libera os leitos dele. */
export async function deleteEnfermeiro(req: Request, res: Response): Promise<void> {
  const id = validarId(req.params.id);
  const resultado = await desativarEnfermeiro(id, usuarioLogado(res));
  res.status(200).json(resultado);
}