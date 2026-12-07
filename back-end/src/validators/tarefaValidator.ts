import { CATEGORIAS, Categoria, PRIORIDADES, Prioridade, STATUS_TAREFA, StatusTarefa, TURNOS, Turno, Uuid } from '../models/tipos.js';
import { AppError, DetalheErro } from '../utils/AppError.js';

const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// "2026-12-04T14:30", "2026-12-04 14:30:00", "2026-12-04T14:30:00-03:00", "2026-12-04T17:30:00.000Z"
const REGEX_DATA_HORA =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(Z|[+-]\d{2}:?\d{2})?$/;
const REGEX_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const LIMITE_TAREFA = 200; // tarefas.tarefa é varchar(200)

export interface NovaTarefaInput {
  tarefa: string;
  categoria: Categoria;
  prioridade: Prioridade;
  procedimento: string;
  horario_limite: string;
  paciente_id: Uuid;
  enfermeiro_id: Uuid | null;
}

export interface FiltrosTarefa {
  ala_id?: Uuid;
  leito_id?: Uuid;
  enfermeiro_id?: Uuid;
  status?: StatusTarefa;
  prioridade?: Prioridade;
  categoria?: Categoria;
  atrasada?: boolean;
  data?: string;
  turno?: Turno;
}

export function ehUuid(valor: unknown): valor is string {
  return typeof valor === 'string' && REGEX_UUID.test(valor);
}

function dataExiste(ano: number, mes: number, dia: number): boolean {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/** Confere formato E valores (rejeita 30/02, 25:00, 14:61...). */
export function ehDataHoraValida(valor: string): boolean {
  const m = REGEX_DATA_HORA.exec(valor);
  if (!m) return false;
  const [ano, mes, dia, hora, min, seg] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? '0'].map(Number);
  return dataExiste(ano, mes, dia) && hora <= 23 && min <= 59 && seg <= 59;
}

function ehDataValida(valor: string): boolean {
  const m = REGEX_DATA.exec(valor);
  return m !== null && dataExiste(Number(m[1]), Number(m[2]), Number(m[3]));
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

function vazio(valor: unknown): boolean {
  return valor === undefined || valor === null || (typeof valor === 'string' && valor.trim() === '');
}

function deEnum<T extends string>(lista: readonly T[], valor: unknown, campo: string, erros: DetalheErro[]): T | undefined {
  if (vazio(valor)) return undefined;
  if (typeof valor === 'string' && (lista as readonly string[]).includes(valor)) return valor as T;
  erros.push({ campo, mensagem: `Valor inválido "${String(valor)}". Use: ${lista.join(', ')}.` });
  return undefined;
}

function deUuid(valor: unknown, campo: string, erros: DetalheErro[]): Uuid | undefined {
  if (vazio(valor)) return undefined;
  if (ehUuid(valor)) return valor.toLowerCase();
  erros.push({ campo, mensagem: `"${String(valor)}" não é um UUID válido.` });
  return undefined;
}

export function validarNovaTarefa(body: unknown): NovaTarefaInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppError(400, 'CORPO_INVALIDO', 'O corpo da requisição deve ser um objeto JSON.');
  }
  const dados = body as Record<string, unknown>;
  const erros: DetalheErro[] = [];

  const tarefa = texto(dados.tarefa);
  if (!tarefa) erros.push({ campo: 'tarefa', mensagem: 'O nome da tarefa é obrigatório.' });
  else if (tarefa.length > LIMITE_TAREFA) {
    erros.push({ campo: 'tarefa', mensagem: `A tarefa deve ter no máximo ${LIMITE_TAREFA} caracteres.` });
  }

  const categoria = deEnum(CATEGORIAS, dados.categoria, 'categoria', erros);
  if (vazio(dados.categoria)) erros.push({ campo: 'categoria', mensagem: 'A categoria é obrigatória.' });

  const prioridade = deEnum(PRIORIDADES, dados.prioridade, 'prioridade', erros) ?? 'normal'; // DEFAULT do banco

  // A coluna aceita NULL, mas o formulário "Novo cuidado" exige o procedimento.
  const procedimento = texto(dados.procedimento);
  if (!procedimento) erros.push({ campo: 'procedimento', mensagem: 'A descrição do procedimento é obrigatória.' });

  // A coluna aceita NULL, mas sem prazo não há alerta de atraso (RF03), então é exigido.
  const horarioLimite = texto(dados.horario_limite);
  if (!horarioLimite) {
    erros.push({ campo: 'horario_limite', mensagem: 'O horário limite é obrigatório.' });
  } else if (!ehDataHoraValida(horarioLimite)) {
    erros.push({
      campo: 'horario_limite',
      mensagem: 'Horário limite inválido. Use data e hora, ex.: 2026-12-04T14:30 (horário local) ou com fuso.',
    });
  }

  const pacienteId = deUuid(dados.paciente_id, 'paciente_id', erros);
  if (vazio(dados.paciente_id)) erros.push({ campo: 'paciente_id', mensagem: 'O paciente é obrigatório.' });

  const enfermeiroId = deUuid(dados.enfermeiro_id, 'enfermeiro_id', erros) ?? null; // opcional no banco

  if (!vazio(dados.status)) {
    erros.push({ campo: 'status', mensagem: 'Não envie status: toda tarefa nova começa como pendente.' });
  }

  if (erros.length > 0) {
    throw new AppError(400, 'DADOS_INVALIDOS', 'Os dados da tarefa são inválidos.', erros);
  }
  return {
    tarefa,
    categoria: categoria!,
    prioridade,
    procedimento,
    horario_limite: horarioLimite,
    paciente_id: pacienteId!,
    enfermeiro_id: enfermeiroId,
  };
}

