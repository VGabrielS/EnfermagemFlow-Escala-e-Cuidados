import { query, transacao } from "../config/database.js";
import { env } from "../config/env.js";
import { EscalaPlantao } from "../models/escalaplantao.js";
import { TarefaEnfermagem } from "../models/TarefaEnfermagem.js";
import { TarefaRow, UsuarioToken, Uuid } from "../models/tipos.js";
import { AppError } from "../utils/AppError.js";
import {
  FiltrosTarefa,
  NovaTarefaInput,
} from "../validators/tarefaValidator.js";
import { garantirExiste } from "./referenciaService.js";

// Uma tarefa "completa": com paciente, leito, ala, responsável e quem concluiu.
const SELECT_TAREFA = `
  SELECT t.id, t.tarefa, t.categoria, t.prioridade, t.procedimento, t.horario_limite, t.status,
         t.material_confirmado, t.concluida_em, t.repassada_de,
         c.id AS concluida_por_id, c.nome AS concluida_por,
         t.paciente_id, p.nome AS paciente,
         l.id AS leito_id, l.codigo AS leito,
         a.id AS ala_id, a.nome AS ala,
         e.id AS enfermeiro_id, e.nome AS enfermeiro,
         t.created_at, t.updated_at
    FROM tarefas t
    JOIN pacientes p        ON p.id = t.paciente_id
    LEFT JOIN leitos l      ON l.id = p.leito_id
    LEFT JOIN alas a        ON a.id = l.ala_id
    LEFT JOIN enfermeiros e ON e.id = t.enfermeiro_id
    LEFT JOIN enfermeiros c ON c.id = t.concluida_por`;

export async function listarTarefas(
  filtros: FiltrosTarefa,
  usuario?: UsuarioToken,
): Promise<TarefaEnfermagem[]> {
  const condicoes: string[] = [];
  const params: unknown[] = [];

  // Enfermeiro: só as tarefas dos pacientes dele ou em que ele é o responsável (chefe vê todas)
  if (usuario && usuario.cargo !== "chefe") {
    params.push(usuario.id);
    condicoes.push(
      `(p.enfermeiro_id = $${params.length} OR t.enfermeiro_id = $${params.length})`,
    );
  }

  const adicionar = (sql: string, valor: unknown) => {
    params.push(valor);
    condicoes.push(sql.replace("?", `$${params.length}`)); // só troca o "?" pelo $n: o valor nunca entra no SQL
  };

  if (filtros.ala_id) adicionar("l.ala_id = ?", filtros.ala_id);
  if (filtros.leito_id) adicionar("p.leito_id = ?", filtros.leito_id);
  if (filtros.enfermeiro_id)
    adicionar("t.enfermeiro_id = ?", filtros.enfermeiro_id);
  if (filtros.status) adicionar("t.status = ?", filtros.status);
  if (filtros.prioridade) adicionar("t.prioridade = ?", filtros.prioridade);
  if (filtros.categoria) adicionar("t.categoria = ?", filtros.categoria);
  if (filtros.atrasada !== undefined) {
    const atrasada = `(t.status = 'pendente' AND t.horario_limite IS NOT NULL AND t.horario_limite < now())`;
    condicoes.push(filtros.atrasada ? atrasada : `NOT ${atrasada}`);
  }
  if (filtros.data && filtros.turno) {
    const { inicio, fim } = EscalaPlantao.periodoDoTurno(
      filtros.data,
      filtros.turno,
      env.turnos,
    );
    adicionar("t.horario_limite >= ?", inicio);
    adicionar("t.horario_limite < ?", fim);
  }

  const where = condicoes.length > 0 ? `WHERE ${condicoes.join(" AND ")}` : "";
  const linhas = await query<TarefaRow>(
    `${SELECT_TAREFA} ${where} ORDER BY t.horario_limite NULLS LAST, t.tarefa`,
    params,
  );
  return linhas.map(TarefaEnfermagem.fromRow);
}

