import { Request, Response } from 'express';
  import { listarEnfermeiros } from '../services/enfermeiroService.js';

  export async function getEnfermeiros(_req: Request, res: Response): Promise<void> {
    const enfermeiros = await listarEnfermeiros();
    res.status(200).json({ dados: enfermeiros });
  }