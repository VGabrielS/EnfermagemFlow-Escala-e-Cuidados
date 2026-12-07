import { NextFunction, Request, Response } from 'express';
import { ErroDeDominio } from '../models/erros.js';
import { AppError } from '../utils/AppError.js';

/** Rota que não existe -> 404 no mesmo formato dos outros erros. */
export function rotaNaoEncontrada(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, 'ROTA_NAO_ENCONTRADA', `Rota ${req.method} ${req.originalUrl} não existe.`));
}

// Regras de negócio violadas -> status HTTP
const STATUS_DOMINIO: Record<string, number> = {
  TAREFA_JA_CONCLUIDA: 409,
  TAREFA_CANCELADA: 409,
  TAREFA_DUPLICADA: 409,
  TAREFA_FORA_DA_ESCALA: 404,
};

/** Último middleware: todo erro da API vira { erro, codigo, detalhes? }. O front lê sempre "erro". */
export function tratadorDeErros(erro: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (erro instanceof AppError) {
    res.status(erro.statusCode).json({ erro: erro.message, codigo: erro.codigo, detalhes: erro.detalhes });
    return;
  }
  if (erro instanceof ErroDeDominio) {
    res.status(STATUS_DOMINIO[erro.codigo] ?? 400).json({ erro: erro.message, codigo: erro.codigo });
    return;
  }

  const e = erro as { type?: string; code?: string };
  // JSON malformado no corpo (express.json)
  if (e?.type === 'entity.parse.failed') {
    res.status(400).json({ erro: 'JSON inválido no corpo da requisição.', codigo: 'JSON_INVALIDO' });
    return;
  }
  // Erros do PostgreSQL que o usuário pode causar
  if (e?.code === '23505') {
    res.status(409).json({ erro: 'Já existe um registro com esses dados.', codigo: 'REGISTRO_DUPLICADO' });
    return;
  }
  if (e?.code === '23503') {
    res.status(422).json({ erro: 'Referência a um registro que não existe.', codigo: 'REFERENCIA_INVALIDA' });
    return;
  }

  console.error('[erro]', erro); // detalhes só no terminal, nunca para o cliente
  res.status(500).json({ erro: 'Erro interno no servidor.', codigo: 'ERRO_INTERNO' });
}
