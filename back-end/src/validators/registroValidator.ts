import { NovoRegistroInput, TIPOS_REGISTRO_MANUAL, TipoRegistroManual } from '../models/pacienteTipos.js';
  import { AppError, DetalheErro } from '../utils/AppError.js';

  const LIMITE_TEXTO = 5000; // a coluna é text (sem limite); o limite evita textos gigantes por engano

  export function validarNovoRegistro(body: unknown): NovoRegistroInput {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new AppError(400, 'CORPO_INVALIDO', 'O corpo da requisição deve ser um objeto JSON.');
    }
    const dados = body as Record<string, unknown>;
    const erros: DetalheErro[] = [];

    const tipo = typeof dados.tipo === 'string' ? dados.tipo.trim() : '';
    if (!tipo) {
      erros.push({ campo: 'tipo', mensagem: 'O tipo do registro é obrigatório.' });
    } else if (!(TIPOS_REGISTRO_MANUAL as readonly string[]).includes(tipo)) {
      erros.push({ campo: 'tipo', mensagem: `Valor inválido "${tipo}". Use: ${TIPOS_REGISTRO_MANUAL.join(', ')}.` });
    }

    const texto = typeof dados.texto === 'string' ? dados.texto.trim() : '';
    if (!texto) {
      erros.push({ campo: 'texto', mensagem: 'O texto do registro é obrigatório.' });
    } else if (texto.length > LIMITE_TEXTO) {
      erros.push({ campo: 'texto', mensagem: `O texto deve ter no máximo ${LIMITE_TEXTO} caracteres.` });
    }

    if (erros.length > 0) {
      throw new AppError(400, 'DADOS_INVALIDOS', 'Os dados do registro são inválidos.', erros);
    }
    return { tipo: tipo as TipoRegistroManual, texto };
  }