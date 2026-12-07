import { Request, Response } from 'express';
import { listarAlas } from '../services/alaService.js';

export async function getAlas(_req: Request, res: Response): Promise<void> {
  const alas = await listarAlas();
  res.status(200).json({ dados: alas });
}
