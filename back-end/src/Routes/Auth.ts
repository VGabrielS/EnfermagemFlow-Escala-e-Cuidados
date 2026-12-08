import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { Router } from "express";
import { query } from "../config/database.js";
import { env } from "../config/env.js";
import { autenticar, usuarioLogado } from "../middlewares/autenticador.js";
import { Cargo, Uuid } from "../models/tipos.js";
import { iniciarPlantaoAtual } from "../services/escalaService.js";
import { AppError } from "../utils/AppError.js";
import { rota } from "../utils/rota.js";

const router = Router();

const TAMANHO_MINIMO_SENHA = 8;

interface EnfermeiroLogin {
  id: Uuid;
  nome: string;
  email: string;
  coren: string;
  cargo: Cargo;
  password_hash: string;
  ativo: boolean;
  trocar_senha: boolean;
}

const texto = (valor: unknown): string => (typeof valor === "string" ? valor.trim() : "");

// Cadastro de enfermeiros: só a chefe, pelo POST /enfermeiros (a antiga /auth/registro era pública).

/** POST /auth/login: entra no sistema e no plantão de agora (se estiver escalado). */
router.post("/login", rota(async (req, res) => {
  const coren = texto(req.body?.coren);
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!coren || !password) {
    throw new AppError(400, "DADOS_INVALIDOS", "Coren e senha são obrigatórios.");
  }

  const [enfermeiro] = await query<EnfermeiroLogin>(
    `SELECT id, nome, email, coren, cargo, password_hash, ativo, trocar_senha
       FROM enfermeiros WHERE coren = $1`,
    [coren],
  );

  // Mesma mensagem para Coren inexistente e senha errada: não revela quem está cadastrado
  const senhaCorreta = enfermeiro ? await bcrypt.compare(password, enfermeiro.password_hash) : false;
  if (!enfermeiro || !senhaCorreta) {
    throw new AppError(401, "CREDENCIAIS_INVALIDAS", "Coren ou senha inválidos.");
  }

  if (!enfermeiro.ativo) {
    throw new AppError(403, "ACESSO_DESATIVADO", "Seu acesso foi desativado. Procure a chefia de enfermagem.");
  }

  // Marca o início do plantão (mesma regra de turnos do resto do back-end)
  const plantao = await iniciarPlantaoAtual(enfermeiro.id);

  const token = jwt.sign(
    { id: enfermeiro.id, cargo: enfermeiro.cargo, escalaId: plantao?.id ?? null },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"] },
  );

  res.status(200).json({
    token,
    enfermeiro: {
      id: enfermeiro.id,
      nome: enfermeiro.nome,
      email: enfermeiro.email,
      coren: enfermeiro.coren,
      cargo: enfermeiro.cargo,
      trocar_senha: enfermeiro.trocar_senha, // true: senha provisória, pedir a troca
    },
    plantao,
  });
}));

/** POST /auth/trocar-senha: logado. Troca a senha (obrigatório depois da senha provisória). */
router.post("/trocar-senha", autenticar, rota(async (req, res) => {
  const senhaAtual = typeof req.body?.senha_atual === "string" ? req.body.senha_atual : "";
  const novaSenha = typeof req.body?.nova_senha === "string" ? req.body.nova_senha : "";

  if (!senhaAtual || !novaSenha) {
    throw new AppError(400, "DADOS_INVALIDOS", "Informe a senha atual e a nova senha.");
  }
  if (novaSenha.length < TAMANHO_MINIMO_SENHA) {
    throw new AppError(400, "SENHA_FRACA", `A nova senha deve ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`);
  }
  if (novaSenha === senhaAtual) {
    throw new AppError(400, "SENHA_REPETIDA", "A nova senha deve ser diferente da atual.");
  }

  const { id } = usuarioLogado(res);
  const [enfermeiro] = await query<{ password_hash: string }>(
    "SELECT password_hash FROM enfermeiros WHERE id = $1 AND ativo",
    [id],
  );
  if (!enfermeiro || !(await bcrypt.compare(senhaAtual, enfermeiro.password_hash))) {
    // 422 e não 401: no front, 401 significa "sessão vencida" e faria logout
    throw new AppError(422, "SENHA_ATUAL_INCORRETA", "Senha atual incorreta.");
  }

  const hash = await bcrypt.hash(novaSenha, 10);
  await query("UPDATE enfermeiros SET password_hash = $1, trocar_senha = false WHERE id = $2", [hash, id]);

  res.status(200).json({ ok: true });
}));

export default router;