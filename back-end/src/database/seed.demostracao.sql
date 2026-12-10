-- =====================================================================================
-- EnfermagemFlow: SEED DE DEMONSTRAÇÃO (dados 100% fictícios). Não use com pacientes reais.
--
-- O que cria (tudo calculado a partir da HORA EM QUE É RODADO, fuso de São Paulo):
--   * 10 alas, 18 leitos por ala (16 ocupados, os outros livres ou em manutenção)
--   * 90 profissionais: 1 chefe + 8 enfermeiros por ala (4 equipes de 2: Diurno A/B, Noturno A/B)
--   * 160 pacientes com casos, alertas e prescrições típicos de cada ala
--   * TODOS os enfermeiros têm pacientes e cuidados no plantão atual:
--       - a dupla de plantão agora (equipe A do turno) fica com 5 leitos cada (leitos 01 a 10)
--       - cada um dos outros 6 enfermeiros da ala fica com 1 leito (leitos 11 a 16),
--         com cuidados no plantão atual, para que qualquer login tenha dados na tela
--   * Escala 12x36 dos últimos 7 dias, do plantão atual e dos PRÓXIMOS 7 DIAS
--   * Cuidados variados (horários, procedimentos e prioridades diferentes por paciente)
--     em todos os plantões: 7 dias para trás (com histórico) e 7 dias para a frente (pendentes),
--     então qualquer login nos próximos 7 dias encontra cuidados no plantão em andamento
--   * Algumas tarefas canceladas (fora do percentual do plantão, como no back-end)
--   * Casos de cadastro: Coren 100090 com senha provisória (trocar_senha = true) e
--     Coren 100091 desativado (ativo = false), que recebe "acesso desativado" no login
--   * Relatórios de turno dos plantões já encerrados (enfermeiros; chefes nas últimas 48 h)
--   * Plantão ATUAL com cuidados nos 4 estados: no prazo, atenção, atrasado e concluído,
--     e algumas pendências repassadas do plantão anterior
--
-- Pode rodar de novo quando quiser (apaga o que este próprio seed criou e recria).
-- Rode DEPOIS do schema.sql.
--
-- LOGIN (senha de todos: 123456). A equipe "A" é sempre a que está de plantão AGORA:
--   Chefe (vê todas as alas) ........ Coren 100001  (chefe do Pronto Atendimento)
--   Enfermeiro de plantão agora ..... se for DIURNO: Coren 100002 ou 100003
--                                     se for NOTURNO: Coren 100006 ou 100007
--   Corens por ala (ala n = 1..10): base = 100000 + (n-1)*9
--     base+1 chefe | base+2,+3 Diurno A | base+4,+5 Diurno B | base+6,+7 Noturno A | base+8,+9 Noturno B
--   Ao final, o NOTICE lista quem está de plantão agora em cada ala.
-- =====================================================================================
BEGIN;

SELECT setseed(0.20261209); -- mesmos "sorteios" a cada execução

-- ---------------------------------------------------------------- catálogos (temporários)
CREATE TEMP TABLE c_alas (ord int, nome text, sigla text, idade_min int, idade_max int, so_mulheres boolean) ON COMMIT DROP;
INSERT INTO c_alas VALUES
 (1,  'Pronto Atendimento',         'PA',   16, 88, false),
 (2,  'UTI Adulto',                 'UTIA', 28, 92, false),
 (3,  'UTI Neonatal e Pediátrica',  'UTIN',  0, 12, false),
 (4,  'Unidade Semi-Intensiva',     'USI',  35, 90, false),
 (5,  'Internação Clínica',         'ICLI', 22, 94, false),
 (6,  'Internação Cirúrgica',       'ICIR', 18, 84, false),
 (7,  'Centro Cirúrgico e SRPA',    'CC',   18, 82, false),
 (8,  'Maternidade',                'MAT',  16, 43, true),
 (9,  'Oncologia e Hematologia',    'ONCO', 19, 83, false),
 (10, 'Hemodinâmica e Diagnóstico', 'HEMO', 38, 87, false);

