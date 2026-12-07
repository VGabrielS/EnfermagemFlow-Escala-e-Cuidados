import { query } from '../config/database.js';
import { Referencia, Uuid } from '../models/tipos.js';
import { AppError } from '../utils/AppError.js';

// Nomes de tabela/coluna FIXOS (nunca vêm do usuário), por isso podem entrar no texto do SQL.
const ENTIDADES = {
  ala: { tabela: 'alas', coluna: 'nome', codigo: 'ALA_NAO_ENCONTRADA', rotulo: 'A ala', campo: 'ala_id' },
  leito: { tabela: 'leitos', coluna: 'codigo', codigo: 'LEITO_NAO_ENCONTRADO', rotulo: 'O leito', campo: 'leito_id' },
  paciente: { tabela: 'pacientes', coluna: 'nome', codigo: 'PACIENTE_NAO_ENCONTRADO', rotulo: 'O paciente', campo: 'paciente_id' },
  enfermeiro: { tabela: 'enfermeiros', coluna: 'nome', codigo: 'ENFERMEIRO_NAO_ENCONTRADO', rotulo: 'O enfermeiro', campo: 'enfermeiro_id' },
} as const;

export type Entidade = keyof typeof ENTIDADES;

/** status: 404 quando o id está num filtro/URL; 422 quando está no corpo de um cadastro. */
export async function garantirExiste(entidade: Entidade, id: Uuid, status: 404 | 422): Promise<Referencia> {
  const e = ENTIDADES[entidade];
  const [linha] = await query<Referencia>(`SELECT id, ${e.coluna} AS nome FROM ${e.tabela} WHERE id = $1`, [id]);
  if (!linha) {
    throw new AppError(status, e.codigo, `${e.rotulo} ${id} não existe.`, [
      { campo: e.campo, mensagem: 'Informe o id de um registro cadastrado.' },
    ]);
  }
  return linha;
}
