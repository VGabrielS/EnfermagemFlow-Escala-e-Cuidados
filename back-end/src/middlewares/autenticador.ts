import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface UsuarioToken {
  id: string;
  cargo: "enfermeiro" | "chefe";
  escalaId: string | null;

}

export function autenticar(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header) {
    return res.status(401).json({ erro: "Token não enviado" });
  }

  const [tipo, token] = header.split(" ");

  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ erro: "Formato do token inválido" });
  }

  const secret = process.env.JWT_SECRET;

  if (!secret) {
    console.error("JWT_SECRET não definida no .env");
    return res.status(500).json({ erro: "Erro de configuração do servidor" });
  }

  try {
    const dados = jwt.verify(token, secret) as UsuarioToken;

    res.locals.usuario = { id: dados.id, cargo: dados.cargo, escalaId: dados.escalaId ?? null  };

    return next();
  } catch (erro) {
    return res.status(401).json({ erro: "Token inválido ou expirado" });
  }
}

export function permitirCargos(...cargos: UsuarioToken["cargo"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const usuario = res.locals.usuario;

    if (!usuario) {
      return res.status(401).json({ erro: "Não autenticado" });
    }

    if (!cargos.includes(usuario.cargo)) {
      return res.status(403).json({ erro: "Sem permissão para esta ação" });
    }

    return next();
  };
}