CREATE TEMP TABLE c_quadros (sigla text, texto text, perfil text DEFAULT '*') ON COMMIT DROP;  -- perfil: neo = recém-nascido
INSERT INTO c_quadros VALUES
 ('PA','Dor abdominal em fossa ilíaca direita há 12h, aguardando avaliação cirúrgica e exames.','*'),
 ('PA','Crise hipertensiva (PA 190x110) com cefaleia occipital, em uso de anti-hipertensivo oral.','*'),
 ('PA','Asma exacerbada, em nebulização seriada e corticoide sistêmico.','*'),
 ('PA','Cólica renal à esquerda, analgesia em curso, aguardando tomografia.','*'),
 ('PA','Síncope a esclarecer, monitorização cardíaca e ECG seriado.','*'),
 ('PA','Gastroenterite aguda com desidratação moderada, hidratação venosa.','*'),
 ('PA','Trauma de punho direito após queda da própria altura, aguardando ortopedia.','*'),
 ('PA','Hiperglicemia (HGT 412) sem cetose, insulinoterapia conforme protocolo.','*'),
 ('UTIA','Choque séptico de foco pulmonar, em ventilação mecânica e noradrenalina.','*'),
 ('UTIA','Pós-operatório de revascularização do miocárdio, 1º dia, drenos mediastinais.','*'),
 ('UTIA','AVC isquêmico extenso, pós-trombólise, avaliação neurológica 1/1h.','*'),
 ('UTIA','Insuficiência respiratória por COVID-19, ventilação em prona intermitente.','*'),
 ('UTIA','Pancreatite aguda grave, jejum, nutrição parenteral e controle glicêmico.','*'),
 ('UTIA','Politrauma por acidente de moto, TCE moderado, PIC monitorizada.','*'),
 ('UTIA','Cetoacidose diabética grave em resolução, insulina em bomba de infusão.','*'),
 ('UTIN','Prematuro de 32 semanas, desconforto respiratório, em CPAP nasal.','neo'),
 ('UTIN','Bronquiolite viral aguda, oxigênio por cateter de alto fluxo.','ped'),
 ('UTIN','Icterícia neonatal em fototerapia, controle de bilirrubina.','neo'),
 ('UTIN','Pneumonia comunitária, antibiótico venoso e oxigênio se necessário.','ped'),
 ('UTIN','Crise convulsiva febril, observação neurológica.','ped'),
 ('UTIN','Recém-nascido com hipoglicemia, dieta por sonda e glicemia seriada.','neo'),
 ('UTIN','Desidratação grave por gastroenterite, reposição volêmica.','ped'),
 ('USI','Insuficiência cardíaca descompensada, diurético venoso e restrição hídrica.','*'),
 ('USI','DPOC exacerbado, ventilação não invasiva intermitente.','*'),
 ('USI','Pós-UTI de sepse urinária, desmame de oxigênio.','*'),
 ('USI','Fibrilação atrial de alta resposta, anticoagulação e controle de FC.','*'),
 ('USI','Hemorragia digestiva alta controlada após endoscopia, vigilância de sangramento.','*'),
 ('USI','Insuficiência renal aguda, balanço hídrico rigoroso e avaliação para hemodiálise.','*'),
 ('ICLI','Pneumonia comunitária em antibioticoterapia venosa, evolução favorável.','*'),
 ('ICLI','Erisipela em membro inferior esquerdo, antibiótico e elevação do membro.','*'),
 ('ICLI','Diabetes descompensado com pé diabético, curativo diário.','*'),
 ('ICLI','Infecção do trato urinário complicada, febril nas últimas 12h.','*'),
 ('ICLI','Cirrose hepática com ascite, paracentese de alívio ontem.','*'),
 ('ICLI','Anemia ferropriva grave, transfusão de concentrado de hemácias programada.','*'),
 ('ICLI','Delirium hipoativo, investigação de causa infecciosa e metabólica.','*'),
 ('ICIR','Pós-operatório de colecistectomia videolaparoscópica, 1º dia.','*'),
 ('ICIR','Pós-operatório de artroplastia total de quadril direito, 2º dia.','*'),
 ('ICIR','Pós-operatório de hernioplastia inguinal, aguardando alta.','*'),
 ('ICIR','Pós-operatório de colectomia, dreno abdominal, dieta zero.','*'),
 ('ICIR','Fratura de fêmur após queda, aguardando cirurgia, tração cutânea.','*'),
 ('ICIR','Pós-operatório de tireoidectomia total, vigilância de cálcio e via aérea.','*'),
 ('CC','Recuperação pós-anestésica de apendicectomia, Aldrete 8.','*'),
 ('CC','SRPA após cesariana sob raquianestesia, sangramento dentro do esperado.','*'),
 ('CC','Pós-anestésico de artroscopia de joelho, dor controlada.','*'),
 ('CC','Recuperação de laparotomia exploradora, sonda nasogástrica aberta.','*'),
 ('CC','SRPA após prostatectomia, irrigação vesical contínua.','*'),
 ('CC','Pré-operatório de cirurgia eletiva, jejum e checklist de cirurgia segura.','*'),
 ('MAT','Puerpério fisiológico de parto normal, amamentação em livre demanda.','*'),
 ('MAT','Pós-cesárea, 1º dia, deambulando, dor controlada.','*'),
 ('MAT','Pré-eclâmpsia em sulfato de magnésio, controle de PA e reflexos.','*'),
 ('MAT','Gestante de 38 semanas em trabalho de parto ativo.','*'),
 ('MAT','Diabetes gestacional, controle glicêmico pré e pós-prandial.','*'),
 ('MAT','Puérpera com dificuldade de amamentação, apoio da equipe.','*'),
 ('ONCO','Leucemia mieloide aguda em indução, neutropênica, isolamento protetor.','*'),
 ('ONCO','Tumor de cólon em quimioterapia (FOLFOX), náuseas controladas.','*'),
 ('ONCO','Linfoma não Hodgkin, ciclo de R-CHOP em curso.','*'),
 ('ONCO','Neutropenia febril após quimioterapia, antibiótico de amplo espectro.','*'),
 ('ONCO','Câncer de pulmão com derrame pleural, dreno torácico.','*'),
 ('ONCO','Mieloma múltiplo com dor óssea, analgesia com opioide.','*'),
 ('ONCO','Cuidados paliativos em câncer de pâncreas, conforto e controle de sintomas.','*'),
 ('HEMO','Pós-cateterismo diagnóstico via radial direita, pulseira compressiva.','*'),
 ('HEMO','Pós-angioplastia com stent em descendente anterior, dupla antiagregação.','*'),
 ('HEMO','Pré-cateterismo, jejum e suspensão de metformina.','*'),
 ('HEMO','Implante de marca-passo definitivo, curativo em loja.','*'),
 ('HEMO','Pós-angioplastia via femoral, repouso no leito e vigilância de hematoma.','*'),
 ('HEMO','Ablação de flutter atrial, monitorização de ritmo.','*');

CREATE TEMP TABLE c_alertas (sigla text, texto text) ON COMMIT DROP;  -- '*' = qualquer ala
INSERT INTO c_alertas VALUES
 ('*','Alergia a Dipirona'), ('*','Alergia a Penicilina'), ('*','Alergia a Sulfa'), ('*','Alergia a Iodo'),
 ('*','Risco de Queda'), ('*','Risco de Lesão por Pressão'), ('*','Isolamento de Contato'),
 ('*','Uso de Anticoagulante'), ('*','Controle Glicêmico'), ('*','Jejum Absoluto'), ('*','Dieta Pastosa'),
 ('*','Acesso Venoso Periférico'), ('*','Precaução Respiratória'), ('*','Risco de Broncoaspiração'),
 ('UTIA','Ventilação Mecânica'), ('UTIA','Cateter Venoso Central'), ('UTIA','Sonda Vesical de Demora'),
 ('UTIA','Droga Vasoativa'), ('USI','Restrição Hídrica'), ('USI','Ventilação Não Invasiva'),
 ('UTIN','Incubadora Aquecida'), ('UTIN','Sonda Orogástrica'), ('UTIN','Fototerapia'),
 ('UTIN','Peso Diário'), ('ICIR','Dreno de Penrose'), ('ICIR','Pós-operatório'),
 ('CC','Checklist de Cirurgia Segura'), ('CC','Aldrete em Monitorização'),
 ('MAT','Aleitamento Materno'), ('MAT','Sulfato de Magnésio'), ('MAT','Alojamento Conjunto'),
 ('ONCO','Neutropenia'), ('ONCO','Isolamento Protetor'), ('ONCO','Quimioterápico em Curso'),
 ('HEMO','Pulseira Compressiva Radial'), ('HEMO','Repouso Absoluto 6h'), ('HEMO','Dupla Antiagregação'),
 ('PA','Aguardando Exame de Imagem'), ('PA','Observação 6h');

