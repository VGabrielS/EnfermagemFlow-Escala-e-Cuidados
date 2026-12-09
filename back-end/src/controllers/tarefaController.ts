import { Request, Response } from 'express';
import { EscalaPlantao } from '../models/escalaplantao.js';
import { usuarioLogado } from '../middlewares/autenticador.js';
import { montarPlantao } from '../services/escalaService.js';
import { garantirAcessoPaciente, garantirAcessoTarefa } from '../services/acessoService.js';
import {
  buscarTarefa, concluirTarefa, confirmarMaterial, criarTarefa, listarTarefas,
} from '../services/tarefaService.js';
import { validarFiltros, validarId, validarNovaTarefa } from '../validators/tarefaValidator.js';

export async function getTarefas(req: Request, res: Response): Promise<void> {
  const filtros = validarFiltros(req.query as Record<string, unknown>);
  const tarefas = await listarTarefas(filtros, usuarioLogado(res));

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
  const id = validarId(req.params.id);
  await garantirAcessoTarefa(usuarioLogado(res), id);
  const tarefa = await buscarTarefa(id);
  res.status(200).json(tarefa.toDTO());
}

export async function postTarefa(req: Request, res: Response): Promise<void> {
  const dados = validarNovaTarefa(req.body);
  await garantirAcessoPaciente(usuarioLogado(res), dados.paciente_id); // enfermeiro: só para pacientes dele
  const tarefa = await criarTarefa(dados);
  res.status(201).json(tarefa.toDTO());
}

export async function patchMaterial(req: Request, res: Response): Promise<void> {
  const id = validarId(req.params.id);
  await garantirAcessoTarefa(usuarioLogado(res), id);
  const tarefa = await confirmarMaterial(id);
  res.status(200).json(tarefa.toDTO());
}

export async function patchConcluir(req: Request, res: Response): Promise<void> {
  const id = validarId(req.params.id);
  const usuario = usuarioLogado(res);
  await garantirAcessoTarefa(usuario, id);
  const tarefa = await concluirTarefa(id, usuario);
  res.status(200).json(tarefa.toDTO());
}