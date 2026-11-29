# PI-II-Time26

Sistema de Acompanhamento de Demandas de Desenvolvimento - Projeto Integrador II
Curso de Engenharia de Software - PUC Campinas - 2026

## Equipe

* Daniel de Castro
* Gabriela Tomie Mauri Tajima
* Luis Gustavo Fortunato Filho
* Matheus Augusto Papa Batista
* Rafael Salazar Ahumada Comitre

Professora orientadora: Renata Antonia Tadeu Arantes

## Tecnologias

* **Frontend:** HTML5, CSS3, JavaScript (Bootstrap opcional)
* **Backend:** Node.js (LTS), TypeScript, Express
* **Banco de Dados:** Oracle Database
* **Autenticação:** express-session com cookies HttpOnly + bcryptjs
* **API Externa:** BrasilAPI (verificação de feriados nacionais)

## Pré-requisitos

* Node.js versão LTS (última versão vigente)
* Oracle Database (XE ou equivalente)
* Git
* Navegador web moderno

## Instalação e Execução

### 1. Clonar o repositório

```bash
git clone https://github.com/MatheusAPapa/PI-II-Time26.git
cd PI-II-Time26
```

### 2. Configurar variáveis de ambiente

Copie o arquivo `.env.example` para `.env` e preencha com suas credenciais do Oracle:

```bash
cp .env.example .env
```

Edite o arquivo `.env` com suas informações:

```
ORACLE_HOST=seu_host
ORACLE_PORT=1521
ORACLE_SERVICE=XE
ORACLE_USER=seu_usuario
ORACLE_PASSWORD=sua_senha
PORT=3000
SESSION_SECRET=sua_chave_secreta
```

### 3. Criar o banco de dados

Conecte ao Oracle e execute o script de seed:

```sql
@seed_oracle.sql
```

Este script cria todas as tabelas (`PROJETOS`, `USUARIOS`, `PROJETO_USUARIO`, `DEMANDAS`, `COMENTARIOS`, `HISTORICO_ALTERACOES`) e insere dados iniciais para teste.

### 4. Instalar dependências

```bash
npm install
```

### 5. Executar o sistema

**Modo desenvolvimento (com recarga automática):**

```bash
npm run dev
```

**Modo produção:**

```bash
npm run build
npm start
```

O servidor estará disponível em: `http://localhost:3000`

## Credenciais de Teste

| Perfil | Email | Senha |
|--------|-------|-------|
| Administrador | ana.souza@pi2.com | Admin123! |
| Líder de Projeto | bruno.lima@pi2.com | Lider123# |
| Membro da Equipe | diego.rocha@pi2.com | Membro123_ |

## Estrutura do Projeto

```
PI-II-Time26/
├── html/              # Telas do frontend
│   ├── telaLogin.html
│   ├── dashboard.html
│   ├── listagem.html
│   ├── cad-demanda.html
│   ├── detalhesDaDemanda.html
│   └── ed-demanda.html
├── css/               # Estilos
│   ├── styleBase.css
│   ├── styleDashboard.css
│   ├── styleTelaLogin.css
│   ├── listagem.css
│   ├── styleCad-Demanda.css
│   ├── styleDetalhesDaDemanda.css
│   └── styleEd-Demanda.css
├── js/                # JavaScript do frontend
│   ├── auth.js
│   ├── scriptTelaLogin.js
│   ├── scriptDashboard.js
│   ├── listagem.js
│   ├── VRF_ cad_demanda.js
│   └── VRF_ ed_demanda.js
├── src/               # Backend TypeScript
│   ├── index.ts
│   ├── BD.ts
│   ├── data/
│   │   ├── conexao.ts
│   │   └── tipo.ts
│   ├── middleware/
│   │   └── auth.ts
│   └── routes/
│       ├── login.routes.ts
│       ├── dashboard.routes.ts
│       ├── demandas.routes.ts
│       ├── cadastroedição.routes.ts
│       └── detalhesdemanda.routes.ts
├── lib/               # Código compilado (gerado)
├── seed_oracle.sql    # Script de criação e seed do banco Oracle
├── .env.example       # Exemplo de variáveis de ambiente
├── .gitignore         # Arquivos ignorados pelo Git
├── package.json       # Dependências e scripts
├── tsconfig.json      # Configuração TypeScript
└── README.md          # Este arquivo
```

## Funcionalidades

* Autenticação de usuários com 3 perfis (Administrador, Líder de Projeto, Membro da Equipe)
* Cadastro, listagem, edição e cancelamento de demandas
* Filtros por status, responsável, tipo e prioridade
* Busca textual por título e descrição
* Ordenação por prioridade, data de criação, prazo e status
* Dashboard com indicadores resumidos
* Comentários em demandas
* Histórico de alterações
* Verificação de feriados nacionais via API externa
* Ciclo de vida do status conforme regras de negócio

## Regras de Negócio

* Demanda criada sempre inicia com status "Aberta"
* Ciclo de vida: Aberta → Em andamento → Em revisão → Concluída
* Em revisão pode voltar para Em andamento
* Não é possível concluir diretamente de Em andamento
* Não é possível retornar de Em andamento para Aberta
* Cancelamento permitido a qualquer status, exceto Concluída
* Sem exclusão física de registros (apenas cancelamento)
* Membro da Equipe só pode alterar status (Aberta→Em andamento, Em andamento→Em revisão)
* Prazo de finalização não pode ser feriado nacional

## Licença

ISC