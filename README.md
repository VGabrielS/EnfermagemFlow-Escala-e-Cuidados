# EnfermagemFlow – Escala e Cuidados

Sistema para organizar o plantão de enfermagem. O enfermeiro vê os pacientes sob sua responsabilidade, a linha do tempo dos cuidados (aprazamento) e o que está no prazo, em atenção ou atrasado. Também registra evoluções e encerra o plantão com um relatório. O chefe acompanha todas as alas, cadastra a equipe e troca responsáveis.

**Produção:** https://enfermagem-flow-escala-e-cuidados.vercel.app

| Camada | Tecnologia | Hospedagem |
|---|---|---|
| Front-end | HTML + TypeScript + Vite | Vercel |
| Back-end | Node 20+ · Express 5 · TypeScript (executado com `tsx`) | Render |
| Banco | PostgreSQL 13+ | Neon |

---

## Funcionalidades

**Login e plantão**
- Login por Coren e senha. Enfermeiros cadastrados pelo chefe recebem uma senha temporária; a API já tem a rota de troca (`/auth/trocar-senha`), mas a tela de troca no front ainda não existe.
- Ao entrar, a escala do plantão atual é criada automaticamente:
  - turnos de 12 h (diurno 07h–19h, noturno 19h–07h);
  - nos últimos 30 min de um turno, a escala já vai para o próximo;
  - um plantão encerrado não é reaberto.

**Aprazamento (linha do tempo dos cuidados)**
- Os cuidados aparecem em 4 estados:

  | Estado | Quando |
  |---|---|
  | **No prazo** | ainda falta mais de 15 min |
  | **Atenção** | de 15 min antes até 15 min depois do horário |
  | **Atrasado** | mais de 15 min depois do horário |
  | **Concluído** | já realizado |

- Os estados também funcionam como filtro.
- Cada cuidado é feito em 2 etapas: separar o material e depois aplicar no paciente. A conclusão gera um registro no histórico.
- Os dados são atualizados automaticamente a cada 30 s.

**Pacientes**
- Lista com filtro por ala e paginação.
- Histórico do paciente, com novas evoluções, intercorrências e observações.

**Encerramento**
- Relatório final de turno, com o que foi concluído e o que ficou pendente.
- Opção de **repassar as pendências ao próximo plantão**:
  - a tarefa repassada guarda o prazo original;
  - aparece marcada como "↪ Repassada".
- Os relatórios gravados ficam na página **Relatórios**.

**Área do chefe**
- Visão de todas as alas.
- Tela **Equipe**: cadastrar enfermeiro (com senha temporária) e excluir enfermeiro.
- Troca do responsável de um paciente.

**Segurança**
- Autenticação por JWT.
- O enfermeiro só acessa os próprios pacientes e tarefas; fora disso, recebe 403 `SEM_ACESSO_PACIENTE`.
- Ações que alteram dados exigem plantão aberto.

---

## Estrutura

```
back-end/
  server.ts, app.ts          inicialização, CORS, rotas
  src/config/                variáveis de ambiente e pool do Postgres
  src/Routes/                caminhos da API
  src/controllers/           camada HTTP
  src/services/              SQL e regras (escala, repasse, acesso…)
  src/models/                tipos e classes de domínio
  src/validators/            validação de entrada
  src/middlewares/           autenticar, permitirCargos, exigirPlantaoAberto, erros
  src/database/schema.sql    criação do banco
front-end/
  index.html
  public/imgs/               imagens (referenciadas como /imgs/…)
  src/api.ts                 chamadas à API
  src/store.ts               estado da aplicação
  src/pages/                 aprazamento, leitos, pacientes, relatórios, equipe, login
  src/components/, modals/   componentes e janelas
  src/styles/                tokens, componentes e páginas (tema claro/escuro)
```

---

## Rodando localmente

Pré-requisitos: Node 20+ e PostgreSQL 13+.

### 1. Banco

1. Crie um banco vazio.
2. Rode `back-end/src/database/schema.sql` nele, por exemplo no Beekeeper, no DBeaver ou com `psql -f`.
3. Opcional: rode o seed de demonstração (`back-end/src/database/seed-demonstracao.sql`). Ele cria:
   - 10 alas, 90 profissionais e 100 pacientes fictícios;
   - uma semana de escalas, tarefas, registros e relatórios.

   O seed pode ser rodado de novo. Ele distribui os pacientes conforme o turno do momento em que roda, então rode-o pouco antes de uma apresentação.

### 2. Back-end

```bash
cd back-end
npm install
cp .env.example .env    # preencha DATABASE_URL e JWT_SECRET
npm run dev             # http://localhost:3333/health
```

### 3. Front-end

```bash
cd front-end
npm install
cp .env.example .env    # VITE_API_URL=http://localhost:3333
npm run dev             # http://localhost:5173
```

### Scripts

| Pasta | Comando | O que faz |
|---|---|---|
| back-end | `npm run dev` | servidor com recarga automática |
| back-end | `npm start` | servidor de produção |
| back-end | `npm run typecheck` | verificação de tipos |
| front-end | `npm run dev` | servidor de desenvolvimento |
| front-end | `npm run build` | verificação de tipos + build em `dist/` |

---

## Variáveis de ambiente

### back-end/.env

