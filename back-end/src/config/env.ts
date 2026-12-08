import 'dotenv/config';

function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor.trim() === '') {
    throw new Error(`Variável de ambiente obrigatória ausente: ${nome} (veja o arquivo .env.example)`);
  }
  return valor.trim();
}

function inteiro(nome: string, padrao: number): number {
  const bruto = process.env[nome];
  if (bruto === undefined || bruto.trim() === '') return padrao;
  const n = Number(bruto);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`Variável de ambiente ${nome} deve ser um inteiro positivo. Valor recebido: "${bruto}"`);
  }
  return n;
}

function horario(nome: string, padrao: string): string {
  const valor = (process.env[nome] ?? padrao).trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(valor)) {
    throw new Error(`Variável de ambiente ${nome} deve estar no formato HH:MM. Valor recebido: "${valor}"`);
  }
  return valor;
}

// O Node usa TZ para calcular datas locais (ex.: início do turno noturno do dia 04/12).
process.env.TZ = process.env.TZ?.trim() || 'America/Sao_Paulo';

const turnos = {
  diurno: horario('TURNO_DIURNO_INICIO', '07:00'),
  noturno: horario('TURNO_NOTURNO_INICIO', '19:00'),
};
if (!(turnos.diurno < turnos.noturno)) {
  throw new Error('Os inícios de turno devem estar em ordem: diurno < noturno.');
}

export const env = {
  port: inteiro('PORT', 3333),
  timezone: process.env.TZ,
  frontUrls: (process.env.FRONT_URL ?? 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  databaseUrl: obrigatoria('DATABASE_URL'),
  databaseSsl: process.env.DATABASE_SSL?.trim().toLowerCase() === 'true',
  jwtSecret: obrigatoria('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '13h', // plantão de 12h + folga
  turnos,
} as const;
