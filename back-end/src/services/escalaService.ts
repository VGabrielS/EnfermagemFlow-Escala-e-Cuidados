import { query, transacao } from "../config/database.js";
import { env } from "../config/env.js";
import { EscalaPlantao } from "../models/escalaplantao.js";
import {
  EscalaRow,
  Plantao,
  Referencia,
  Turno,
  Uuid,
  UsuarioToken,
} from "../models/tipos.js";
import { AppError } from "../utils/AppError.js";
import { gravarRelatorio } from "./relatorioService.js";

const COLUNAS_ESCALA = `e.id, e.data, e.turno, e.ala_id, a.nome AS ala, e.iniciado_em, e.encerrado_em`;

/** Recorte de tempo de um plantão (+ a equipe escalada, quando a ala é informada). */
export async function montarPlantao(
  data: string,
  turno: Turno,
  alaId?: Uuid,
): Promise<Plantao> {
  const { inicio, fim } = EscalaPlantao.periodoDoTurno(data, turno, env.turnos);
  const plantao: Plantao = { data, turno, inicio, fim };

  if (alaId) {
    plantao.alaId = alaId;
    plantao.equipe = await query<Referencia>(
      `SELECT e.id, e.nome
         FROM escalas s
         JOIN enfermeiros e ON e.id = s.enfermeiro_id
        WHERE s.ala_id = $1 AND s.data = $2 AND s.turno = $3
        ORDER BY e.nome`,
      [alaId, data, turno],
    );
  }
  return plantao;
}

/**
 * Chamado no login ("Entrar no plantão"): acha a escala do enfermeiro para o plantão de AGORA
 * e marca o início. O COALESCE mantém o horário original se ele entrar de novo.
 * Sem escala (ou plantão já encerrado) retorna null.
 */
export async function iniciarPlantaoAtual(
  enfermeiroId: Uuid,
): Promise<EscalaRow | null> {
  const { data, turno } = EscalaPlantao.plantaoAtual(env.turnos);
  const [linha] = await query<EscalaRow>(
    `UPDATE escalas e
        SET iniciado_em = COALESCE(e.iniciado_em, now())
       FROM alas a
      WHERE a.id = e.ala_id
        AND e.enfermeiro_id = $1 AND e.data = $2 AND e.turno = $3
        AND e.encerrado_em IS NULL
      RETURNING ${COLUNAS_ESCALA}`,
    [enfermeiroId, data, turno],
  );
  return linha ?? null;
}

/** Escala do usuário logado: a do token, ou (se ele logou sem escala) a do plantão atual. */
export async function obterEscala(
  usuario: UsuarioToken,
): Promise<EscalaRow | null> {
  if (usuario.escalaId) {
    const [linha] = await query<EscalaRow>(
      `SELECT ${COLUNAS_ESCALA} FROM escalas e JOIN alas a ON a.id = e.ala_id
        WHERE e.id = $1 AND e.enfermeiro_id = $2`,
      [usuario.escalaId, usuario.id],
    );
    return linha ?? null;
  }
  const { data, turno } = EscalaPlantao.plantaoAtual(env.turnos);
  const [linha] = await query<EscalaRow>(
    `SELECT ${COLUNAS_ESCALA} FROM escalas e JOIN alas a ON a.id = e.ala_id
      WHERE e.enfermeiro_id = $1 AND e.data = $2 AND e.turno = $3`,
    [usuario.id, data, turno],
  );
  return linha ?? null;
}

export async function exigirEscala(usuario: UsuarioToken): Promise<EscalaRow> {
  const escala = await obterEscala(usuario);
  if (!escala) {
    throw new AppError(
      404,
      "SEM_PLANTAO",
      "Você não está escalado para este plantão.",
    );
  }
  return escala;
}

/**
 * Depois de "Encerrar plantão", a pessoa não registra nem conclui mais nada naquele plantão.
 * Quem não tem escala agora (ex.: chefe fora da escala) não é bloqueado.
 */
export async function garantirPlantaoAberto(
  usuario: UsuarioToken,
): Promise<void> {
  const escala = await obterEscala(usuario);
  if (escala?.encerrado_em) {
    throw new AppError(
      409,
      "PLANTAO_ENCERRADO",
      "Seu plantão já foi encerrado. Não é possível registrar nem concluir cuidados.",
    );
  }
}

/**
 * "Encerrar plantão": só vale se o plantão foi iniciado e ainda está aberto.
 * Na mesma transação grava o relatório final de turno: ou faz os dois, ou nenhum.
 */
export async function encerrarPlantao(
  usuario: UsuarioToken,
): Promise<EscalaRow> {
  const escala = await exigirEscala(usuario);

  return transacao(async (client) => {
    const {
      rows: [linha],
    } = await client.query<EscalaRow>(
      `UPDATE escalas e
          SET encerrado_em = now()
         FROM alas a
        WHERE a.id = e.ala_id AND e.id = $1
          AND e.iniciado_em IS NOT NULL AND e.encerrado_em IS NULL
        RETURNING ${COLUNAS_ESCALA}`,
      [escala.id],
    );
    if (!linha) {
      throw new AppError(
        409,
        "PLANTAO_NAO_ENCERRAVEL",
        "O plantão não foi iniciado ou já foi encerrado.",
      );
    }

    await gravarRelatorio(client, linha, usuario);
    return linha;
  });
}
