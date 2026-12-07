import { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Envolve um controller async: qualquer erro lançado (ou promise rejeitada) vai para o
 * tratador de erros, em vez de derrubar o servidor. Funciona no Express 4 e no 5.
 */
export function rota(
  controller: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    controller(req, res).catch(next);
  };
}
