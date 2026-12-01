# PI-II-Time26

Sistema de Acompanhamento de Demandas de Desenvolvimento — Projeto Integrador II, curso de Engenharia de Software, PUC Campinas (2026).

## Integrantes

* Daniel de Castro
* Gabriela Tomie Mauri Tajima
* Luis Gustavo Fortunato Filho
* Matheus Augusto Papa Batista
* Rafael Salazar Ahumada Comitre

Professora: Renata Antonia Tadeu Arantes.

---

## Sobre o projeto

O sistema permite cadastrar, listar, visualizar detalhes, editar e cancelar demandas de desenvolvimento (tarefas, defeitos, melhorias e documentação), organizadas por projeto, com controle de acesso por perfil de usuário (Administrador, Líder de Projeto e Membro da Equipe). Não há exclusão física de registros: demandas canceladas recebem o status "Cancelada".

O frontend usa HTML5, CSS3 e JavaScript puro (com Bootstrap), consumindo uma API REST em Node.js + TypeScript + Express. O banco de dados relacional é Oracle.

---

## Pré-requisitos

Antes de rodar o projeto, você precisa ter instalado:

* **Node.js** (última versão LTS) — inclui o `npm`
* **Oracle Database** (ou Oracle XE) com a instância acessível
* **Git**

---

## Variáveis de ambiente (`.env`)

Crie um arquivo `backend/.env` na raiz do backend com o seguinte conteúdo mínimo:

```env
ORACLE_HOST=localhost
ORACLE_PORT=1521
ORACLE_SERVICE=XE
ORACLE_USER=seu_usuario_oracle
ORACLE_PASSWORD=sua_senha_oracle
PORT=3000
SESSION_SECRET=uma_chave_secreta_qualquer_para_sessao
```

O `SESSION_SECRET` é obrigatório para assinar os cookies de sessão (`express-session`). Nunca suba esse arquivo para o repositório (ele já está no `.gitignore`).

---

## Instalação

1. Clone o repositório:

```bash
git clone https://github.com/MatheusAPapa/PI-II-Time26.git
cd PI-II-Time26
```

2. Instale as dependências do backend:

```bash
cd backend
npm install
cd ..
```

O frontend não precisa de instalação (é HTML/CSS/JS puro). As telas são servidas pelo próprio backend, que também responde às chamadas da API.

---

## Banco de dados (Oracle)

O projeto utiliza Oracle. Execute o script de seed para criar as tabelas e inserir os dados iniciais:

```bash
# Conecte ao Oracle como usuário com privilégios e rode:
@backend/seed_oracle.sql
```

O arquivo `seed_oracle.sql` cria as tabelas `PROJETOS`, `USUARIOS`, `PROJETO_USUARIO`, `DEMANDAS`, `COMENTARIOS` e `HISTORICO_ALTERACOES`, além de popular usuários, projetos, vínculos e demandas.

---

## Rodando a aplicação

### Backend

```bash
cd backend
npm run dev
```

O servidor inicia na porta `3000` (ou na definida em `PORT` no `.env`). O script `dev` usa `tsx watch` para recarregar automaticamente ao salvar arquivos TypeScript.

### Frontend

Com o backend rodando, abra no navegador:

```
http://localhost:3000/telaLogin.html
```

Acessar qualquer outra tela sem estar logado redireciona para o login. Após entrar, navegue por listagem, cadastro, edição, detalhes e dashboard.

---

## Contas de teste (seed)

As contas abaixo são criadas pelo `seed_oracle.sql` e também existem como fallback em memória (`backend/src/data/dados.ts`):

| Nome | E-mail | Senha | Perfil |
|------|--------|-------|--------|
| Ana Souza | ana.souza@pi2.com | `Admin123!` | Administrador |
| Bruno Lima | bruno.lima@pi2.com | `Lider123#` | Líder de Projeto |
| Carla Mendes | carla.mendes@pi2.com | `Lider123#` | Líder de Projeto |
| Diego Rocha | diego.rocha@pi2.com | `Membro123_` | Membro da Equipe |
| Elisa Prado | elisa.prado@pi2.com | `Membro123_` | Membro da Equipe |

---

## Rotas da API

Todas as rotas exigem autenticação via cookie de sessão (`portal.sid`), exceto `POST /login`.

| Método | Rota | Descrição | Perfis |
|--------|------|-----------|--------|
| POST | `/login` | Autentica usuário e cria sessão | público |
| GET | `/sessao` | Devolve dados do usuário logado | autenticado |
| POST | `/logout` | Encerra a sessão | autenticado |
| GET | `/usuarios` | Lista usuários | Admin, Líder |
| GET | `/usuarios/:id` | Busca usuário por ID | Admin |
| GET | `/projetos` | Lista projetos (filtrados por vínculo) | autenticado |
| POST | `/demandas` | Cadastra nova demanda | Admin, Líder |
| GET | `/demandas` | Lista demandas (com filtros) | autenticado |
| GET | `/demandas/:id` | Busca demanda por ID | autenticado |
| PUT | `/demandas/:id` | Edita demanda (Membro só envia `status`) | Admin, Líder, Membro |
| PATCH | `/demandas/:id/cancelar` | Cancela demanda (status Cancelada) | Admin, Líder |

Regras de negócio por perfil (conforme escopo 2.1):

* **Administrador:** pode criar, editar, alterar status/prioridade/responsável e cancelar qualquer demanda.
* **Líder de Projecto:** pode criar e editar demandas de projetos aos quais está vinculado; pode alterar status e cancelar.
* **Membro da Equipe:** só pode alterar o status de demandas atribuídas a ele, nas transições Aberta → Em andamento e Em andamento → Em revisão. Não pode cancelar nem editar outros campos.

---

## Scripts disponíveis (backend)

```bash
npm run dev    # inicia o servidor em modo desenvolvimento (tsx watch)
npm start      # compila com tsc-watch e roda o JS gerado
npm run build  # compila o TypeScript (tsc)
npm test       # roda tsc --noEmit (verifica se o código compila sem erros)
```

---

## Testes

Execute `npm test` dentro da pasta `backend` para verificar se o TypeScript compila sem erros:

```bash
cd backend
npm test
```

---

## Controle de versão e entrega

* Repositório: `PI-II-Time26` (GitHub)
* Branch de trabalho: `main`
* Tag de release final: `1.0.0-final`
* Tarefas e apontamento de esforço: GitHub Projects (obrigatório pelo escopo, item 4.6)

---

## Autor dos arquivos

Cada arquivo de código contém, no topo, o nome do autor exclusivo daquele artefato, conforme exigido pelo item 4.5 do escopo do projeto.
