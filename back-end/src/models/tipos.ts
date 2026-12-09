// Os valores abaixo precisam ser IDÊNTICOS aos ENUMs do schema.sql.
export const CATEGORIAS = [
  "medicacao",
  "sinais_vitais",
  "curativo",
  "mobilizacao",
  "exames",
  "outros",
] as const; // categoria_enum
export type Categoria = (typeof CATEGORIAS)[number];

export const PRIORIDADES = ["normal", "alta"] as const; // prioridade_enum
export type Prioridade = (typeof PRIORIDADES)[number];

export const STATUS_TAREFA = ["pendente", "concluida", "cancelada"] as const; // status_tarefa_enum
export type StatusTarefa = (typeof STATUS_TAREFA)[number];

export const TURNOS = ["diurno", "noturno"] as const; // turno_enum (plantões de 12h)
export type Turno = (typeof TURNOS)[number];

export const CARGOS = ["enfermeiro", "chefe"] as const; // cargo_enum
export type Cargo = (typeof CARGOS)[number];

export type Uuid = string;

export interface Referencia {
  id: Uuid;
  nome: string;
}

export interface AlaRow {
  id: Uuid;
  nome: string;
}

/** Quem está logado: vem de dentro do token JWT. */
export interface UsuarioToken {
  id: Uuid;
  cargo: Cargo;
  escalaId: Uuid | null; // plantão iniciado no login (null = entrou sem escala)
}

/** Linha da consulta de tarefas (colunas soltas, snake_case). */
export interface TarefaRow {
  id: Uuid;
  tarefa: string;
  categoria: Categoria;
  prioridade: Prioridade;
  procedimento: string | null;
  horario_limite: Date | null; // timestamptz: o driver pg já entrega um Date
  status: StatusTarefa;
  material_confirmado: boolean;
  concluida_em: Date | null;
  concluida_por_id: Uuid | null;
  concluida_por: string | null;
  repassada_de: Date | null;
  paciente_id: Uuid;
  paciente: string;
  leito_id: Uuid | null; // LEFT JOIN: paciente pode estar sem leito
  leito: string | null;
  ala_id: Uuid | null;
  ala: string | null;
  enfermeiro_id: Uuid | null; // responsável (opcional)
  enfermeiro: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface DadosTarefa {
  id: Uuid;
  tarefa: string;
  categoria: Categoria;
  prioridade: Prioridade;
  procedimento: string | null;
  horarioLimite: Date | null;
  status: StatusTarefa;
  materialConfirmado: boolean;
  concluidaEm: Date | null;
  concluidaPor: Referencia | null;
  repassadaDe?: Date | null;
  paciente: Referencia;
  leito: { id: Uuid; codigo: string } | null;
  ala: Referencia | null;
  enfermeiro: Referencia | null;
  criadoEm?: Date;
  atualizadoEm?: Date;
}

/** JSON de uma tarefa na resposta da API (snake_case, como no banco). */
export interface TarefaDTO {
  id: Uuid;
  tarefa: string;
  categoria: Categoria;
  prioridade: Prioridade;
  procedimento: string | null;
  horario_limite: string | null; // ISO 8601
  status: StatusTarefa;
  material_confirmado: boolean; // etapa 1 do cuidado: "Separar o material"
  concluida_em: string | null;
  concluida_por: Referencia | null;
  repassada_de: string | null;
  atrasada: boolean; // calculado, não existe no banco
  minutos_para_prazo: number | null; // negativo = atrasada há X min; null = sem prazo ou já fechada
  paciente: Referencia;
  leito: { id: Uuid; codigo: string } | null;
  ala: Referencia | null;
  enfermeiro: Referencia | null;
  created_at: string | null;
  updated_at: string | null;
}

/** Uma linha da tabela escalas, com o nome da ala. */
export interface EscalaRow {
  id: Uuid;
  data: string; // "AAAA-MM-DD" (o tipo DATE é lido como texto)
  turno: Turno;
  ala_id: Uuid;
  ala: string;
  iniciado_em: Date | null;
  encerrado_em: Date | null;
}

/** Um plantão = ala (opcional) + data + turno, como na tabela escalas. */
export interface Plantao {
  data: string;
  turno: Turno;
  inicio: Date;
  fim: Date;
  alaId?: Uuid;
  equipe?: Referencia[]; // enfermeiros escalados (tabela escalas)
}

export interface IndicadoresPlantao {
  total: number;
  pendentes: number;
  concluidas: number;
  canceladas: number;
  atrasadas: number;
  percentual_conclusao: number; // concluídas / (total - canceladas) × 100
  calculado_em: string;
}