| Variável | Obrigatória | Padrão | Observação |
|---|---|---|---|
| `DATABASE_URL` | sim | — | Caracteres especiais na senha precisam ser codificados (`#`→`%23`, `@`→`%40`, `/`→`%2F`). |
| `JWT_SECRET` | sim | — | Chave longa e aleatória. Use uma diferente em produção. |
| `DATABASE_SSL` | não | `false` | `true` em banco na nuvem. |
| `FRONT_URL` | não | `http://localhost:5173` | Origem(ns) liberada(s) no CORS, separadas por vírgula, sem `/` no final e sem caminho. |
| `PORT` | não | `3333` | O Render define sozinho. |
| `JWT_EXPIRES_IN` | não | `13h` | Plantão de 12 h + folga. |
| `TZ` | não | `America/Sao_Paulo` | |
| `TURNO_DIURNO_INICIO` | não | `07:00` | Formato HH:MM. |
| `TURNO_NOTURNO_INICIO` | não | `19:00` | Formato HH:MM. |

### front-end/.env

| Variável | Padrão | Observação |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3333` | Endereço do back-end. É gravado no build: se mudar, é preciso fazer um novo deploy. |

---

## Deploy

### Banco (Neon)
1. Crie o projeto e copie a connection string **sem** `-pooler`. O back-end envia `options` de timezone, e o pooler não aceita.
2. Use a string terminando em `?sslmode=verify-full`.
3. No SQL Editor, rode:
   - `schema.sql`;
   - `ALTER DATABASE neondb SET timezone TO 'America/Sao_Paulo';`
   - o seed, se quiser dados de demonstração.

### Back-end (Render, Web Service)
- Root Directory: `back-end`
- Build Command: `npm install`
- Start Command: `npm start`
- Variáveis:
  - `DATABASE_URL`;
  - `DATABASE_SSL=true`;
  - `JWT_SECRET`;
  - `TZ=America/Sao_Paulo`;
  - `FRONT_URL=https://enfermagem-flow-escala-e-cuidados.vercel.app`.
- Para testar, abra `https://<seu-servico>.onrender.com/health`.
- No plano gratuito, o serviço dorme após cerca de 15 min sem uso, e a primeira requisição depois disso leva de 30 a 50 s.

### Front-end (Vercel)
- Root Directory: `front-end`
- Framework: Vite
- Variável: `VITE_API_URL=https://<seu-servico>.onrender.com`, sem `/` no final.

---

## API

Todas as rotas, exceto `/health` e `/auth/login`, exigem `Authorization: Bearer <token>`. Os erros sempre seguem o formato `{ erro, codigo, detalhes? }`.

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| GET | `/health` | público | verifica a API e o banco |
| POST | `/auth/login` | público | login por `{ coren, password }`, cria a escala do plantão atual e devolve `{ token, enfermeiro, plantao }` |
| POST | `/auth/trocar-senha` | token | `{ senha_atual, nova_senha }` |
| GET | `/alas` | token | lista de alas |
| GET | `/tarefas` | token | filtros `ala_id, leito_id, paciente_id, status, atrasada, data, turno…`; devolve `{ dados, indicadores, plantao }`. O enfermeiro vê só as tarefas dele. |
| GET | `/tarefas/:id` | token | uma tarefa |
| POST | `/tarefas` | plantão aberto | novo cuidado |
| PATCH | `/tarefas/:id/material` | plantão aberto | etapa 1: material separado |
| PATCH | `/tarefas/:id/concluir` | plantão aberto | etapa 2: concluir; gera um registro `cuidado_concluido` |
| GET | `/pacientes` | token | pacientes do enfermeiro (o chefe vê todos) |
| GET | `/pacientes/:id/registros` | token | histórico do paciente |
| POST | `/pacientes/:id/registros` | plantão aberto | nova evolução, intercorrência ou observação |
| PATCH | `/pacientes/:id` | chefe | trocar o responsável |
| GET | `/enfermeiros` | token | equipe |
| POST | `/enfermeiros` | chefe | cadastrar; devolve a senha temporária |
| DELETE | `/enfermeiros/:id` | chefe | excluir |
| GET | `/plantao/atual` | token | plantão do usuário |
| GET | `/plantao/relatorio` | token | prévia do relatório final de turno |
| PATCH | `/plantao/encerrar` | token | encerra o plantão; `{ repassar: true }` passa as pendências ao próximo turno. Encerrar de novo devolve 409. |
| GET | `/relatorios` | token | relatórios gravados |

---

## Usuários de demonstração (seed)

Todos usam a senha `123456`. A ala *n* (1 a 10) tem Corens a partir de `100000 + (n-1)×9`:

| Coren (ala 1) | Cargo | Equipe |
|---|---|---|
| 100001 | chefe | — |
| 100002, 100003 | enfermeiro | diurno A |
| 100004, 100005 | enfermeiro | diurno B |
| 100006, 100007 | enfermeiro | noturno A |
| 100008, 100009 | enfermeiro | noturno B |

Exemplo: o chefe da ala 2 é `100010`. Ao rodar, o seed mostra (NOTICE) quem está de plantão naquele momento.

---

## LGPD

Use apenas dados fictícios de pacientes. O seed é só para demonstração. Nunca envie o arquivo `.env` ao repositório.
