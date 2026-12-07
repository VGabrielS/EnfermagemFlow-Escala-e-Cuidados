import { Pool, PoolClient, QueryResultRow, types } from 'pg';
import { env } from './env.js';

// Colunas DATE (ex.: escalas.data) chegam como texto "2026-12-04".
// Sem isso o driver criaria um Date à meia-noite UTC, que no Brasil vira o dia anterior.
types.setTypeParser(types.builtins.DATE, (valor) => valor);

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,                        // no máximo 10 conexões simultâneas
  idleTimeoutMillis: 30_000,      // fecha conexões ociosas após 30 s
  connectionTimeoutMillis: 5_000, // desiste de conectar após 5 s
  // Fuso da SESSÃO: um horario_limite enviado sem fuso ("2026-12-04T14:30")
  // é interpretado no horário do hospital, e CURRENT_DATE usa o dia local.
  options: `-c timezone=${env.timezone}`,
});

// Erro em conexão ociosa (ex.: PostgreSQL reiniciou). Sem este listener o Node encerraria o processo.
pool.on('error', (erro) => {
  console.error('[database] Erro inesperado em conexão ociosa do PostgreSQL:', erro.message);
});

export async function query<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  const resultado = await pool.query<T>(sql, params);
  return resultado.rows;
}

/** Executa vários comandos como uma unidade: se um falhar, nenhum é gravado. */
export async function transacao<T>(trabalho: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await trabalho(client);
    await client.query('COMMIT');
    return resultado;
  } catch (erro) {
    await client.query('ROLLBACK');
    throw erro;
  } finally {
    client.release();
  }
}

export async function testarConexao(): Promise<void> {
  const [linha] = await query<{ versao: string }>('SELECT version() AS versao');
  console.log(`[database] Conectado ao PostgreSQL (${linha.versao.split(',')[0]})`);
}