-- Prescrições: os horários reais de cada paciente ainda levam um deslocamento sorteado (0 a 3 h)
CREATE TEMP TABLE c_meds (sigla text, nome text, horarios time[], alta boolean) ON COMMIT DROP;
INSERT INTO c_meds VALUES
 ('*','Dipirona 1 g IV se dor ou febre',       '{06:00,12:00,18:00,00:00}', false),
 ('*','Omeprazol 40 mg IV',                     '{06:00}', false),
 ('*','Enoxaparina 40 mg SC',                   '{10:00}', false),
 ('*','Ondansetrona 8 mg IV',                   '{08:00,16:00,00:00}', false),
 ('*','Paracetamol 750 mg VO',                  '{08:00,14:00,20:00,02:00}', false),
 ('PA','Ceftriaxona 1 g IV',                    '{08:00,20:00}', true),
 ('PA','Captopril 25 mg VO',                    '{07:00,15:00,23:00}', false),
 ('PA','Hidrocortisona 100 mg IV',              '{06:00,12:00,18:00,00:00}', false),
 ('PA','Insulina Regular conforme HGT SC',      '{07:00,11:00,17:00,22:00}', true),
 ('UTIA','Meropenem 1 g IV',                    '{08:00,16:00,00:00}', true),
 ('UTIA','Vancomicina 1 g IV',                  '{10:00,22:00}', true),
 ('UTIA','Midazolam em BIC (conferir vazão)',   '{08:00,20:00}', true),
 ('UTIA','Fentanil em BIC (conferir vazão)',    '{08:00,20:00}', true),
 ('UTIA','Noradrenalina em BIC (conferir vazão)','{06:00,12:00,18:00,00:00}', true),
 ('UTIN','Ampicilina IV (dose por peso)',       '{06:00,12:00,18:00,00:00}', true),
 ('UTIN','Gentamicina IV (dose por peso)',      '{10:00}', true),
 ('UTIN','Cafeína VO (dose por peso)',          '{09:00}', false),
 ('UTIN','Vitamina K IM',                       '{08:00}', false),
 ('UTIN','Salbutamol inalatório',               '{06:00,12:00,18:00,00:00}', false),
 ('USI','Furosemida 40 mg IV',                  '{08:00,16:00}', true),
 ('USI','Amiodarona 200 mg VO',                 '{09:00,21:00}', false),
 ('USI','Varfarina 5 mg VO',                    '{17:00}', true),
 ('USI','Prednisona 40 mg VO',                  '{08:00}', false),
 ('ICLI','Amoxicilina + Clavulanato 1 g IV',    '{08:00,16:00,00:00}', true),
 ('ICLI','Insulina NPH SC',                     '{07:00,22:00}', true),
 ('ICLI','Losartana 50 mg VO',                  '{08:00,20:00}', false),
 ('ICLI','Espironolactona 100 mg VO',           '{08:00}', false),
 ('ICLI','Sulfato Ferroso 300 mg VO',           '{12:00}', false),
 ('ICIR','Cefazolina 1 g IV',                   '{06:00,14:00,22:00}', true),
 ('ICIR','Tramadol 100 mg IV',                  '{06:00,12:00,18:00,00:00}', false),
 ('ICIR','Cetoprofeno 100 mg IV',               '{08:00,20:00}', false),
 ('ICIR','Gluconato de Cálcio 10% IV',          '{09:00,21:00}', true),
 ('CC','Cefazolina 2 g IV (profilaxia)',        '{07:00,15:00,23:00}', true),
 ('CC','Morfina 2 mg IV se dor',                '{08:00,14:00,20:00,02:00}', true),
 ('CC','Metoclopramida 10 mg IV',               '{07:00,15:00,23:00}', false),
 ('MAT','Ocitocina em soro (conferir gotejamento)','{08:00,20:00}', true),
 ('MAT','Sulfato de Magnésio em BIC',           '{06:00,12:00,18:00,00:00}', true),
 ('MAT','Ibuprofeno 600 mg VO',                 '{06:00,14:00,22:00}', false),
 ('MAT','Sulfato Ferroso 40 mg VO',             '{12:00}', false),
 ('ONCO','Cefepime 2 g IV',                     '{06:00,14:00,22:00}', true),
 ('ONCO','Filgrastim 300 mcg SC',               '{10:00}', true),
 ('ONCO','Morfina 10 mg VO',                    '{06:00,12:00,18:00,00:00}', true),
 ('ONCO','Dexametasona 8 mg IV',                '{08:00}', false),
 ('ONCO','Quimioterapia conforme protocolo',    '{09:00}', true),
 ('HEMO','AAS 100 mg VO',                       '{12:00}', false),
 ('HEMO','Clopidogrel 75 mg VO',                '{12:00}', true),
 ('HEMO','Atorvastatina 40 mg VO',              '{20:00}', false),
 ('HEMO','Heparina SC',                         '{06:00,14:00,22:00}', true),
 ('HEMO','Metoprolol 25 mg VO',                 '{08:00,20:00}', false);

-- Cuidados: cada paciente sorteia alguns; o horário recebe um deslocamento sorteado (0 a 90 min)
CREATE TEMP TABLE c_cuidados (sigla text, titulo text, categoria categoria_enum, procedimento text,
                              horarios time[], alta boolean, chance numeric) ON COMMIT DROP;
