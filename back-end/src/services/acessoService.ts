import { query } from '../config/database.js';
import { UsuarioToken, Uuid } from '../models/tipos.js';
import { AppError } from '../utils/AppError.js';

/**
 * Quem vê o quê:
 * - chefe: todos os pacientes e tarefas;
 * - enfermeiro: só os pacientes sob responsabilidade dele (pacientes.enfermeiro_id)
 *   e as tarefas desses pacientes ou em que ele é o responsável (tarefas.enfermeiro_id).
 * O front já mostra só isso; aqui a regra vale também para quem chama a API direto.
 */

const semAcesso = () =>
  new AppError(403, 'SEM_ACESSO_PACIENTE', 'Este paciente não está sob sua responsabilidade.');

/** Paciente: chefe passa; enfermeiro só se for responsável pelo paciente ou por alguma tarefa dele. */
export async function garantirAcessoPaciente(usuario: UsuarioToken, pacienteId: Uuid): Promise<void> {
  if (usuario.cargo === 'chefe') return;

  const [linha] = await query<{ permitido: boolean }>(
    `SELECT p.enfermeiro_id = $2
            OR EXISTS (SELECT 1 FROM tarefas t WHERE t.paciente_id = p.id AND t.enfermeiro_id = $2) AS permitido
       FROM pacientes p
      WHERE p.id = $1`,
    [pacienteId, usuario.id],
  );
  if (!linha) throw new AppError(404, 'PACIENTE_NAO_ENCONTRADO', `O paciente ${pacienteId} não existe.`);
  if (!linha.permitido) throw semAcesso();
}

/** Tarefa: chefe passa; enfermeiro só se o paciente for dele ou se ele for o responsável pela tarefa. */
export async function garantirAcessoTarefa(usuario: UsuarioToken, tarefaId: Uuid): Promise<void> {
  if (usuario.cargo === 'chefe') return;

  const [linha] = await query<{ permitido: boolean }>(
    `SELECT (p.enfermeiro_id = $2 OR t.enfermeiro_id = $2) AS permitido
       FROM tarefas t
       JOIN pacientes p ON p.id = t.paciente_id
      WHERE t.id = $1`,
    [tarefaId, usuario.id],
  );
  if (!linha) throw new AppError(404, 'TAREFA_NAO_ENCONTRADA', `A tarefa ${tarefaId} não existe.`);
  if (!linha.permitido) throw semAcesso();
}