/** Tarefas com prazo dentro do plantão, de quem está logado (como responsável ou pelos pacientes dele). */
export async function listarTarefasDoPlantao(
  enfermeiroId: Uuid,
  inicio: Date,
  fim: Date,
): Promise<TarefaEnfermagem[]> {
  const linhas = await query<TarefaRow>(
    `${SELECT_TAREFA}
      WHERE t.horario_limite >= $1 AND t.horario_limite < $2
        AND (t.enfermeiro_id = $3 OR p.enfermeiro_id = $3)
      ORDER BY t.horario_limite, t.tarefa`,
    [inicio, fim, enfermeiroId],
  );
  return linhas.map(TarefaEnfermagem.fromRow);
}

export async function buscarTarefa(id: Uuid): Promise<TarefaEnfermagem> {
  const [linha] = await query<TarefaRow>(`${SELECT_TAREFA} WHERE t.id = $1`, [
    id,
  ]);
  if (!linha)
    throw new AppError(
      404,
      "TAREFA_NAO_ENCONTRADA",
      `A tarefa ${id} não existe.`,
    );
  return TarefaEnfermagem.fromRow(linha);
}

export async function criarTarefa(
  dados: NovaTarefaInput,
): Promise<TarefaEnfermagem> {
  await garantirExiste("paciente", dados.paciente_id, 422);
  if (dados.enfermeiro_id)
    await garantirExiste("enfermeiro", dados.enfermeiro_id, 422);

  const [criada] = await query<{ id: Uuid }>(
    `INSERT INTO tarefas (tarefa, categoria, prioridade, procedimento, horario_limite, paciente_id, enfermeiro_id)
     VALUES ($1, $2, $3, $4, $5::timestamptz, $6, $7)
     RETURNING id`,
    [
      dados.tarefa,
      dados.categoria,
      dados.prioridade,
      dados.procedimento,
      dados.horario_limite,
      dados.paciente_id,
      dados.enfermeiro_id,
    ],
  );
  return buscarTarefa(criada.id);
}

/** Etapa 1 do pop-up do cuidado: "Separar o material". */
export async function confirmarMaterial(id: Uuid): Promise<TarefaEnfermagem> {
  const tarefa = await buscarTarefa(id);
  tarefa.confirmarMaterial(); // lança erro se já concluída ou cancelada

  await query(
    `UPDATE tarefas SET material_confirmado = true WHERE id = $1 AND status = 'pendente'`,
    [id],
  );
  return buscarTarefa(id);
}

/**
 * Etapa 2 do pop-up do cuidado: "Aplicar no paciente".
 * Numa transação: conclui a tarefa E cria o registro "cuidado concluído" no histórico do paciente.
 */
export async function concluirTarefa(
  id: Uuid,
  usuario: UsuarioToken,
): Promise<TarefaEnfermagem> {
  const tarefa = await buscarTarefa(id);
  tarefa.concluir(); // valida a regra (lança erro se já concluída ou cancelada)

  await transacao(async (client) => {
    const resultado = await client.query(
      `UPDATE tarefas
          SET status = 'concluida', material_confirmado = true, concluida_em = now(), concluida_por = $2
        WHERE id = $1 AND status = 'pendente'`,
      [id, usuario.id],
    );
    // Duas pessoas concluindo ao mesmo tempo: só a primeira passa.
    if (resultado.rowCount === 0)
      throw new AppError(
        409,
        "TAREFA_JA_CONCLUIDA",
        `A tarefa ${id} já foi concluída.`,
      );

    await client.query(
      `INSERT INTO registros (paciente_id, tipo, texto, autor_id, tarefa_id)
       VALUES ($1, 'cuidado_concluido', $2, $3, $4)`,
      [tarefa.paciente.id, tarefa.tarefa, usuario.id, id],
    );
  });
  return buscarTarefa(id);
}