INSERT INTO c_cuidados VALUES
 ('*','Aferir sinais vitais','sinais_vitais','Verificar PA, FC, FR, temperatura, SatO2 e dor (escala 0-10). Comunicar alterações.','{08:00,14:00,20:00,02:00}',false,1.0),
 ('*','Glicemia capilar','exames','Realizar HGT e registrar. Aplicar escala de insulina se prescrita.','{07:00,11:00,17:00,22:00}',false,0.32),
 ('*','Banho no leito e higiene oral','outros','Realizar banho no leito, higiene oral e troca de roupa de cama.','{09:00}',false,0.24),
 ('*','Avaliar risco de queda (Morse)','outros','Aplicar escala de Morse, manter grades elevadas e campainha ao alcance.','{10:00,22:00}',false,0.21),
 ('*','Avaliar pele (escala de Braden)','outros','Aplicar escala de Braden e inspecionar proeminências ósseas.','{09:00,21:00}',false,0.21),
 ('*','Trocar equipo e identificar acesso','medicacao','Trocar equipo conforme protocolo e identificar data e hora.','{10:00}',false,0.14),
 ('PA','Coletar exames laboratoriais','exames','Coletar hemograma, eletrólitos, função renal e PCR conforme pedido.','{07:30,19:30}',false,0.42),
 ('PA','Realizar ECG de 12 derivações','exames','Realizar eletrocardiograma e entregar ao médico em até 10 min.','{08:30,20:30}',true,0.28),
 ('PA','Nebulização com broncodilatador','medicacao','Nebulizar com salbutamol e ipratrópio conforme prescrição, reavaliar ausculta.','{08:00,14:00,20:00,02:00}',false,0.21),
 ('PA','Reavaliar dor após analgesia','outros','Reaplicar escala de dor 30 min após a analgesia e registrar.','{09:30,15:30,21:30,03:30}',false,0.32),
 ('PA','Encaminhar para tomografia','exames','Checar jejum, acesso pérvio e acompanhar o paciente ao setor de imagem.','{10:30,22:30}',true,0.21),
 ('UTIA','Mudança de decúbito','mobilizacao','Mudar decúbito a cada 2h, proteger proeminências ósseas.','{08:00,12:00,16:00,20:00,00:00,04:00}',false,0.42),
 ('UTIA','Aspirar vias aéreas','outros','Aspirar tubo orotraqueal com técnica estéril, avaliar secreção.','{07:00,13:00,19:00,01:00}',true,0.42),
 ('UTIA','Balanço hídrico','outros','Fechar balanço hídrico parcial: entradas, diurese, drenos e perdas.','{06:00,18:00}',false,0.56),
 ('UTIA','Coletar gasometria arterial','exames','Coletar gasometria arterial e levar ao laboratório imediatamente.','{06:00,18:00}',true,0.42),
 ('UTIA','Curativo de cateter venoso central','curativo','Realizar curativo do CVC com clorexidina alcoólica, datar.','{10:00}',false,0.35),
 ('UTIA','Avaliação neurológica (Glasgow e pupilas)','sinais_vitais','Aplicar escala de Glasgow, avaliar pupilas e força motora.','{08:00,12:00,16:00,20:00,00:00,04:00}',true,0.28),
 ('UTIN','Aferir peso','exames','Pesar em balança digital antes da dieta e registrar.','{06:00}',false,0.56),
 ('UTIN','Dieta por sonda orogástrica','outros','Administrar dieta prescrita por gavagem, checar resíduo gástrico.','{06:00,12:00,18:00,00:00}',false,0.42),
 ('UTIN','Trocar fralda e avaliar diurese','outros','Trocar fralda, pesar e registrar diurese e evacuações.','{07:00,13:00,19:00,01:00}',false,0.35),
 ('UTIN','Controlar temperatura da incubadora','sinais_vitais','Verificar temperatura axilar e ajustar a incubadora.','{08:00,14:00,20:00,02:00}',false,0.42),
 ('UTIN','Fototerapia: proteção ocular e mudança de posição','outros','Conferir proteção ocular, distância do aparelho e mudar decúbito.','{08:00,14:00,20:00,02:00}',false,0.24),
 ('UTIN','Orientar a mãe sobre ordenha','outros','Orientar ordenha e armazenamento do leite materno.','{10:00,16:00}',false,0.21),
 ('USI','Pesar e conferir restrição hídrica','exames','Pesar em jejum e conferir o volume ingerido nas últimas 24h.','{06:00}',false,0.42),
 ('USI','Ventilação não invasiva','outros','Instalar VNI conforme prescrição, ajustar máscara e avaliar tolerância.','{10:00,22:00}',true,0.28),
 ('USI','Controle de diurese','outros','Medir diurese, registrar volume e aspecto.','{06:00,12:00,18:00,00:00}',false,0.42),
 ('USI','Monitorizar ritmo cardíaco','sinais_vitais','Conferir traçado no monitor, registrar ritmo e FC.','{08:00,16:00,00:00}',false,0.32),
 ('USI','Estimular deambulação assistida','mobilizacao','Deambular com auxílio no corredor, avaliar tolerância.','{10:00,16:00}',false,0.24),
 ('ICLI','Curativo de pé diabético','curativo','Limpar com SF 0,9%, aplicar cobertura prescrita e registrar aspecto.','{09:00}',false,0.24),
 ('ICLI','Elevar membro inferior e avaliar edema','mobilizacao','Manter membro elevado, medir circunferência e avaliar hiperemia.','{08:00,20:00}',false,0.24),
 ('ICLI','Transfundir concentrado de hemácias','medicacao','Checar identificação dupla, sinais vitais antes, aos 15 min e ao fim.','{14:00}',true,0.1),
 ('ICLI','Medir circunferência abdominal','exames','Medir circunferência abdominal na altura da cicatriz umbilical.','{07:00}',false,0.21),
 ('ICLI','Estimular deambulação','mobilizacao','Deambular com supervisão, observar dispneia e tontura.','{10:00,16:00}',false,0.28),
 ('ICIR','Curativo de ferida operatória','curativo','Avaliar ferida operatória, limpar com SF 0,9% e manter curativo seco.','{09:00,21:00}',false,0.52),
 ('ICIR','Controle de dreno','outros','Medir e esvaziar dreno, registrar volume e aspecto.','{06:00,18:00}',false,0.35),
 ('ICIR','Deambulação precoce','mobilizacao','Sentar fora do leito e deambular com auxílio, conforme liberação.','{10:00,16:00}',false,0.32),
 ('ICIR','Exercício respiratório (inspirômetro)','outros','Orientar 10 repetições no inspirômetro de incentivo.','{08:00,14:00,20:00}',false,0.28),
 ('ICIR','Avaliar sinal de Chvostek e Trousseau','sinais_vitais','Avaliar sinais de hipocalcemia e comunicar ao médico.','{08:00,16:00,00:00}',true,0.14),
 ('CC','Avaliar índice de Aldrete','sinais_vitais','Aplicar Aldrete-Kroulik a cada 15 min até alta da SRPA.','{07:15,11:15,15:15,19:15,23:15,03:15}',true,0.42),
 ('CC','Checklist de cirurgia segura','outros','Conferir identificação, lateralidade, jejum, consentimento e alergias.','{07:00,10:00,13:00,16:00,19:00}',true,0.35),
 ('CC','Avaliar sangramento e curativo','curativo','Inspecionar curativo e drenos, estimar perdas.','{08:00,12:00,16:00,20:00,00:00,04:00}',false,0.35),
 ('CC','Controlar irrigação vesical','outros','Conferir gotejamento e aspecto do efluente da irrigação.','{08:00,14:00,20:00,02:00}',false,0.17),
 ('MAT','Avaliar lóquios e involução uterina','outros','Avaliar altura uterina, tônus e volume e aspecto dos lóquios.','{08:00,20:00}',false,0.49),
 ('MAT','Auscultar BCF','sinais_vitais','Auscultar batimentos cardíacos fetais com sonar e registrar.','{07:00,11:00,15:00,19:00,23:00,03:00}',true,0.21),
 ('MAT','Apoiar amamentação','outros','Avaliar pega e posição, orientar livre demanda.','{09:00,15:00,21:00}',false,0.35),
 ('MAT','Avaliar reflexos patelares','sinais_vitais','Avaliar reflexo patelar, FR e diurese durante o sulfato de magnésio.','{06:00,10:00,14:00,18:00,22:00,02:00}',true,0.14),
 ('MAT','Curativo de cesárea','curativo','Avaliar incisão, retirar curativo após 24h e manter limpo e seco.','{09:00}',false,0.24),
 ('ONCO','Higienizar mãos e conferir isolamento protetor','outros','Conferir máscara, higiene das mãos e restrição de visitas.','{08:00,20:00}',false,0.28),
 ('ONCO','Avaliar mucosite oral','outros','Inspecionar mucosa oral e orientar bochecho prescrito.','{09:00,21:00}',false,0.28),
 ('ONCO','Monitorar infusão de quimioterapia','medicacao','Conferir acesso, vazão e sinais de extravasamento durante a infusão.','{09:30,11:30}',true,0.21),
 ('ONCO','Controle de dor (escala numérica)','outros','Aplicar escala numérica de dor e registrar resposta à analgesia.','{08:00,14:00,20:00,02:00}',false,0.35),
 ('ONCO','Conferir dreno torácico','outros','Conferir oscilação, borbulhamento e volume no frasco.','{06:00,18:00}',false,0.14),
 ('HEMO','Avaliar sítio de punção','curativo','Avaliar hematoma, sangramento e pulsos distais no sítio de punção.','{08:00,12:00,16:00,20:00}',true,0.42),
 ('HEMO','Afrouxar pulseira compressiva radial','outros','Afrouxar a pulseira conforme protocolo e observar sangramento.','{09:00,13:00,17:00,21:00}',false,0.28),
 ('HEMO','ECG pós-procedimento','exames','Realizar ECG de 12 derivações e comparar com o anterior.','{08:30,20:30}',true,0.28),
 ('HEMO','Coletar troponina seriada','exames','Coletar troponina conforme protocolo de dor torácica.','{06:00,12:00,18:00,00:00}',true,0.21),
 ('HEMO','Orientar repouso e hidratação','outros','Orientar repouso no leito e estimular ingesta hídrica pós-contraste.','{10:00,22:00}',false,0.24);

