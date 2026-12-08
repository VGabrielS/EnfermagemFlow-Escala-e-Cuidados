import { NovoEnfermeiroInput, UFS, Uf } from '../models/pacienteTipos.js';
import { AppError, DetalheErro } from '../utils/AppError.js';
import { ehUuid } from './tarefaValidator.js';

const LIMITE_NOME = 150; // enfermeiros.nome é varchar(150)
const LIMITE_EMAIL = 255; // enfermeiros.email é varchar(255)
const REGEX_COREN = /^\d{4,20}$/; // só números: é o que a tela de login aceita
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor.trim() : '');

/** Valida o corpo do POST /enfermeiros (tela "Cadastrar enfermeiro"). */
export function validarNovoEnfermeiro(body: unknown): NovoEnfermeiroInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppError(400, 'CORPO_INVALIDO', 'O corpo da requisição deve ser um objeto JSON.');
  }
  const dados = body as Record<string, unknown>;
  const erros: DetalheErro[] = [];

  const nome = texto(dados.nome);
  if (!nome) {
    erros.push({ campo: 'nome', mensagem: 'O nome completo é obrigatório.' });
  } else if (nome.length > LIMITE_NOME) {
    erros.push({ campo: 'nome', mensagem: `O nome deve ter no máximo ${LIMITE_NOME} caracteres.` });
  }

  const coren = texto(dados.coren);
  if (!coren) {
    erros.push({ campo: 'coren', mensagem: 'O Coren é obrigatório.' });
  } else if (!REGEX_COREN.test(coren)) {
    erros.push({ campo: 'coren', mensagem: 'O Coren deve ter só números (de 4 a 20 dígitos).' });
  }

  const uf = texto(dados.uf).toUpperCase();
  if (!uf) {
    erros.push({ campo: 'uf', mensagem: 'A UF do Coren é obrigatória.' });
  } else if (!(UFS as readonly string[]).includes(uf)) {
    erros.push({ campo: 'uf', mensagem: `UF inválida "${uf}".` });
  }

  const email = texto(dados.email).toLowerCase();
  if (!email) {
    erros.push({ campo: 'email', mensagem: 'O e-mail institucional é obrigatório.' });
  } else if (email.length > LIMITE_EMAIL || !REGEX_EMAIL.test(email)) {
    erros.push({ campo: 'email', mensagem: 'Informe um e-mail válido.' });
  }

  const alaId = texto(dados.ala_id);
  if (!alaId) {
    erros.push({ campo: 'ala_id', mensagem: 'A ala de lotação é obrigatória.' });
  } else if (!ehUuid(alaId)) {
    erros.push({ campo: 'ala_id', mensagem: 'A ala de lotação deve ser um id (UUID) válido.' });
  }

  if (erros.length > 0) {
    throw new AppError(400, 'DADOS_INVALIDOS', 'Os dados do enfermeiro são inválidos.', erros);
  }

  return { nome, coren, uf: uf as Uf, email, ala_id: alaId };
}