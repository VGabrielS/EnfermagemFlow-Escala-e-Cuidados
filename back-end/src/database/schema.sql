-- Schema: EnfermagemFlow (PostgreSQL 13+)
-- gen_random_uuid() é nativo a partir do PG 13.

BEGIN;

-- ===== Tipos enumerados =====
-- Plantões de 12h, como no front (diurno 07h-19h / noturno 19h-07h)
CREATE TYPE turno_enum         AS ENUM ('diurno', 'noturno');
CREATE TYPE cargo_enum         AS ENUM ('enfermeiro', 'chefe');
-- Valores alinhados com o front (newCareModal / mock)
CREATE TYPE prioridade_enum    AS ENUM ('normal', 'alta');
CREATE TYPE categoria_enum     AS ENUM ('medicacao', 'sinais_vitais', 'curativo', 'mobilizacao', 'exames', 'outros');
CREATE TYPE status_tarefa_enum AS ENUM ('pendente', 'concluida', 'cancelada');
CREATE TYPE status_leito_enum  AS ENUM ('livre', 'ocupado', 'manutencao');
CREATE TYPE tipo_registro_enum AS ENUM ('evolucao', 'intercorrencia', 'observacao', 'cuidado_concluido');

-- ===== Função para atualizar updated_at automaticamente =====
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===== Tabelas =====
CREATE TABLE enfermeiros (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nome          varchar(150) NOT NULL,
    email         varchar(255) NOT NULL UNIQUE,
    coren         varchar(20)  NOT NULL UNIQUE,
    cargo         cargo_enum   NOT NULL DEFAULT 'enfermeiro',
    password_hash varchar(255) NOT NULL,
    uf            char(2),                                 -- UF do Coren (SP, BA...)
    ativo         boolean      NOT NULL DEFAULT true,      -- false = "excluído" (perde o acesso)
    trocar_senha  boolean      NOT NULL DEFAULT false,     -- senha provisória: trocar no 1º acesso
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE alas (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nome       varchar(100) NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ala de lotação do enfermeiro (fica aqui porque precisa da tabela alas)
ALTER TABLE enfermeiros
    ADD COLUMN ala_id uuid REFERENCES alas(id) ON DELETE SET NULL;

CREATE TABLE leitos (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo     varchar(20) NOT NULL,                       -- ex.: 12A, 15
    ala_id     uuid NOT NULL REFERENCES alas(id) ON DELETE RESTRICT,
    status     status_leito_enum NOT NULL DEFAULT 'livre',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (ala_id, codigo)
);

CREATE TABLE pacientes (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nome            varchar(150) NOT NULL,
    data_nascimento date,                                  -- idade é calculada
    cpf             char(11) UNIQUE,
    quadro_clinico  text,                                  -- "Resumo" no front
    pontos_atencao  text[] NOT NULL DEFAULT '{}',          -- lista de alertas
    leito_id        uuid UNIQUE REFERENCES leitos(id) ON DELETE SET NULL,
    enfermeiro_id   uuid REFERENCES enfermeiros(id) ON DELETE SET NULL,  -- responsável
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Medicações prescritas e seus horários (bloco "Medicação" da ficha)
CREATE TABLE medicacoes (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id uuid NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    nome        varchar(200) NOT NULL,                     -- ex.: Dipirona 1 g IV
    horarios    time[] NOT NULL DEFAULT '{}',              -- ex.: {20:00,04:00}
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Cuidados do plantão
CREATE TABLE tarefas (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tarefa              varchar(200) NOT NULL,             -- "Título" no front
    categoria           categoria_enum NOT NULL,
    prioridade          prioridade_enum NOT NULL DEFAULT 'normal',
    procedimento        text,
    horario_limite      timestamptz,
    status              status_tarefa_enum NOT NULL DEFAULT 'pendente',
    material_confirmado boolean NOT NULL DEFAULT false,    -- etapa 1 no front
    paciente_id         uuid NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    enfermeiro_id       uuid REFERENCES enfermeiros(id) ON DELETE SET NULL,  -- responsável
    concluida_em        timestamptz,                       -- quando foi feita
    concluida_por       uuid REFERENCES enfermeiros(id) ON DELETE SET NULL,  -- quem fez
    repassada_de        timestamptz,                       -- prazo original, se foi repassada ao plantão seguinte
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    -- concluída precisa ter data; pendente não pode ter
    CHECK ((status = 'concluida') = (concluida_em IS NOT NULL))
);

-- Histórico do paciente (evoluções, intercorrências, cuidados concluídos)
CREATE TABLE registros (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id uuid NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    tipo        tipo_registro_enum NOT NULL,
    texto       text NOT NULL,
    autor_id    uuid REFERENCES enfermeiros(id) ON DELETE SET NULL,
    tarefa_id   uuid REFERENCES tarefas(id) ON DELETE SET NULL,  -- quando vem de um cuidado
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- Escala: qual enfermeiro está em qual ala, em cada plantão
CREATE TABLE escalas (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    enfermeiro_id uuid NOT NULL REFERENCES enfermeiros(id) ON DELETE CASCADE,
    ala_id        uuid NOT NULL REFERENCES alas(id) ON DELETE CASCADE,
    data          date NOT NULL,                           -- dia em que o plantão começa
    turno         turno_enum NOT NULL,
    iniciado_em   timestamptz,                             -- quando entrou no plantão
    encerrado_em  timestamptz,                             -- botão "Encerrar plantão"
    created_at    timestamptz NOT NULL DEFAULT now(),
    UNIQUE (enfermeiro_id, data, turno),
    CHECK (encerrado_em IS NULL OR iniciado_em IS NOT NULL)
);

-- Relatório final de turno: "foto" gravada ao clicar em "Encerrar plantão" (um por escala).
-- O conteúdo (leitos, cuidados, atrasos) fica congelado: não muda se as tarefas mudarem depois.
CREATE TABLE relatorios (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    escala_id     uuid NOT NULL UNIQUE REFERENCES escalas(id) ON DELETE CASCADE,
    enfermeiro_id uuid NOT NULL REFERENCES enfermeiros(id) ON DELETE CASCADE,
    todas_alas    boolean NOT NULL DEFAULT false,          -- relatório da chefe (todas as alas)
    conteudo      jsonb NOT NULL,                          -- leitos e cuidados no momento do encerramento
    created_at    timestamptz NOT NULL DEFAULT now()       -- hora do encerramento
);

-- ===== Triggers de updated_at =====
CREATE TRIGGER trg_enfermeiros_updated BEFORE UPDATE ON enfermeiros FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_alas_updated        BEFORE UPDATE ON alas        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_leitos_updated      BEFORE UPDATE ON leitos      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_pacientes_updated   BEFORE UPDATE ON pacientes   FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_medicacoes_updated  BEFORE UPDATE ON medicacoes  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_tarefas_updated     BEFORE UPDATE ON tarefas     FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ===== View: tarefas com paciente, leito, ala, responsável e quem concluiu =====
CREATE VIEW vw_tarefas_detalhadas AS
SELECT t.id, t.tarefa, t.categoria, t.prioridade, t.status,
       t.material_confirmado, t.horario_limite, t.concluida_em,
       p.id AS paciente_id, p.nome AS paciente,
       l.codigo AS leito, a.nome AS ala,
       e.nome AS responsavel,
       c.nome AS concluida_por
FROM tarefas t
JOIN pacientes p        ON p.id = t.paciente_id
LEFT JOIN leitos l      ON l.id = p.leito_id
LEFT JOIN alas a        ON a.id = l.ala_id
LEFT JOIN enfermeiros e ON e.id = t.enfermeiro_id
LEFT JOIN enfermeiros c ON c.id = t.concluida_por;

COMMIT;