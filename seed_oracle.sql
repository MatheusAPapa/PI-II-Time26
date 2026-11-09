
-- SCRIPT DE SEED PARA ORACLE - Projeto PI-II-Time26

-- Instruções:
-- 1. Conecte ao Oracle
-- 2. Execute este script: @seed_oracle.sql
-- 3. Reinicie o servidor Node.js



-- 1. Limpar dados existentes (ordem inversa das Foreign Keys)

DELETE FROM COMENTARIOS;
DELETE FROM DEMANDAS;
DELETE FROM USUARIOS;
DELETE FROM PROJETOS;

COMMIT;

-- 2. Inserir PROJETOS

INSERT INTO PROJETOS (ID, NOME) VALUES (1, 'Sistema de Acompanhamento de Demandas');
INSERT INTO PROJETOS (ID, NOME) VALUES (2, 'Portal do Aluno');
INSERT INTO PROJETOS (ID, NOME) VALUES (3, 'Aplicativo de Biblioteca');

-- 3. Inserir USUARIOS

INSERT INTO USUARIOS (ID, NOME, EMAIL, SENHA, PERFIL) VALUES (1, 'Ana Souza', 'ana.souza@pi2.com', 'admin123', 'Administrador');
INSERT INTO USUARIOS (ID, NOME, EMAIL, SENHA, PERFIL) VALUES (2, 'Bruno Lima', 'bruno.lima@pi2.com', 'lider123', 'Líder de Projeto');
INSERT INTO USUARIOS (ID, NOME, EMAIL, SENHA, PERFIL) VALUES (3, 'Carla Mendes', 'carla.mendes@pi2.com', 'lider123', 'Líder de Projeto');
INSERT INTO USUARIOS (ID, NOME, EMAIL, SENHA, PERFIL) VALUES (4, 'Diego Rocha', 'diego.rocha@pi2.com', 'membro123', 'Membro da Equipe');
INSERT INTO USUARIOS (ID, NOME, EMAIL, SENHA, PERFIL) VALUES (5, 'Elisa Prado', 'elisa.prado@pi2.com', 'membro123', 'Membro da Equipe');

-- 4. Inserir DEMANDAS (15 demandas)

INSERT INTO DEMANDAS (ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO)
VALUES (1, 'Criar tela de login com validação', 'Desenvolver a tela de login com validação dos campos.', 'Tarefa', 'Alta', 'Concluída', 1, 3, TO_DATE('2026-10-20', 'YYYY-MM-DD'), TO_DATE('2026-11-03', 'YYYY-MM-DD'), TO_DATE('2026-11-04', 'YYYY-MM-DD'));

INSERT INTO DEMANDAS (ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO)
VALUES (2, 'Corrigir erro ao salvar demanda', 'Ao salvar uma demanda sem responsável o sistema trava.', 'Defeito', 'Crítica', 'Aberta', 1, NULL, TO_DATE('2026-11-07', 'YYYY-MM-DD'), TO_DATE('2026-11-07', 'YYYY-MM-DD'), TO_DATE('2026-11-11', 'YYYY-MM-DD'));

INSERT INTO DEMANDAS (ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO)
VALUES (3, 'Documentar as rotas da API', 'Escrever a documentação das rotas GET e POST.', 'Documentação', 'Baixa', 'Aberta', 2, 4, TO_DATE('2026-11-06', 'YYYY-MM-DD'), TO_DATE('2026-11-06', 'YYYY-MM-DD'), TO_DATE('2026-11-19', 'YYYY-MM-DD'));

INSERT INTO DEMANDAS (ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO)
VALUES (4, 'Implementar filtros na listagem', 'Permitir filtrar a listagem por status e prioridade.', 'Melhoria', 'Média', 'Em andamento', 1, 5, TO_DATE('2026-11-02', 'YYYY-MM-DD'), TO_DATE('2026-11-01', 'YYYY-MM-DD'), TO_DATE('2026-11-12', 'YYYY-MM-DD'));

INSERT INTO DEMANDAS (ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO)
VALUES (5, 'Falha de autenticação para o perfil Membro', 'Membros da equipe não conseguem entrar no sistema.', 'Defeito', 'Crítica', 'Em andamento', 2, 2, TO_DATE('2026-11-03', 'YYYY-MM-DD'), TO_DATE('2026-11-01', 'YYYY-MM-DD'), TO_DATE('2026-11-10', 'YYYY-MM-DD'));

COMMIT;

-- 5. Verificar se tudo foi inserido corretamente

SELECT 'PROJETOS' AS TABELA, COUNT(*) AS QTDE FROM PROJETOS
UNION ALL
SELECT 'USUARIOS', COUNT(*) FROM USUARIOS
UNION ALL
SELECT 'DEMANDAS', COUNT(*) FROM DEMANDAS
UNION ALL
SELECT 'COMENTARIOS', COUNT(*) FROM COMENTARIOS;