import { Request, Response } from 'express';
import { usuarioLogado } from '../middlewares/autenticador.js';
import { encerrarPlantao, exigirEscala } from '../services/escalaService.js';
import { descreverPlantao, gerarRelatorio } from '../services/plantaoService.js';


export async function getPlantaoAtual(_req: Request, res: Response): Promise<void> {
  const escala = await exigirEscala(usuarioLogado(res));
  res.status(200).json(descreverPlantao(escala));
}

export async function getRelatorio(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await gerarRelatorio(usuarioLogado(res)));
}

/** Botão "Encerrar plantão". Body opcional: { "repassar": true } passa as pendências ao plantão seguinte. */
export async function patchEncerrar(req: Request, res: Response): Promise<void> {
  const repassar = req.body?.repassar === true;
  const { repassadas, ...escala } = await encerrarPlantao(usuarioLogado(res), repassar);
  res.status(200).json({ ...descreverPlantao(escala), repassadas });
}