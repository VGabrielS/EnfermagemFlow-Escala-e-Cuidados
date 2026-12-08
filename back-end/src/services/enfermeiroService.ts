import { randomInt } from 'node:crypto';
import bcrypt from 'bcrypt';
import { query, transacao } from '../config/database.js';
import { env } from '../config/env.js';
import { EscalaPlantao } from '../models/escalaplantao.js';
import { EnfermeiroCriadoDTO, EnfermeiroResumo, NovoEnfermeiroInput } from '../models/pacienteTipos.js';
import { Referencia, UsuarioToken, Uuid } from '../models/tipos.js';
import { AppError } from '../utils/AppError.js';
import { garantirExiste } from './referenciaService.js';

// Linha do banco já com a ala de lotação ao lado
interface EnfermeiroRow {
  id: Uuid;
  nome: string;
  coren: string;
  cargo: EnfermeiroResumo['cargo'];
  uf: string | null;
  ala_id: Uuid | null;
  ala: string | null;
}

const SELECT_ENFERMEIRO = `
  SELECT e.id, e.nome, e.coren, e.cargo, e.uf, a.id AS ala_id, a.nome AS ala
    FROM enfermeiros e
    LEFT JOIN alas a ON a.id = e.ala_id`;

function paraResumo(linha: EnfermeiroRow): EnfermeiroResumo {
  return {
    id: linha.id,
    nome: linha.nome,
    coren: linha.coren,
    cargo: linha.cargo,
    uf: linha.uf,
    ala: linha.ala_id && linha.ala ? { id: linha.ala_id, nome: linha.ala } : null,
  };
}

/**
 * Lista para o select "responsável" e a tela Equipe: só quem está ativo.
 * apenasDoPlantao = true: só quem está escalado no plantão de agora.
 */
export async function listarEnfermeiros(apenasDoPlantao = false): Promise<EnfermeiroResumo[]> {
  const parametros: unknown[] = [];
  let filtroPlantao = '';

  if (apenasDoPlantao) {
    const { data, turno } = EscalaPlantao.plantaoAtual(env.turnos);
    parametros.push(data, turno);
    filtroPlantao = `AND EXISTS (
      SELECT 1 FROM escalas s
       WHERE s.enfermeiro_id = e.id AND s.data = $1 AND s.turno = $2)`;
  }

  const linhas = await query<EnfermeiroRow>(
    `${SELECT_ENFERMEIRO}
      WHERE e.ativo ${filtroPlantao}
      ORDER BY e.nome`,
    parametros,
  );
  return linhas.map(paraResumo);
}

// Senha provisória legível: sem 0/O, 1/l/I, para não confundir ao ditar ou copiar
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const TAMANHO_SENHA = 10;

function gerarSenhaProvisoria(): string {
  let senha = '';
  for (let i = 0; i < TAMANHO_SENHA; i++) senha += ALFABETO[randomInt(ALFABETO.length)];
  return senha;
}

/** POST /enfermeiros: cadastra com senha provisória, que deve ser trocada no 1º acesso. */
export async function criarEnfermeiro(dados: NovoEnfermeiroInput): Promise<EnfermeiroCriadoDTO> {
  const ala = await garantirExiste('ala', dados.ala_id, 422);

  const [existente] = await query<{ email: string; coren: string }>(
    'SELECT email, coren FROM enfermeiros WHERE email = $1 OR coren = $2',
    [dados.email, dados.coren],
  );
  if (existente) {
    const campo = existente.coren === dados.coren ? 'coren' : 'email';
    throw new AppError(409, 'ENFERMEIRO_JA_CADASTRADO', 'Já existe um enfermeiro com este Coren ou e-mail.', [
      { campo, mensagem: campo === 'coren' ? 'Coren já cadastrado.' : 'E-mail já cadastrado.' },
    ]);
  }

  const senhaProvisoria = gerarSenhaProvisoria();
  const hash = await bcrypt.hash(senhaProvisoria, 10);

  const [linha] = await query<{ id: Uuid }>(
    `INSERT INTO enfermeiros (nome, email, coren, uf, ala_id, cargo, password_hash, trocar_senha)
     VALUES ($1, $2, $3, $4, $5, 'enfermeiro', $6, true)
     RETURNING id`,
    [dados.nome, dados.email, dados.coren, dados.uf, ala.id, hash],
  );

  return {
    id: linha.id,
    nome: dados.nome,
    coren: dados.coren,
    cargo: 'enfermeiro',
    uf: dados.uf,
    ala: { id: ala.id, nome: ala.nome } satisfies Referencia,
    email: dados.email,
    senha_provisoria: senhaProvisoria, // única vez em que a senha aparece
  };
}

/**
 * DELETE /enfermeiros/:id: "exclui" desativando (o histórico continua com o nome dele).
 * Ele perde o acesso e os leitos dele ficam sem enfermeiro designado.
 */
export async function desativarEnfermeiro(
  id: Uuid,
  usuario: UsuarioToken,
): Promise<{ id: Uuid; nome: string; leitos_liberados: string[] }> {
  if (id === usuario.id) {
    throw new AppError(422, 'NAO_PODE_EXCLUIR_A_SI_MESMO', 'Você não pode excluir o seu próprio cadastro.');
  }

  return transacao(async (client) => {
    const { rows: [alvo] } = await client.query<{ nome: string; cargo: string }>(
      'SELECT nome, cargo FROM enfermeiros WHERE id = $1 AND ativo FOR UPDATE',
      [id],
    );
    if (!alvo) {
      throw new AppError(404, 'ENFERMEIRO_NAO_ENCONTRADO', `O enfermeiro ${id} não existe ou já foi excluído.`);
    }
    if (alvo.cargo === 'chefe') {
      throw new AppError(422, 'CHEFE_NAO_PODE_SER_EXCLUIDO', 'Um chefe de enfermagem não pode ser excluído por esta tela.');
    }

    await client.query('UPDATE enfermeiros SET ativo = false WHERE id = $1', [id]);

    const { rows: leitos } = await client.query<{ codigo: string }>(
      `UPDATE pacientes p
          SET enfermeiro_id = NULL
         FROM leitos l
        WHERE l.id = p.leito_id AND p.enfermeiro_id = $1
        RETURNING l.codigo`,
      [id],
    );
    // pacientes sem leito também perdem o responsável
    await client.query('UPDATE pacientes SET enfermeiro_id = NULL WHERE enfermeiro_id = $1', [id]);

    return { id, nome: alvo.nome, leitos_liberados: leitos.map((l) => l.codigo).sort() };
  });
}