import { PoolClient } from 'pg';
import { query } from '../config/database.js';
import { env } from '../config/env.js';
import { EscalaPlantao } from '../models/escalaplantao.js';
import { EscalaRow, Referencia, Turno, UsuarioToken, Uuid } from '../models/tipos.js';

/** Um cuidado como estava no momento do encerramento. */
export interface CuidadoRelatorio {
  horario: string;          // "22:00" (hora local do hospital)
  leito: string | null;
  tarefa: string;
  responsavel: string;      // enfermeiro designado na tarefa ("—" se nenhum)
  concluida: boolean;
  diferenca_min: number;    // minutos entre o prazo e o encerramento (negativo = atrasado)
}

/** O que fica gravado em relatorios.conteudo. */
interface ConteudoRelatorio {
  leitos: string[];
  cuidados: CuidadoRelatorio[];
}

/** GET /relatorios: um item da página "Relatórios". */
export interface RelatorioDTO extends ConteudoRelatorio {
  id: Uuid;
  data: string;             // dia em que o plantão começou ("2026-12-08")
  turno: Turno;
  ala: string;              // ala da escala de quem encerrou
  enfermeiro: Referencia;   // quem encerrou
  todas_alas: boolean;      // relatório da chefe
  encerrado_em: string;     // ISO
}

/**
 * Monta e grava a "foto" do plantão. Chamado dentro da transação do "Encerrar plantão":
 * se a gravação falhar, o plantão não é encerrado.
 * - enfermeiro: leitos e cuidados dos pacientes sob responsabilidade dele;
 * - chefe: todas as alas.
 */
export async function gravarRelatorio(client: PoolClient, escala: EscalaRow, usuario: UsuarioToken): Promise<void> {
  const todasAlas = usuario.cargo === 'chefe';
  const { inicio, fim } = EscalaPlantao.periodoDoTurno(escala.data, escala.turno, env.turnos);
  const agora = new Date();

  // $4 = enfermeiro, ou null para a chefe (sem filtro)
  const filtroPaciente = 'AND ($4::uuid IS NULL OR p.enfermeiro_id = $4)';
  const enfermeiroFiltro = todasAlas ? null : usuario.id;

  const { rows: cuidados } = await client.query<CuidadoRelatorio>(
    `SELECT to_char(t.horario_limite AT TIME ZONE $5, 'HH24:MI')                      AS horario,
            l.codigo                                                                  AS leito,
            t.tarefa,
            COALESCE(r.nome, '—')                                                     AS responsavel,
            t.status = 'concluida'                                                    AS concluida,
            floor(extract(epoch FROM (t.horario_limite - $3::timestamptz)) / 60)::int AS diferenca_min
       FROM tarefas t
       JOIN pacientes p        ON p.id = t.paciente_id
       LEFT JOIN leitos l      ON l.id = p.leito_id
       LEFT JOIN enfermeiros r ON r.id = t.enfermeiro_id
      WHERE t.horario_limite >= $1 AND t.horario_limite < $2
        AND t.status <> 'cancelada'
        ${filtroPaciente}
      ORDER BY t.horario_limite, l.codigo, t.tarefa`,
    [inicio, fim, agora, enfermeiroFiltro, env.timezone],
  );

  const { rows: leitos } = await client.query<{ codigo: string }>(
    `SELECT l.codigo
       FROM pacientes p JOIN leitos l ON l.id = p.leito_id
      WHERE ($1::uuid IS NULL OR p.enfermeiro_id = $1)
      ORDER BY l.codigo`,
    [enfermeiroFiltro],
  );

  const conteudo: ConteudoRelatorio = { leitos: leitos.map((l) => l.codigo), cuidados };

  await client.query(
    `INSERT INTO relatorios (escala_id, enfermeiro_id, todas_alas, conteudo, created_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [escala.id, usuario.id, todasAlas, JSON.stringify(conteudo), agora],
  );
}

/** Página "Relatórios": o enfermeiro vê os dele; a chefe vê os de todos. Mais recentes primeiro. */
export async function listarRelatorios(usuario: UsuarioToken): Promise<RelatorioDTO[]> {
  const linhas = await query<{
    id: Uuid;
    data: string;
    turno: Turno;
    ala: string;
    enfermeiro_id: Uuid;
    enfermeiro: string;
    todas_alas: boolean;
    conteudo: ConteudoRelatorio;
    created_at: Date;
  }>(
    `SELECT r.id, s.data, s.turno, a.nome AS ala,
            e.id AS enfermeiro_id, e.nome AS enfermeiro,
            r.todas_alas, r.conteudo, r.created_at
       FROM relatorios r
       JOIN escalas s     ON s.id = r.escala_id
       JOIN alas a        ON a.id = s.ala_id
       JOIN enfermeiros e ON e.id = r.enfermeiro_id
      WHERE ($1::uuid IS NULL OR r.enfermeiro_id = $1)
      ORDER BY r.created_at DESC
      LIMIT 200`,
    [usuario.cargo === 'chefe' ? null : usuario.id],
  );

  return linhas.map((l) => ({
    id: l.id,
    data: l.data,
    turno: l.turno,
    ala: l.ala,
    enfermeiro: { id: l.enfermeiro_id, nome: l.enfermeiro },
    todas_alas: l.todas_alas,
    encerrado_em: l.created_at.toISOString(),
    leitos: l.conteudo.leitos,
    cuidados: l.conteudo.cuidados,
  }));
}