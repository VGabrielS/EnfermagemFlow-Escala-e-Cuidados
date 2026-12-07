import { Request, Response } from 'express';
import { EscalaPlantao } from '../models/escalaplantao.js';
import { usuarioLogado } from '../middlewares/autenticador.js';
import { montarPlantao } from '../services/escalaService.js';
import {
  buscarTarefa, concluirTarefa, confirmarMaterial, criarTarefa, listarTarefas,
} from '../services/tarefaService.js';
import { validarFiltros, validarId, validarNovaTarefa } from '../validators/tarefaValidator.js';

export async function getTarefas(req: Request, res: Response): Promise<void> {
  const filtros = validarFiltros(req.query as Record<string, unknown>);
  const tarefas = await listarTarefas(filtros);

  // Com data + turno, a resposta também traz o recorte do plantão e os indicadores (percentual, atrasadas...).
  const plantao = filtros.data && filtros.turno ? await montarPlantao(filtros.data, filtros.turno, filtros.ala_id) : null;
  const escala = new EscalaPlantao(tarefas, plantao);
  const agora = new Date();

  res.status(200).json({
    dados: escala.toDTOs(escala.listar(), agora),
    indicadores: escala.indicadores(agora),
    plantao,
  });
}

export async function getTarefa(req: Request, res: Response): Promise<void> {
  const tarefa = await buscarTarefa(validarId(req.params.id));
  res.status(200).json(tarefa.toDTO());
}

export async function postTarefa(req: Request, res: Response): Promise<void> {
  const tarefa = await criarTarefa(validarNovaTarefa(req.body));
  res.status(201).json(tarefa.toDTO());
}

export async function patchMaterial(req: Request, res: Response): Promise<void> {
  const tarefa = await confirmarMaterial(validarId(req.params.id));
  res.status(200).json(tarefa.toDTO());
}

export async function patchConcluir(req: Request, res: Response): Promise<void> {
  const tarefa = await concluirTarefa(validarId(req.params.id), usuarioLogado(res));
  res.status(200).json(tarefa.toDTO());
}
