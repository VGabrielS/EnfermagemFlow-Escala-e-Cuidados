import { TarefaDuplicadaError, TarefaForaDaEscalaError } from './erros.js';
import { TarefaEnfermagem } from './TarefaEnfermagem.js';
import { IndicadoresPlantao, Plantao, StatusTarefa, TarefaDTO, Turno, Uuid } from './tipos.js';

export type InicioTurnos = Record<Turno, string>; // ex.: { diurno: '07:00', noturno: '19:00' }

const doisDigitos = (n: number) => String(n).padStart(2, '0');

export class EscalaPlantao {
  // Map por id: busca rápida e impede tarefas repetidas.
  private readonly tarefas = new Map<Uuid, TarefaEnfermagem>();

  constructor(
    tarefasIniciais: TarefaEnfermagem[] = [],
    readonly plantao: Plantao | null = null, // null = visão geral, sem recorte de turno
  ) {
    tarefasIniciais.forEach((tarefa) => this.adicionar(tarefa));
  }

  /**
   * (data, turno) -> intervalo. Plantões de 12h: o diurno termina quando o noturno começa;
   * o noturno termina no início do diurno do dia SEGUINTE.
   * Ex.: ('2026-12-04', 'noturno') -> 04/12 19:00 até 05/12 07:00.
   */
  static periodoDoTurno(data: string, turno: Turno, inicios: InicioTurnos): { inicio: Date; fim: Date } {
    const [ano, mes, dia] = data.split('-').map(Number);
    const em = (diaDoMes: number, hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return new Date(ano, mes - 1, diaDoMes, h, m, 0, 0); // horário local (TZ do hospital)
    };
    switch (turno) {
      case 'diurno':
        return { inicio: em(dia, inicios.diurno), fim: em(dia, inicios.noturno) };
      case 'noturno':
        return { inicio: em(dia, inicios.noturno), fim: em(dia + 1, inicios.diurno) }; // Date ajusta fim de mês
    }
  }

  /**
   * Em qual plantão estamos agora? Depois da meia-noite e antes do início do diurno,
   * ainda é o plantão NOTURNO que começou no dia anterior.
   */
  static plantaoAtual(inicios: InicioTurnos, agora: Date = new Date()): { data: string; turno: Turno } {
    const minutos = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return h * 60 + m;
    };
    const atual = agora.getHours() * 60 + agora.getMinutes();
    const formatar = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;

    if (atual >= minutos(inicios.noturno)) return { data: formatar(agora), turno: 'noturno' };
    if (atual >= minutos(inicios.diurno)) return { data: formatar(agora), turno: 'diurno' };

    const ontem = new Date(agora);
    ontem.setDate(ontem.getDate() - 1);
    return { data: formatar(ontem), turno: 'noturno' };
  }

  adicionar(tarefa: TarefaEnfermagem): void {
    if (this.tarefas.has(tarefa.id)) throw new TarefaDuplicadaError(tarefa.id);
    this.tarefas.set(tarefa.id, tarefa);
  }

  /** Troca a versão de uma tarefa (ex.: relida do banco). Os indicadores refletem na hora. */
  atualizar(tarefa: TarefaEnfermagem): void {
    if (!this.tarefas.has(tarefa.id)) throw new TarefaForaDaEscalaError(tarefa.id);
    this.tarefas.set(tarefa.id, tarefa);
  }

  buscarPorId(id: Uuid): TarefaEnfermagem | undefined {
    return this.tarefas.get(id);
  }

  /** Prazo mais cedo primeiro; sem prazo vão para o fim. */
  listar(): TarefaEnfermagem[] {
    const prazo = (t: TarefaEnfermagem) => t.horarioLimite?.getTime() ?? Number.POSITIVE_INFINITY;
    return [...this.tarefas.values()].sort((a, b) => prazo(a) - prazo(b) || a.tarefa.localeCompare(b.tarefa));
  }

  filtrarPorStatus(status: StatusTarefa): TarefaEnfermagem[] {
    return this.listar().filter((t) => t.status === status);
  }

  emAberto(): TarefaEnfermagem[] {
    return this.listar().filter((t) => t.emAberto);
  }

  concluidas(): TarefaEnfermagem[] {
    return this.filtrarPorStatus('concluida');
  }

  /** Usa estaAtrasada() de cada tarefa. */
  atrasadas(agora: Date = new Date()): TarefaEnfermagem[] {
    return this.listar().filter((t) => t.estaAtrasada(agora));
  }

  get total(): number {
    return this.tarefas.size;
  }

  totalConcluidas(): number {
    return this.concluidas().length;
  }

  /** concluídas / (total - canceladas) × 100. Sem tarefas válidas retorna 0 (sem divisão por zero). */
  percentualConclusao(): number {
    const validas = this.total - this.filtrarPorStatus('cancelada').length;
    if (validas === 0) return 0;
    return Math.round((this.totalConcluidas() / validas) * 1000) / 10;
  }

  indicadores(agora: Date = new Date()): IndicadoresPlantao {
    return {
      total: this.total,
      pendentes: this.filtrarPorStatus('pendente').length,
      concluidas: this.totalConcluidas(),
      canceladas: this.filtrarPorStatus('cancelada').length,
      atrasadas: this.atrasadas(agora).length,
      percentual_conclusao: this.percentualConclusao(),
      calculado_em: agora.toISOString(),
    };
  }

  toDTOs(tarefas: TarefaEnfermagem[] = this.listar(), agora: Date = new Date()): TarefaDTO[] {
    return tarefas.map((t) => t.toDTO(agora));
  }
}
