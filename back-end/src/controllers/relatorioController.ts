import { Request, Response } from 'express';
import { usuarioLogado } from '../middlewares/autenticador.js';
import { listarRelatorios } from '../services/relatorioService.js';

/** GET /relatorios: página "Relatórios" (enfermeiro: os dele; chefe: todos). */
export async function getRelatorios(_req: Request, res: Response): Promise<void> {
  const relatorios = await listarRelatorios(usuarioLogado(res));
  res.status(200).json({ dados: relatorios });
}