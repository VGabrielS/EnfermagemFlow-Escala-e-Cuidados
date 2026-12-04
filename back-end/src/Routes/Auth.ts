import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../database/db.js";
import { Router } from "express";

const router = Router();

router.post("/registro", async (req, res) => {
  try {
    const { nome, email, coren, password } = req.body;

    if (!nome || !email || !coren ||!password) {
      return res
        .status(400)
        .json({ erro: "Nome, email, coren e senha são obrigatórios" });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ erro: "A senha deve ter pelo menos 6 caracteres" });
    }

    const existe = await pool.query(
      "SELECT id FROM enfermeiros WHERE email = $1 OR coren = $2",
      [email, coren],
    );

    if (existe.rows.length > 0) {
      return res.status(409).json({ erro: "E-mail ou Coren já cadastrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await pool.query(
      `INSERT INTO enfermeiros (nome, email, coren, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nome, email, coren, created_at`,
      [nome, email, coren, passwordHash],
    );

    return res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ erro: "Erro interno no servidor" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { coren, password } = req.body;

    if (!coren || !password) {
      return res.status(400).json({ erro: "Coren e Senha são obrigatórios" });
    }

     const resultado = await pool.query(
      "SELECT id, nome, email, coren, cargo, password_hash FROM enfermeiros WHERE coren = $1",
      [coren],
    );

    if (resultado.rows.length === 0) {
      return res.status(401).json({ erro: "Coren ou senha inválidos" });
    }

    const enfermeiro = resultado.rows[0];

    const senhaCorreta = await bcrypt.compare(password, enfermeiro.password_hash);

    if (!senhaCorreta) {
      return res.status(401).json({ erro: "Coren ou senha inválidos" });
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
        coren: enfermeiro.coren,
        cargo: enfermeiro.cargo,
      },
    })

  } catch (error) {
    console.error(error);
    return res.status(500).json({ erro: "Erro interno no servidor" });
  }
});

export default router;
