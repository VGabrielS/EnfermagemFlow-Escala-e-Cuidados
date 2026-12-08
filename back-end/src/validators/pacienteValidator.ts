import { AppError, DetalheErro } from '../utils/AppError.js';
import { Uuid } from '../models/tipos.js';
import { validarId } from './tarefaValidator.js';

export interface AtualizarResponsavelPacienteInput {
  enfermeiro_id: Uuid | null;
}

export function validarAtualizacaoPaciente(body: unknown): AtualizarResponsavelPacienteInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppError(400, 'CORPO_INVALIDO', 'O corpo da requisição deve ser um objeto JSON.');
  }

  const dados = body as Record<string, unknown>;
  const erros: DetalheErro[] = [];

  if (!('enfermeiro_id' in dados)) {
    erros.push({ campo: 'enfermeiro_id', mensagem: 'O campo enfermeiro_id é obrigatório.' });
    throw new AppError(400, 'DADOS_INVALIDOS', 'Os dados para atualização do paciente são inválidos.', erros);
  }

  let enfermeiroId: Uuid | null = null;

  if (dados.enfermeiro_id !== null) {
    if (typeof dados.enfermeiro_id !== 'string' || dados.enfermeiro_id.trim() === '') {
      erros.push({
        campo: 'enfermeiro_id',
        mensagem: 'O campo enfermeiro_id deve ser um UUID válido ou null.',
      });
    } else {
      try {
        enfermeiroId = validarId(dados.enfermeiro_id.trim());
      } catch {
        erros.push({
          campo: 'enfermeiro_id',
          mensagem: 'O campo enfermeiro_id deve ser um UUID válido ou null.',
        });
      }
    }
  }

  if (erros.length > 0) {
    throw new AppError(400, 'DADOS_INVALIDOS', 'Os dados para atualização do paciente são inválidos.', erros);
  }

  return { enfermeiro_id: enfermeiroId };
}
