import { NextFunction, Request, Response } from 'express';
import { garantirPlantaoAberto } from '../services/escalaService.js';
import { usuarioLogado } from './autenticador.js';

/** Bloqueia ações de cuidado (409 PLANTAO_ENCERRADO) depois que o usuário encerrou o plantão. */
export function exigirPlantaoAberto(_req: Request, res: Response, next: NextFunction): void {
  garantirPlantaoAberto(usuarioLogado(res)).then(() => next(), next);
}