CREATE TEMP TABLE c_frases (tipo text, sigla text, texto text) ON COMMIT DROP;
INSERT INTO c_frases VALUES
 ('feito','*','Realizado conforme prescrição, sem intercorrências.'),
 ('feito','*','Realizado. Paciente colaborativo, tolerou bem o procedimento.'),
 ('feito','*','Executado e registrado. Sem alterações em relação à avaliação anterior.'),
 ('feito','*','Realizado com técnica asséptica. Paciente orientado sobre o cuidado.'),
 ('feito','*','Concluído. Familiar presente e orientado.'),
 ('evo','*','Paciente consciente, orientado, aceitando bem a dieta oferecida. Sem queixas no momento.'),
 ('evo','*','Refere melhora da dor após analgesia. Deambula com auxílio. Diurese presente e clara.'),
 ('evo','*','Noite tranquila, sono preservado. Sinais vitais estáveis durante o plantão.'),
 ('evo','*','Hemodinamicamente estável, afebril. Acesso venoso pérvio e sem sinais flogísticos.'),
 ('evo','*','Queixa-se de náusea leve, medicado conforme prescrição com melhora.'),
 ('evo','UTIA','Sedado (RASS -3), em VM modo PCV, sem esforço respiratório. Noradrenalina em redução.'),
 ('evo','UTIA','Despertar diário realizado, abre os olhos ao chamado. Balanço hídrico positivo de 600 mL.'),
 ('evo','UTIN','Ativo e reativo ao manuseio, sucção débil. Ganho de 20 g em relação ao peso anterior.'),
 ('evo','UTIN','Mãe presente, realizou contato pele a pele por 1h. Bom padrão respiratório em CPAP.'),
 ('evo','USI','Tolerou VNI por 2h, dispneia aos médios esforços. Edema de MMII 2+/4+.'),
 ('evo','ICIR','Ferida operatória limpa e seca, sem sinais de infecção. Dreno com débito seroso de 40 mL.'),
 ('evo','ICIR','Deambulou no corredor com auxílio, aceitou dieta leve sem náuseas.'),
 ('evo','CC','Aldrete 10, dor 2/10, liberado da SRPA para a unidade de internação.'),
 ('evo','MAT','Útero contraído abaixo da cicatriz umbilical, lóquios rubros em pequena quantidade. RN em seio materno.'),
 ('evo','MAT','PA 130x85 em sulfato de magnésio, reflexos patelares presentes, diurese de 60 mL/h.'),
 ('evo','ONCO','Neutropênica, afebril. Mucosite grau I, aceitando dieta pastosa.'),
 ('evo','ONCO','Dor controlada (3/10) com morfina oral. Família acompanhando, orientada sobre cuidados.'),
 ('evo','HEMO','Pulso radial presente, sem hematoma no sítio de punção. Assintomático, ECG sem alterações.'),
 ('evo','PA','Aguardando resultado de exames. Dor reduziu de 8 para 3 após analgesia.'),
 ('inter','*','Apresentou pico febril (38,6 °C). Colhidas hemoculturas, medicado e médico comunicado.'),
 ('inter','*','Perda do acesso venoso periférico. Realizada nova punção em MSE na 2ª tentativa.'),
 ('inter','*','Episódio de vômito com restos alimentares. Cabeceira elevada e antiemético administrado.'),
 ('inter','*','Queda de saturação para 88% em ar ambiente. Instalado O2 por cateter nasal 2 L/min, SatO2 95%.'),
 ('inter','*','PA 180x100 com cefaleia. Médico plantonista avaliou e prescreveu anti-hipertensivo.'),
 ('inter','*','Paciente agitado e confuso durante a noite. Contenção evitada, familiar acionado.'),
 ('obs','*','Família orientada sobre horário de visita e rotina da unidade.'),
 ('obs','*','Solicitada avaliação da nutrição para ajuste de dieta.'),
 ('obs','*','Discutido caso em visita multiprofissional. Plano de alta em 48h.'),
 ('obs','*','Aguardando vaga de transferência. Família ciente.');

CREATE TEMP TABLE c_pessoas (tipo text, valor text) ON COMMIT DROP;
INSERT INTO c_pessoas SELECT 'f', unnest(ARRAY['Ana','Beatriz','Camila','Daniela','Eduarda','Fernanda','Gabriela','Helena','Isabela','Júlia','Karina','Larissa','Mariana','Natália','Olívia','Patrícia','Rafaela','Sofia','Tatiane','Valentina','Yasmin','Alice','Bianca','Clara','Débora','Elisa','Flávia','Giovana','Heloísa','Jéssica','Laura','Manuela','Nicole','Paula','Renata','Simone','Tainá','Vanessa','Estefane','Lívia']);
INSERT INTO c_pessoas SELECT 'm', unnest(ARRAY['André','Bruno','Carlos','Daniel','Eduardo','Felipe','Gustavo','Henrique','Igor','João','Lucas','Marcelo','Nicolas','Otávio','Pedro','Rafael','Samuel','Thiago','Vinícius','Wesley','Arthur','Bernardo','Caio','Diego','Enzo','Fábio','Gabriel','Heitor','Leandro','Mateus','Murilo','Paulo','Ricardo','Sérgio','Victor','Wdson','Antônio','Benedito','Raimundo','José']);
INSERT INTO c_pessoas SELECT 's', unnest(ARRAY['Silva','Santos','Oliveira','Souza','Rodrigues','Ferreira','Alves','Pereira','Lima','Gomes','Costa','Ribeiro','Martins','Carvalho','Almeida','Lopes','Soares','Fernandes','Vieira','Barbosa','Rocha','Dias','Nascimento','Andrade','Moreira','Nunes','Marques','Machado','Mendes','Freitas','Cardoso','Ramos','Gonçalves','Santana','Teixeira','Araújo','Pinto','Moura','Cavalcanti','Monteiro','Batista','Correia','Barros','Farias','Rezende','Brito','Campos','Queiroz','Tavares','Azevedo']);

-- ---------------------------------------------------------------- geração
DO $$
DECLARE
    TZ constant text := 'America/Sao_Paulo';
    v_hash constant text := '$2b$10$vBM4IxKY/bK4U6LndlcLCOvPVD6/aBqs0x5vCEeRKfsPfu3iO/i5.'; -- 123456
    v_ufs text[] := ARRAY['SP','RJ','MG','BA','CE','PE','PR','RS','SC','GO','PA','DF'];

    -- plantão atual (mesma regra do back-end: antes das 07h ainda é o noturno de ontem)
    v_agora_local timestamp := now() AT TIME ZONE TZ;
    v_data  date := CASE WHEN extract(hour FROM v_agora_local) < 7 THEN v_agora_local::date - 1 ELSE v_agora_local::date END;
    v_turno turno_enum := CASE WHEN extract(hour FROM v_agora_local) BETWEEN 7 AND 18 THEN 'diurno' ELSE 'noturno' END::turno_enum;

    a record; p record; m record; c record; t record; s record; e record;
    v_ala_id uuid; v_leito_id uuid; v_pac_id uuid; v_tar_id uuid; v_id uuid;
    v_coren int; v_cpf bigint := 30000000000;
    v_nome text; v_sexo text; v_pos int; v_eq text; v_turno_eq turno_enum;
    v_d date; v_tn turno_enum; v_ini timestamptz; v_fim timestamptz;
    v_ts timestamptz; v_conc timestamptz; v_status status_tarefa_enum; v_rep timestamptz;
    v_resp uuid; v_outro uuid; v_por uuid; v_off_med interval; v_off_cui interval;
    v_hora time; v_dia_t date; i int; k int; n int; v_aux text;
    v_duty uuid[]; v_chefes uuid[];
    v_cont jsonb; v_leitos jsonb; v_rep_n int; v_enc timestamptz;
    v_lista text := '';