export function validarFiltros(q: Record<string, unknown>): FiltrosTarefa {
  const erros: DetalheErro[] = [];
  const filtros: FiltrosTarefa = {
    ala_id: deUuid(q.ala_id, 'ala_id', erros),
    leito_id: deUuid(q.leito_id, 'leito_id', erros),
    enfermeiro_id: deUuid(q.enfermeiro_id, 'enfermeiro_id', erros),
    status: deEnum(STATUS_TAREFA, q.status, 'status', erros),
    prioridade: deEnum(PRIORIDADES, q.prioridade, 'prioridade', erros),
    categoria: deEnum(CATEGORIAS, q.categoria, 'categoria', erros),
    turno: deEnum(TURNOS, q.turno, 'turno', erros),
  };

  if (!vazio(q.atrasada)) {
    if (q.atrasada === 'true' || q.atrasada === 'false') filtros.atrasada = q.atrasada === 'true';
    else erros.push({ campo: 'atrasada', mensagem: 'Use atrasada=true ou atrasada=false.' });
  }

  if (!vazio(q.data)) {
    if (typeof q.data === 'string' && ehDataValida(q.data)) filtros.data = q.data;
    else erros.push({ campo: 'data', mensagem: 'Data inválida. Use AAAA-MM-DD.' });
  }
  // Um plantão é sempre data + turno (como na tabela escalas)
  if (!vazio(q.data) !== !vazio(q.turno)) {
    erros.push({ campo: 'data/turno', mensagem: 'Para filtrar por plantão, informe data e turno juntos.' });
  }

  if (erros.length > 0) throw new AppError(400, 'FILTRO_INVALIDO', 'Os filtros informados são inválidos.', erros);
  return Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== undefined)) as FiltrosTarefa;
}

export function validarId(valor: unknown): Uuid {
  if (!ehUuid(valor)) {
    throw new AppError(400, 'UUID_INVALIDO', 'O id informado não é um UUID válido.', [
      { campo: 'id', mensagem: `Valor recebido: "${String(valor)}".` },
    ]);
  }
  return valor.toLowerCase();
}