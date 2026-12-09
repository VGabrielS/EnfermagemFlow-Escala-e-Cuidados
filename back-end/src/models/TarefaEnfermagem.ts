import {
  DadosTarefaInvalidosError,
  TarefaCanceladaError,
  TarefaJaConcluidaError,
} from "./erros.js";
import {
  CATEGORIAS,
  Categoria,
  DadosTarefa,
  PRIORIDADES,
  Prioridade,
  Referencia,
  STATUS_TAREFA,
  StatusTarefa,
  TarefaDTO,
  TarefaRow,
  Uuid,
} from "./tipos.js";

export class TarefaEnfermagem {
  readonly id: Uuid;
  readonly tarefa: string;
  readonly categoria: Categoria;
  readonly prioridade: Prioridade;
  readonly procedimento: string | null;
  readonly horarioLimite: Date | null;
  readonly repassadaDe: Date | null;
  readonly paciente: Referencia;
  readonly leito: { id: Uuid; codigo: string } | null;
  readonly ala: Referencia | null;
  readonly enfermeiro: Referencia | null;
  readonly criadoEm: Date | null;
  readonly atualizadoEm: Date | null;

  // Privados: ninguém de fora altera estes campos sem passar pelas regras abaixo.
  private _status: StatusTarefa;
  private _materialConfirmado: boolean;
  private _concluidaEm: Date | null;
  private _concluidaPor: Referencia | null;

  constructor(dados: DadosTarefa) {
    if (!dados.id)
      throw new DadosTarefaInvalidosError("O id da tarefa é obrigatório.");
    if (!dados.tarefa?.trim())
      throw new DadosTarefaInvalidosError("O nome da tarefa é obrigatório.");
    if (!CATEGORIAS.includes(dados.categoria)) {
      throw new DadosTarefaInvalidosError(
        `Categoria inválida: ${dados.categoria}.`,
      );
    }
    if (!PRIORIDADES.includes(dados.prioridade)) {
      throw new DadosTarefaInvalidosError(
        `Prioridade inválida: ${dados.prioridade}.`,
      );
    }
    if (!STATUS_TAREFA.includes(dados.status)) {
      throw new DadosTarefaInvalidosError(`Status inválido: ${dados.status}.`);
    }
    if (
      dados.horarioLimite !== null &&
      Number.isNaN(dados.horarioLimite.getTime())
    ) {
      throw new DadosTarefaInvalidosError("Horário limite inválido.");
    }

    this.id = dados.id;
    this.tarefa = dados.tarefa.trim();
    this.categoria = dados.categoria;
    this.prioridade = dados.prioridade;
    this.procedimento = dados.procedimento;
    this.horarioLimite = dados.horarioLimite;
    this.repassadaDe = dados.repassadaDe ?? null;
    this.paciente = dados.paciente;
    this.leito = dados.leito;
    this.ala = dados.ala;
    this.enfermeiro = dados.enfermeiro;
    this.criadoEm = dados.criadoEm ?? null;
    this.atualizadoEm = dados.atualizadoEm ?? null;
    this._status = dados.status;
    this._materialConfirmado = dados.materialConfirmado;
    this._concluidaEm = dados.concluidaEm;
    this._concluidaPor = dados.concluidaPor;
  }

  /** Linha do banco (colunas soltas, snake_case) -> objeto do domínio (relações agrupadas). */
  static fromRow(row: TarefaRow): TarefaEnfermagem {
    return new TarefaEnfermagem({
      id: row.id,
      tarefa: row.tarefa,
      categoria: row.categoria,
      prioridade: row.prioridade,
      procedimento: row.procedimento,
      horarioLimite: row.horario_limite,
      status: row.status,
      materialConfirmado: row.material_confirmado,
      concluidaEm: row.concluida_em,
      concluidaPor:
        row.concluida_por_id && row.concluida_por
          ? { id: row.concluida_por_id, nome: row.concluida_por }
          : null,
      repassadaDe: row.repassada_de,
      paciente: { id: row.paciente_id, nome: row.paciente },
      leito:
        row.leito_id && row.leito
          ? { id: row.leito_id, codigo: row.leito }
          : null,
      ala: row.ala_id && row.ala ? { id: row.ala_id, nome: row.ala } : null,
      enfermeiro:
        row.enfermeiro_id && row.enfermeiro
          ? { id: row.enfermeiro_id, nome: row.enfermeiro }
          : null,
      criadoEm: row.created_at,
      atualizadoEm: row.updated_at,
    });
  }

  get status(): StatusTarefa {
    return this._status;
  }

  get materialConfirmado(): boolean {
    return this._materialConfirmado;
  }

  /** Ainda precisa ser feita? (só "pendente") */
  get emAberto(): boolean {
    return this._status === "pendente";
  }

  /** Etapa 1 do cuidado ("Separar o material"). Só vale para tarefa em aberto. */
  confirmarMaterial(): this {
    this.garantirEmAberto();
    this._materialConfirmado = true;
    return this;
  }

  /** Etapa 2 ("Aplicar no paciente"). Concluir já implica material separado, como no front. */
  concluir(por: Referencia | null = null, quando: Date = new Date()): this {
    this.garantirEmAberto();
    this._status = "concluida";
    this._materialConfirmado = true;
    this._concluidaEm = quando;
    this._concluidaPor = por;
    return this;
  }

  private garantirEmAberto(): void {
    if (this._status === "concluida") throw new TarefaJaConcluidaError(this.id);
    if (this._status === "cancelada") throw new TarefaCanceladaError(this.id);
  }

  /**
   * Atrasada = em aberto + horario_limite (data e hora) já passou.
   * Concluída, cancelada ou sem horario_limite: nunca atrasada.
   */
  estaAtrasada(agora: Date = new Date()): boolean {
    if (!this.emAberto || this.horarioLimite === null) return false;
    return agora.getTime() > this.horarioLimite.getTime();
  }

  /** Minutos até o prazo (negativo = atrasada). null se não houver prazo ou se já foi fechada. */
  minutosParaPrazo(agora: Date = new Date()): number | null {
    if (!this.emAberto || this.horarioLimite === null) return null;
    return Math.round(
      (this.horarioLimite.getTime() - agora.getTime()) / 60_000,
    );
  }

  toDTO(agora: Date = new Date()): TarefaDTO {
    return {
      id: this.id,
      tarefa: this.tarefa,
      categoria: this.categoria,
      prioridade: this.prioridade,
      procedimento: this.procedimento,
      horario_limite: this.horarioLimite?.toISOString() ?? null,
      status: this._status,
      material_confirmado: this._materialConfirmado,
      concluida_em: this._concluidaEm?.toISOString() ?? null,
      concluida_por: this._concluidaPor,
      repassada_de: this.repassadaDe?.toISOString() ?? null,
      atrasada: this.estaAtrasada(agora),
      minutos_para_prazo: this.minutosParaPrazo(agora),
      paciente: this.paciente,
      leito: this.leito,
      ala: this.ala,
      enfermeiro: this.enfermeiro,
      created_at: this.criadoEm?.toISOString() ?? null,
      updated_at: this.atualizadoEm?.toISOString() ?? null,
    };
  }
}