BEGIN
    -- ---------- limpeza do que este seed criou (ordem importa por causa das chaves)
    DELETE FROM pacientes WHERE cpf BETWEEN '30000000001' AND '30000009999';
    DELETE FROM pacientes WHERE cpf BETWEEN '10000000001' AND '10000000100';  -- seed antigo
    DELETE FROM enfermeiros WHERE email LIKE '%@enfermagemflow.com.br';         -- leva escalas e relatórios
    DELETE FROM leitos WHERE ala_id IN (SELECT id FROM alas WHERE nome IN (SELECT nome FROM c_alas));
    DELETE FROM alas WHERE nome IN (SELECT nome FROM c_alas);

    CREATE TEMP TABLE IF NOT EXISTS g_equipe (ala_ord int, ala_id uuid, eq text, turno turno_enum, pos int, id uuid, coren text, nome text) ON COMMIT DROP;
    CREATE TEMP TABLE IF NOT EXISTS g_pac (id uuid, ala_ord int, sigla text, leito text, slot int, off_med interval, off_cui interval) ON COMMIT DROP;
    CREATE TEMP TABLE IF NOT EXISTS g_turnos (d date, turno turno_enum, ini timestamptz, fim timestamptz, atual boolean, passado boolean) ON COMMIT DROP;
    TRUNCATE g_equipe, g_pac, g_turnos;

    -- ---------- plantões: 7 dias para trás, o atual e 7 dias para a frente
    FOR k IN -7..7 LOOP
        v_d := v_data + k;
        FOREACH v_tn IN ARRAY ARRAY['diurno','noturno']::turno_enum[] LOOP
            v_ini := (v_d + CASE WHEN v_tn = 'diurno' THEN time '07:00' ELSE time '19:00' END) AT TIME ZONE TZ;
            v_fim := v_ini + interval '12 hours';
            INSERT INTO g_turnos VALUES (v_d, v_tn, v_ini, v_fim, (v_d = v_data AND v_tn = v_turno), v_fim <= now());
        END LOOP;
    END LOOP;

    -- ---------- alas, equipe e leitos
    v_coren := 100000;
    FOR a IN SELECT * FROM c_alas ORDER BY ord LOOP
        INSERT INTO alas (nome) VALUES (a.nome) RETURNING id INTO v_ala_id;

        -- 1 chefe + Diurno A (2), Diurno B (2), Noturno A (2), Noturno B (2)
        v_pos := 0;
        FOREACH v_eq IN ARRAY ARRAY['chefe','DA','DA','DB','DB','NA','NA','NB','NB'] LOOP
            v_pos := v_pos + 1;
            v_coren := v_coren + 1;
            v_sexo := CASE WHEN random() < 0.7 THEN 'f' ELSE 'm' END;  -- maioria feminina, como na enfermagem
            v_nome := (SELECT valor FROM c_pessoas WHERE tipo = v_sexo ORDER BY random() LIMIT 1) || ' ' ||
                      (SELECT string_agg(valor, ' ') FROM (SELECT valor FROM c_pessoas WHERE tipo = 's' ORDER BY random() LIMIT 2) x);
            INSERT INTO enfermeiros (nome, email, coren, cargo, password_hash, uf, ala_id)
            VALUES (v_nome,
                    lower(a.sigla) || '.' || v_coren || '@enfermagemflow.com.br',
                    v_coren::text,
                    CASE WHEN v_eq = 'chefe' THEN 'chefe' ELSE 'enfermeiro' END::cargo_enum,
                    v_hash,
                    v_ufs[1 + floor(random() * array_length(v_ufs, 1))::int],
                    v_ala_id)
            RETURNING id INTO v_id;
            INSERT INTO g_equipe VALUES (a.ord, v_ala_id, v_eq,
                CASE WHEN v_eq LIKE 'N%' THEN 'noturno' WHEN v_eq LIKE 'D%' THEN 'diurno' END::turno_enum,
                v_pos, v_id, v_coren::text, v_nome);
        END LOOP;

        -- 18 leitos: 16 ocupados; dos outros 2, sorteia livre ou manutenção
        FOR i IN 1..18 LOOP
            INSERT INTO leitos (codigo, ala_id, status)
            VALUES (a.sigla || '-' || lpad(i::text, 2, '0'), v_ala_id,
                    CASE WHEN i <= 16 THEN 'ocupado' WHEN random() < 0.6 THEN 'livre' ELSE 'manutencao' END::status_leito_enum)
            RETURNING id INTO v_leito_id;
            CONTINUE WHEN i > 16;

            -- paciente
            v_cpf := v_cpf + 1;
            v_sexo := CASE WHEN a.so_mulheres OR random() < 0.5 THEN 'f' ELSE 'm' END;
            v_aux := CASE WHEN a.sigla = 'UTIN' THEN CASE WHEN random() < 0.5 THEN 'neo' ELSE 'ped' END ELSE '*' END;
            v_nome := (SELECT valor FROM c_pessoas WHERE tipo = v_sexo ORDER BY random() LIMIT 1) || ' ' ||
                      (SELECT string_agg(valor, ' ') FROM (SELECT valor FROM c_pessoas WHERE tipo = 's' ORDER BY random() LIMIT 2) x);
            INSERT INTO pacientes (nome, data_nascimento, cpf, quadro_clinico, pontos_atencao, leito_id)
            VALUES (
                v_nome,
                CASE WHEN v_aux = 'neo'
                     THEN current_date - (1 + floor(random() * 25))::int                      -- recém-nascido
                     WHEN v_aux = 'ped'
                     THEN current_date - (60 + floor(random() * 365 * 11))::int               -- 2 meses a 11 anos
                     ELSE current_date - (floor((a.idade_min + random() * (a.idade_max - a.idade_min)) * 365.25)
                                          + floor(random() * 300))::int END,
                lpad(v_cpf::text, 11, '0'),
                (SELECT texto FROM c_quadros WHERE sigla = a.sigla AND perfil IN ('*', v_aux) ORDER BY random() LIMIT 1),
                ARRAY(SELECT texto FROM c_alertas WHERE sigla IN ('*', a.sigla)
                      ORDER BY random() LIMIT (1 + floor(random() * 3))::int),
                v_leito_id)
            RETURNING id INTO v_pac_id;

            INSERT INTO g_pac VALUES (v_pac_id, a.ord, a.sigla, a.sigla || '-' || lpad(i::text, 2, '0'), i,
                (floor(random() * 4) * interval '1 hour'),         -- prescrição deslocada 0-3 h
                (floor(random() * 7) * interval '15 minutes'));    -- cuidados deslocados 0-90 min

            -- prescrição: 2 a 4 itens (os da ala têm mais chance)
            INSERT INTO medicacoes (paciente_id, nome, horarios)
            SELECT v_pac_id, x.nome,
                   ARRAY(SELECT (h + (SELECT off_med FROM g_pac WHERE id = v_pac_id))::time
                           FROM unnest(x.horarios) h ORDER BY 1)
              FROM (SELECT nome, horarios FROM c_meds WHERE sigla IN ('*', a.sigla)
                     ORDER BY (sigla = a.sigla) DESC, random() LIMIT (2 + floor(random() * 2))::int) x;
        END LOOP;
    END LOOP;

    -- ---------- escalas (12x36): equipe A trabalha nos dias pares em relação a hoje, B nos ímpares
    -- chefes: 5 no diurno e 5 no noturno, revezando dias
    FOR s IN SELECT * FROM g_turnos ORDER BY ini LOOP
        FOR e IN
            SELECT * FROM g_equipe ge
             WHERE (ge.eq <> 'chefe' AND ge.turno = s.turno
                    AND right(ge.eq, 1) = CASE WHEN (s.d - v_data) % 2 = 0 THEN 'A' ELSE 'B' END)
                OR (ge.eq = 'chefe'
                    AND (CASE WHEN ge.ala_ord <= 5 THEN 'diurno' ELSE 'noturno' END)::turno_enum = s.turno
                    AND (((ge.ala_ord + (s.d - v_data)) % 2) + 2) % 2 = 1)
        LOOP
            INSERT INTO escalas (enfermeiro_id, ala_id, data, turno, iniciado_em, encerrado_em)
            VALUES (e.id, e.ala_id, s.d, s.turno,
                    CASE WHEN s.ini <= now() THEN s.ini + ((floor(random() * 26) - 15) * interval '1 minute') END,
                    CASE WHEN s.passado THEN s.fim - (floor(random() * 41) - 10) * interval '1 minute' END);
        END LOOP;
    END LOOP;

    -- ---------- responsável atual de cada paciente
    -- leitos 01-10: a dupla da equipe de plantão agora (leitos ímpares com o 1º, pares com o 2º)
    UPDATE pacientes pa
       SET enfermeiro_id = (
           SELECT ge.id FROM g_equipe ge
            WHERE ge.ala_ord = gp.ala_ord AND ge.turno = v_turno AND ge.eq LIKE '%A'
            ORDER BY ge.pos OFFSET ((gp.slot - 1) % 2) LIMIT 1)
      FROM g_pac gp WHERE gp.id = pa.id AND gp.slot <= 10;
    -- leitos 11-16: um para cada um dos outros 6 enfermeiros da ala (ninguém fica sem cuidados)
    UPDATE pacientes pa
       SET enfermeiro_id = (
           SELECT ge.id FROM g_equipe ge
            WHERE ge.ala_ord = gp.ala_ord AND ge.eq <> 'chefe'
              AND NOT (ge.turno = v_turno AND ge.eq LIKE '%A')
            ORDER BY ge.pos OFFSET (gp.slot - 11) LIMIT 1)
      FROM g_pac gp WHERE gp.id = pa.id AND gp.slot > 10;

    -- ---------- cuidados de cada plantão (passados, o atual e os próximos 7 dias)
    FOR s IN SELECT * FROM g_turnos ORDER BY ini LOOP
        FOR p IN SELECT * FROM g_pac LOOP
            -- dupla de plantão nesta ala: leitos ímpares com o 1º, pares com o 2º
            SELECT array_agg(ge.id ORDER BY ge.pos) INTO v_duty FROM g_equipe ge
             WHERE ge.ala_ord = p.ala_ord AND ge.turno = s.turno
               AND right(ge.eq, 1) = CASE WHEN (s.d - v_data) % 2 = 0 THEN 'A' ELSE 'B' END;
            v_resp  := v_duty[1 + ((p.slot - 1) % 2)];
            v_outro := v_duty[1 + (p.slot % 2)];
            -- plantão atual e futuros: os cuidados ficam com o enfermeiro responsável pelo leito
            IF s.ini >= (SELECT ini FROM g_turnos WHERE atual) THEN
                SELECT enfermeiro_id INTO v_resp FROM pacientes WHERE id = p.id;
                v_outro := v_resp;
            END IF;

            -- lista do plantão: medicações nos horários da prescrição + cuidados sorteados
            FOR t IN
                SELECT 'Administrar ' || md.nome AS titulo, 'medicacao'::categoria_enum AS categoria,
                       'Conferir os 9 certos da administração e administrar: ' || md.nome || '.' AS procedimento,
                       h AS hora, COALESCE(cm.alta, false) AS alta
                  FROM medicacoes md
                  CROSS JOIN LATERAL unnest(md.horarios) h
                  LEFT JOIN c_meds cm ON cm.nome = md.nome
                 WHERE md.paciente_id = p.id
                UNION ALL
                SELECT cc.titulo, cc.categoria, cc.procedimento, (h + p.off_cui)::time, cc.alta
                  FROM c_cuidados cc
                  CROSS JOIN LATERAL unnest(cc.horarios) h
                 WHERE cc.sigla IN ('*', p.sigla)
                   AND random() < cc.chance
            LOOP
                -- encaixa o horário dentro do plantão (o noturno atravessa a meia-noite)
                v_dia_t := CASE WHEN s.turno = 'noturno' AND t.hora < time '07:00' THEN s.d + 1 ELSE s.d END;
                v_ts := (v_dia_t + t.hora) AT TIME ZONE TZ;
                CONTINUE WHEN v_ts < s.ini OR v_ts >= s.fim;

                v_status := 'pendente'; v_conc := NULL; v_por := NULL; v_rep := NULL;

                IF s.passado THEN
                    -- plantão já encerrado: quase tudo feito; o que sobrou do último plantão foi repassado
                    IF random() < 0.96 THEN
                        v_status := 'concluida';
                    ELSIF s.fim = (SELECT ini FROM g_turnos WHERE atual) AND random() < 0.7 THEN
                        v_rep := v_ts; v_ts := s.fim;       -- repassada ao plantão atual
                    END IF;
                ELSIF v_ts < now() - interval '15 minutes' THEN
                    IF random() < 0.72 THEN v_status := 'concluida'; END IF;   -- o resto fica atrasado
                ELSIF v_ts < now() + interval '15 minutes' THEN
                    IF random() < 0.25 THEN v_status := 'concluida'; END IF;   -- o resto fica em atenção
                END IF;

                IF v_status = 'concluida' THEN
                    v_conc := least(now() - interval '2 minutes',
                                    v_ts + ((floor(random() * 61) - 25) * interval '1 minute'));
                    v_por := CASE WHEN random() < 0.88 THEN v_resp ELSE v_outro END;
                END IF;

                INSERT INTO tarefas (tarefa, categoria, prioridade, procedimento, horario_limite, status,
                                     material_confirmado, paciente_id, enfermeiro_id, concluida_em, concluida_por,
                                     repassada_de, created_at, updated_at)
                VALUES (t.titulo, t.categoria,
                        CASE WHEN t.alta OR random() < 0.08 THEN 'alta' ELSE 'normal' END::prioridade_enum,
                        t.procedimento, v_ts, v_status,
                        v_status = 'concluida' OR (s.atual AND v_ts > now() AND random() < 0.2),
                        p.id, v_resp, v_conc, v_por, v_rep,
                        least(now(), s.ini - interval '30 minutes'), least(now(), COALESCE(v_conc, s.ini)))
                RETURNING id INTO v_tar_id;

                IF v_status = 'concluida' THEN
                    INSERT INTO registros (paciente_id, tipo, texto, autor_id, tarefa_id, created_at)
                    VALUES (p.id, 'cuidado_concluido',
                            t.titulo || ': ' || (SELECT texto FROM c_frases WHERE tipo = 'feito' ORDER BY random() LIMIT 1),
                            v_por, v_tar_id, v_conc);
                END IF;
            END LOOP;

            -- histórico do plantão: evolução, às vezes intercorrência ou observação da chefia
            v_ts := s.fim - ((30 + floor(random() * 120)) * interval '1 minute');
            IF v_ts < now() THEN
                INSERT INTO registros (paciente_id, tipo, texto, autor_id, created_at)
                VALUES (p.id, 'evolucao',
                        (SELECT texto FROM c_frases WHERE tipo = 'evo' AND sigla IN ('*', p.sigla)
                          ORDER BY (sigla = p.sigla) DESC, random() LIMIT 1),
                        v_resp, v_ts);
            END IF;
            IF random() < 0.07 THEN
                v_ts := s.ini + ((60 + floor(random() * 540)) * interval '1 minute');
                IF v_ts < now() THEN
                    INSERT INTO registros (paciente_id, tipo, texto, autor_id, created_at)
                    VALUES (p.id, 'intercorrencia',
                            (SELECT texto FROM c_frases WHERE tipo = 'inter' ORDER BY random() LIMIT 1), v_resp, v_ts);
                END IF;
            END IF;
            IF random() < 0.05 THEN
                v_ts := s.ini + ((90 + floor(random() * 480)) * interval '1 minute');
                IF v_ts < now() THEN
                    INSERT INTO registros (paciente_id, tipo, texto, autor_id, created_at)
                    VALUES (p.id, 'observacao',
                            (SELECT texto FROM c_frases WHERE tipo = 'obs' ORDER BY random() LIMIT 1),
                            (SELECT id FROM g_equipe WHERE ala_ord = p.ala_ord AND eq = 'chefe'), v_ts);
                END IF;
            END IF;
        END LOOP;
    END LOOP;

    -- ---------- tarefas canceladas: parte do que não foi feito em plantões passados (e não repassado)
    --            e alguns cuidados futuros do plantão atual
    UPDATE tarefas tf SET status = 'cancelada', updated_at = least(now(), tf.horario_limite)
      FROM g_pac gp
     WHERE gp.id = tf.paciente_id AND tf.status = 'pendente' AND tf.repassada_de IS NULL
       AND ((tf.horario_limite < (SELECT ini FROM g_turnos WHERE atual) AND random() < 0.4)
         OR (tf.horario_limite > now() + interval '1 hour' AND random() < 0.03));

    -- ---------- casos de cadastro: senha provisória e profissional desativado
    UPDATE enfermeiros SET trocar_senha = true WHERE coren = '100090';
    INSERT INTO enfermeiros (nome, email, coren, cargo, password_hash, uf, ala_id, ativo)
    VALUES ('Rodrigo Pires Andrade', 'pa.100091@enfermagemflow.com.br', '100091', 'enfermeiro', v_hash, 'SP',
            (SELECT ala_id FROM g_equipe WHERE ala_ord = 1 LIMIT 1), false);

    -- ---------- relatórios dos plantões encerrados ("foto" como no botão Encerrar plantão)
    FOR e IN
        SELECT es.id AS escala_id, es.enfermeiro_id, es.data, es.turno, es.encerrado_em,
               en.cargo, gt.ini, gt.fim
          FROM escalas es
          JOIN enfermeiros en ON en.id = es.enfermeiro_id
          JOIN g_turnos gt ON gt.d = es.data AND gt.turno = es.turno
         WHERE es.encerrado_em IS NOT NULL AND en.email LIKE '%@enfermagemflow.com.br'
           AND (en.cargo = 'enfermeiro' OR es.encerrado_em > now() - interval '48 hours')
    LOOP
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'horario', to_char(COALESCE(t2.repassada_de, t2.horario_limite) AT TIME ZONE TZ, 'HH24:MI'),
                   'leito', l.codigo,
                   'tarefa', t2.tarefa,
                   'responsavel', COALESCE(r.nome, '—'),
                   'concluida', t2.status = 'concluida' AND t2.concluida_em <= e.encerrado_em,
                   'diferenca_min', floor(extract(epoch FROM (COALESCE(t2.repassada_de, t2.horario_limite) - e.encerrado_em)) / 60)::int
               ) ORDER BY COALESCE(t2.repassada_de, t2.horario_limite), l.codigo, t2.tarefa), '[]'::jsonb),
               COALESCE(jsonb_agg(DISTINCT l.codigo) FILTER (WHERE l.codigo IS NOT NULL), '[]'::jsonb),
               count(*) FILTER (WHERE t2.repassada_de IS NOT NULL)
          INTO v_cont, v_leitos, v_rep_n
          FROM tarefas t2
          JOIN pacientes pa ON pa.id = t2.paciente_id
          LEFT JOIN leitos l ON l.id = pa.leito_id
          LEFT JOIN enfermeiros r ON r.id = t2.enfermeiro_id
         WHERE t2.status <> 'cancelada'
           AND COALESCE(t2.repassada_de, t2.horario_limite) >= e.ini
           AND COALESCE(t2.repassada_de, t2.horario_limite) <  e.fim
           AND (e.cargo = 'chefe' OR t2.enfermeiro_id = e.enfermeiro_id);

        INSERT INTO relatorios (escala_id, enfermeiro_id, todas_alas, conteudo, created_at)
        VALUES (e.escala_id, e.enfermeiro_id, e.cargo = 'chefe',
                jsonb_build_object('leitos', (SELECT jsonb_agg(x ORDER BY x) FROM jsonb_array_elements_text(v_leitos) x),
                                   'cuidados', v_cont, 'repassadas', v_rep_n),
                e.encerrado_em);
    END LOOP;

    -- ---------- quem está de plantão agora
    FOR e IN
        SELECT a2.nome AS ala, string_agg(ge.coren || ' ' || ge.nome, ', ' ORDER BY ge.pos) AS quem
          FROM g_equipe ge JOIN c_alas a2 ON a2.ord = ge.ala_ord
         WHERE ge.turno = v_turno AND ge.eq LIKE '%A'
         GROUP BY a2.ord, a2.nome ORDER BY a2.ord
    LOOP
        v_lista := v_lista || E'\n  ' || rpad(e.ala, 28) || e.quem;
    END LOOP;
    SELECT count(*) INTO n FROM g_equipe ge
     WHERE ge.eq <> 'chefe'
       AND NOT EXISTS (SELECT 1 FROM tarefas tf, g_turnos gx
                        WHERE gx.atual AND tf.enfermeiro_id = ge.id
                          AND COALESCE(tf.repassada_de, tf.horario_limite) >= gx.ini
                          AND COALESCE(tf.repassada_de, tf.horario_limite) <  gx.fim);
    RAISE NOTICE E'Plantão atual: % de %. Senha de todos: 123456. Chefe: 100001.\nEnfermeiros de plantão agora:%\nEnfermeiros sem cuidados no plantão atual: %\nCuidados gerados até o plantão noturno de % (7 dias).',
        v_turno, to_char(v_data, 'DD/MM/YYYY'), v_lista, n, to_char(v_data + 7, 'DD/MM/YYYY');
END $$;

COMMIT;

-- Conferência rápida
SELECT (SELECT count(*) FROM alas)        AS alas,
       (SELECT count(*) FROM enfermeiros) AS profissionais,
       (SELECT count(*) FROM pacientes)   AS pacientes,
       (SELECT count(*) FROM escalas)     AS escalas,
       (SELECT count(*) FROM tarefas)     AS tarefas,
       (SELECT count(*) FROM registros)   AS registros,
       (SELECT count(*) FROM relatorios)  AS relatorios;