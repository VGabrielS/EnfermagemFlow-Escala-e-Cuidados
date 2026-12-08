# EnfermagemFlow API

Node + Express 5 + TypeScript + PostgreSQL.

## Como rodar
1. `npm install`
2. Copie `.env.example` para `.env` e preencha `DATABASE_URL` (senha com `#`, `@`, `/` vira `%23`, `%40`, `%2F`) e `JWT_SECRET`.
3. No Beekeeper, rode `schema.sql` num banco vazio.
4. `npm run dev` → http://localhost:3333/health

## Rotas
| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | /auth/registro | público | cria enfermeiro (cargo sempre `enfermeiro`) |
| POST | /auth/login | público | login por Coren; inicia o plantão; devolve `{token, enfermeiro, plantao}` |
| GET | /auth/me | token | usuário e plantão atual |
| GET | /alas | token | lista de alas (`{dados}`) |
| GET | /tarefas | token | filtros: `ala_id, leito_id, paciente_id, status, atrasada, data+turno...` → `{dados, indicadores, plantao}` |
| GET | /tarefas/:id | token | uma tarefa |
| POST | /tarefas | token | novo cuidado |
| PATCH | /tarefas/:id/material | token | etapa 1: material separado |
| PATCH | /tarefas/:id/concluir | token | etapa 2: concluir (grava `concluida_por` e um `registros` do tipo `cuidado_concluido`) |
| GET | /plantao/atual | token | plantão do token |
| GET | /plantao/relatorio | token | modal "Relatório final de turno" |
| PATCH | /plantao/encerrar | token | botão "Encerrar plantão" (2ª vez → 409) |

Erros sempre no formato `{ erro, codigo, detalhes? }`.

## Estrutura
`config/` env e pool · `routes/` caminhos · `controllers/` HTTP · `services/` SQL e regras · `models/` classes de domínio (TarefaEnfermagem, EscalaPlantao) · `validators/` · `middlewares/` autenticar, permitirCargos, tratador de erros.

## Para você desenvolver (já tem `TODO` nos arquivos)
- pacientes, leitos, escalas (CRUD) e área do chefe (`permitirCargos('chefe')`)
- cancelar tarefa
- permissões por cargo nas tarefas (hoje qualquer usuário logado pode criar/concluir)
- "Meus leitos" por plantão (hoje vem de `pacientes.enfermeiro_id`)

## Antes de produção
Troque o `JWT_SECRET`, use `DATABASE_SSL=true` em banco na nuvem, ajuste `FRONT_URL`, use só dados fictícios de pacientes (LGPD).
