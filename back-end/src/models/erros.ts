/** Violação de uma regra de negócio. O tratador de erros converte em resposta HTTP. */
export class ErroDeDominio extends Error {
  constructor(message: string, public readonly codigo: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class TarefaJaConcluidaError extends ErroDeDominio {
  constructor(id: string) {
    super(`A tarefa ${id} já está concluída.`, 'TAREFA_JA_CONCLUIDA');
  }
}

export class TarefaCanceladaError extends ErroDeDominio {
  constructor(id: string) {
    super(`A tarefa ${id} está cancelada e não pode ser alterada.`, 'TAREFA_CANCELADA');
  }
}

export class DadosTarefaInvalidosError extends ErroDeDominio {
  constructor(message: string) {
    super(message, 'DADOS_TAREFA_INVALIDOS');
  }
}

export class TarefaDuplicadaError extends ErroDeDominio {
  constructor(id: string) {
    super(`A tarefa ${id} já faz parte desta escala.`, 'TAREFA_DUPLICADA');
  }
}

export class TarefaForaDaEscalaError extends ErroDeDominio {
  constructor(id: string) {
    super(`A tarefa ${id} não pertence a esta escala.`, 'TAREFA_FORA_DA_ESCALA');
  }
}
