import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../database/db.js";
import { Router } from "express";

const router = Router();

router.post("/registro", async (req, res) => {
  try {
    const { nome, email, password } = req.body;

    if (!nome || !email || !password) {
      return res
        .status(400)
        .json({ erro: "Nome, email e password são obrigatórios" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ erro: "A senha deve ter pelo menos 6 caracteres" });
    }

    const existe = await pool.query(
      "SELECT id FROM enfermeiros WHERE email = $1",
      [email],
    );

    if (existe.rows.length > 0) {
      return res.status(409).json({ erro: "E-mail já cadastrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await pool.query(
      `INSERT INTO enfermeiros (nome, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, nome, email, created_at`,
      [nome, email, passwordHash],
    );

    return res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ erro: "Erro interno no servidor" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ erro: "Email e Senha são obrigatórios" });
    }

     const resultado = await pool.query(
      "SELECT id, nome, email, cargo, password_hash FROM enfermeiros WHERE email = $1",
      [email],
    );

    if (resultado.rows.length === 0) {
      return res.status(401).json({ erro: "E-mail ou senha inválidos" });
    }

    const enfermeiro = resultado.rows[0];

    const senhaCorreta = await bcrypt.compare(password, enfermeiro.password_hash);

    if (!senhaCorreta) {
      return res.status(401).json({ erro: "E-mail ou senha inválidos" });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.error("JWT_SECRET não definida no .env");
      return res.status(500).json({ erro: "Erro de configuração do servidor" });
    }

    const token = jwt.sign(
      { id: enfermeiro.id, cargo: enfermeiro.cargo },
      secret,
      { expiresIn: "8h" },
    );

    return res.status(200).json({
      token,
      enfermeiro: {
        id: enfermeiro.id,
        nome: enfermeiro.nome,
        email: enfermeiro.email,
        cargo: enfermeiro.cargo,
      },
    })

  } catch (error) {
    console.error(error);
    return res.status(500).json({ erro: "Erro interno no servidor" });
  }
});

export default router;
