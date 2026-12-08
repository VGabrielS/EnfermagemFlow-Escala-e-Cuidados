 import { Cargo, Referencia, Uuid } from './tipos.js';

  // Os valores precisam ser IDÊNTICOS ao tipo_registro_enum do schema.sql.
  export const TIPOS_REGISTRO = ['evolucao', 'intercorrencia', 'observacao', 'cuidado_concluido'] as const;
  export type TipoRegistro = (typeof TIPOS_REGISTRO)[number];

  // Tipos que o enfermeiro pode criar pelo POST. "cuidado_concluido" nasce ao concluir uma tarefa.
  export const TIPOS_REGISTRO_MANUAL = ['evolucao', 'intercorrencia'] as const satisfies readonly TipoRegistro[];
  export type TipoRegistroManual = (typeof TIPOS_REGISTRO_MANUAL)[number];

  /** Uma medicação prescrita, com horários já formatados ("20:00"). */
  export interface MedicacaoDTO {
    id: Uuid;
    nome: string;
    horarios: string[];
  }

  /** Linha da consulta de pacientes (colunas soltas, snake_case). */
  export interface PacienteRow {
    id: Uuid;
    nome: string;
    data_nascimento: string | null; // DATE chega como texto "AAAA-MM-DD" (ver database.ts)
    idade: number | null;           // calculada no SQL; null se não houver data de nascimento
    quadro_clinico: string | null;
    pontos_atencao: string[];       // text[] -> o driver pg já converte para array
    leito_id: Uuid | null;          // LEFT JOIN: o paciente pode estar sem leito
    leito: string | null;
    ala_id: Uuid | null;
    ala: string | null;
    enfermeiro_id: Uuid | null;
    enfermeiro: string | null;
    medicacoes: MedicacaoDTO[];     // json_agg -> o driver pg já converte para array de objetos
  }

  /** JSON de um paciente na resposta da API. */
  export interface PacienteDTO {
    id: Uuid;
    nome: string;
    data_nascimento: string | null;
    idade: number | null;
    quadro_clinico: string | null;
    pontos_atencao: string[];
    leito: { id: Uuid; codigo: string } | null;
    ala: Referencia | null;
    enfermeiro: Referencia | null;
    medicacoes: MedicacaoDTO[];
  }

  /** Linha da consulta de registros (histórico). */
  export interface RegistroRow {
    id: Uuid;
    paciente_id: Uuid;
    tipo: TipoRegistro;
    texto: string;
    tarefa_id: Uuid | null;
    created_at: Date;               // timestamptz -> o driver entrega um Date
    autor_id: Uuid | null;
    autor: string | null;
  }

  /** JSON de um registro na resposta da API. */
  export interface RegistroDTO {
    id: Uuid;
    paciente_id: Uuid;
    tipo: TipoRegistro;
    texto: string;
    autor: Referencia | null;
    tarefa_id: Uuid | null;
    created_at: string;             // ISO 8601
  }

  /** Corpo já validado do POST /pacientes/:id/registros. */
  export interface NovoRegistroInput {
    tipo: TipoRegistroManual;
    texto: string;
  }

  /** Enfermeiro para o select "responsável" (sem e-mail nem hash de senha). */
  export interface EnfermeiroResumo {
    id: Uuid;
    nome: string;
    coren: string;
    cargo: Cargo;
  }