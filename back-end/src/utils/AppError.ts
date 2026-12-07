export interface DetalheErro {
  campo: string;
  mensagem: string;
}

/** Erro "esperado" da API: já traz o status HTTP e um código para o front tratar. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly codigo: string,
    message: string,
    public readonly detalhes?: DetalheErro[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}
