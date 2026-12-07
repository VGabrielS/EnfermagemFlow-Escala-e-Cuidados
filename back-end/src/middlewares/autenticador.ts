import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { CARGOS, Cargo, UsuarioToken } from '../models/tipos.js';
import { AppError } from '../utils/AppError.js';

/** AUTENTICAÇÃO: o usuário está logado? (token válido no header Authorization: Bearer ...) */
export function autenticar(req: Request, res: Response, next: NextFunction): void {
  const [tipo, token] = (req.headers.authorization ?? '').split(' ');

  if (!req.headers.authorization) throw new AppError(401, 'TOKEN_AUSENTE', 'Token não enviado.');
  if (tipo !== 'Bearer' || !token) throw new AppError(401, 'TOKEN_FORMATO_INVALIDO', 'Formato do token inválido.');

  try {
    const dados = jwt.verify(token, env.jwtSecret) as Partial<UsuarioToken>;
    if (!dados.id || !dados.cargo || !CARGOS.includes(dados.cargo)) throw new Error('payload inesperado');
    // res.locals é o lugar oficial do Express para um middleware passar dados às rotas.
    res.locals.usuario = { id: dados.id, cargo: dados.cargo, escalaId: dados.escalaId ?? null } satisfies UsuarioToken;
    next();
  } catch {
    throw new AppError(401, 'TOKEN_INVALIDO', 'Token inválido ou expirado.');
  }
}

/** AUTORIZAÇÃO: o cargo pode fazer isso? Use sempre DEPOIS do autenticar. */
export function permitirCargos(...cargos: Cargo[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const usuario = res.locals.usuario as UsuarioToken | undefined;
    if (!usuario) throw new AppError(401, 'NAO_AUTENTICADO', 'Não autenticado.');
    if (!cargos.includes(usuario.cargo)) throw new AppError(403, 'SEM_PERMISSAO', 'Sem permissão para esta ação.');
    next();
  };
}

/** Quem está logado (preenchido pelo autenticar). Use nos controllers. */
export function usuarioLogado(res: Response): UsuarioToken {
  return res.locals.usuario as UsuarioToken;
}
