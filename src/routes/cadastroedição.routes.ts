/*
  Luis Gustavo Fortunato Filho

  Rotas do Aluno 4 (tela de Cadastro/Edição de Demanda):
    - POST /demandas      -> cadastra uma nova demanda;
    - GET  /projetos      -> lista os projetos para o select da tela;
    - GET  /usuarios      -> lista os usuários para o select de responsável;
    - PUT  /demandas/:id  -> atualiza uma demanda existente (edição).

  O que o POST /demandas faz:
    - recebe os dados da demanda no corpo (body) da requisição, em JSON;
    - valida TUDO no servidor (as validações do JavaScript da tela não
      bastam, pois alguém pode chamar a API sem passar pela tela);
    - define automaticamente status, data de criação e data da última
      atualização, ignorando o que vier na requisição;
    - devolve 201 com a demanda criada, ou 400 com mensagens claras.

  Campos do corpo do POST /demandas:
    Obrigatórios: titulo, descricao, tipo, prioridade, projetoId.
    Opcionais:    responsavelId (pode ficar em branco) e prazo (AAAA-MM-DD).

  O que o PUT /demandas/:id faz:
    - atualiza titulo, descricao, tipo, prioridade, projetoId, responsavelId
      e prazo da demanda indicada na URL;
    - atualiza DATA_ATUALIZACAO automaticamente;
    - devolve 200 com a demanda atualizada, 404 se o id não existir,
      400 se os dados forem inválidos, 401/403 se faltar login/permissão.

  Critérios definidos pela equipe:
    - tipo aceito: Tarefa, Defeito, Melhoria ou Documentação;
    - prioridade aceita: Crítica, Alta, Média ou Baixa;
    - o projeto informado precisa existir;
    - se houver responsável, o usuário precisa existir;
    - se houver prazo, precisa estar no formato AAAA-MM-DD e ser uma data real
      (ex.: 2026-02-31 é rejeitada).

  Padrão seguido (Aula 10 - Backend integrado ao Oracle Database):
    - conexão obtida com getConn() e devolvida com conn.close() no finally;
    - valores sempre por binds (:param), nunca concatenados no SQL;
    - INSERT e UPDATE com autoCommit: true;
    - SELECT com aliases AS "campo" para o JSON sair em camelCase;
    - PUT responde 404 quando rowsAffected === 0.

  Fallback: se o Oracle não estiver disponível (por exemplo, sem arquivo .env),
  as rotas usam os dados em memória de src/data/dados.ts, para o sistema não
  ficar fora do ar durante a apresentação.

  ATENÇÃO: as rotas abaixo já têm o caminho completo ("/demandas",
  "/projetos" e "/usuarios"). Por isso, no index.ts este router deve ser
  registrado SEM prefixo:  app.use(cadastroDemandaRouter);
*/

import { Router, Request, Response } from "express";
import oracledb from "oracledb";
import { getConn, oracleDisponivel } from "../BD";
import { demandas, projetos, usuarios } from "../data/dados";
import type { Demanda } from "../data/tipo";
import {
  PRIORIDADES_VALIDAS,
  TIPOS_VALIDOS,
} from "../data/tipo";

// Um "Router" é um mini-aplicativo do Express que guarda um grupo de rotas.
const router = Router();

// Constantes dos critérios (para mudar a regra é só alterar aqui)

/* Todo cadastro novo começa com este status, não importa o que for enviado. */
const STATUS_INICIAL = "Aberta";

/* Perfis que podem cadastrar/editar demandas. */
const PERFIS_COM_PERMISSAO = ["Administrador", "Líder de Projeto"];

/* Formato aceito para o prazo: quatro dígitos, traço, dois, traço, dois. */
const FORMATO_PRAZO = /^\d{4}-\d{2}-\d{2}$/;

// Funções auxiliares

/*
  Confere se o valor é um texto com algum conteúdo.
  trim() tira os espaços das pontas, então "   " conta como vazio.
*/
function textoPreenchido(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim() !== "";
}

/*
  Diz se um campo opcional veio em branco (não enviado, null ou texto vazio).
  É usado para responsavelId e prazo, que podem ficar sem valor.
*/
function valorEmBranco(valor: unknown): boolean {
  return valor === undefined || valor === null || valor === "";
}

/*
  Confere se o texto é uma data real no formato "AAAA-MM-DD".
  Só o formato não basta: "2026-02-31" tem o formato certo, mas não existe.
  Por isso criamos o Date e conferimos se ele manteve o mesmo ano, mês e dia
  (o JavaScript "corrige" datas impossíveis, e a diferença denuncia o erro).
*/
function prazoValido(texto: unknown): boolean {
  if (typeof texto !== "string" || !FORMATO_PRAZO.test(texto)) {
    return false;
  }

  const [ano, mes, dia] = texto.split("-").map(Number);
  // O mês no JavaScript começa em 0 (janeiro = 0), por isso "mes - 1".
  const data = new Date(ano, mes - 1, dia);

  return (
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia
  );
}

/*
  Devolve a data de hoje no formato "AAAA-MM-DD" (horário local).
  Usada apenas no fallback em memória; no Oracle usamos SYSDATE.
*/
function obterDataHoje(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/*
  Lê o id do usuário logado no cabeçalho x-usuario-id.
  A tela guarda o usuário no sessionStorage e envia o id nas requisições.
*/
function obterUsuarioId(req: Request): number | null {
  const cabecalho = req.headers["x-usuario-id"];

  if (Array.isArray(cabecalho)) {
    const id = Number(cabecalho[0]);
    return Number.isInteger(id) && id > 0 ? id : null;
  }

  if (typeof cabecalho !== "string" || cabecalho.trim() === "") {
    return null;
  }

  const id = Number(cabecalho);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/*
  Busca o usuário logado para saber o perfil.
  No Oracle usa bind :id; se o banco não estiver disponível, usa a memória.
*/
async function buscarUsuarioPorId(
  usuarioId: number
): Promise<{ id: number; perfil: string } | null> {
  if (oracleDisponivel) {
    let conn: oracledb.Connection | undefined;
    try {
      conn = await getConn();
      const resultado = await conn.execute(
        `SELECT ID AS "id", PERFIL AS "perfil"
           FROM USUARIOS
          WHERE ID = :id`,
        { id: usuarioId }
      );

      const linha = (resultado.rows ?? [])[0] as
        | { id: number; perfil: string }
        | undefined;

      return linha ?? null;
    } catch (erro) {
      console.error(
        "Falha ao buscar o usuário no Oracle, usando memória:",
        String(erro)
      );
    } finally {
      if (conn) await conn.close();
    }
  }

  const usuario = usuarios.find((u) => u.id === usuarioId);
  return usuario ? { id: usuario.id, perfil: usuario.perfil } : null;
}

/*
  Confere se o projeto existe (Oracle quando disponível, senão memória).
*/
async function projetoExiste(projetoId: number): Promise<boolean> {
  if (oracleDisponivel) {
    let conn: oracledb.Connection | undefined;
    try {
      conn = await getConn();
      const resultado = await conn.execute(
        `SELECT ID FROM PROJETOS WHERE ID = :id`,
        { id: projetoId }
      );
      return (resultado.rows ?? []).length > 0;
    } catch (erro) {
      console.error(
        "Falha ao validar o projeto no Oracle, usando memória:",
        String(erro)
      );
    } finally {
      if (conn) await conn.close();
    }
  }

  return projetos.some((p) => p.id === projetoId);
}

/*
  Confere se o usuário responsável existe (Oracle quando disponível, senão memória).
*/
async function usuarioExiste(usuarioId: number): Promise<boolean> {
  if (oracleDisponivel) {
    let conn: oracledb.Connection | undefined;
    try {
      conn = await getConn();
      const resultado = await conn.execute(
        `SELECT ID FROM USUARIOS WHERE ID = :id`,
        { id: usuarioId }
      );
      return (resultado.rows ?? []).length > 0;
    } catch (erro) {
      console.error(
        "Falha ao validar o responsável no Oracle, usando memória:",
        String(erro)
      );
    } finally {
      if (conn) await conn.close();
    }
  }

  return usuarios.some((u) => u.id === usuarioId);
}

/*
  Verifica login e permissão de perfil.
  Devolve true quando pode seguir; quando não pode, já responde 401/403
  e devolve false para a rota encerrar.
*/
async function autorizar(
  req: Request,
  res: Response,
  acao: string
): Promise<boolean> {
  const usuarioId = obterUsuarioId(req);

  if (usuarioId === null) {
    res.status(401).json({ erro: `Você precisa estar logado para ${acao}.` });
    return false;
  }

  const usuarioLogado = await buscarUsuarioPorId(usuarioId);

  if (!usuarioLogado) {
    res.status(401).json({ erro: `Você precisa estar logado para ${acao}.` });
    return false;
  }

  if (!PERFIS_COM_PERMISSAO.includes(usuarioLogado.perfil)) {
    res.status(403).json({ erro: `Você não tem permissão para ${acao}.` });
    return false;
  }

  return true;
}

/*
  Valida os campos de uma demanda (usado no POST e no PUT).
  Junta todos os erros em uma lista para devolver tudo de uma vez.
*/
async function validarDemanda(corpo: Record<string, unknown>): Promise<{
  erros: string[];
  temResponsavel: boolean;
  temPrazo: boolean;
}> {
  const erros: string[] = [];

  // 1. Campos obrigatórios de texto
  if (!textoPreenchido(corpo.titulo)) {
    erros.push('O campo "titulo" é obrigatório.');
  }

  if (!textoPreenchido(corpo.descricao)) {
    erros.push('O campo "descricao" é obrigatório.');
  }

  // 2. Tipo e prioridade (obrigatórios e só os valores permitidos)
  if (valorEmBranco(corpo.tipo)) {
    erros.push('O campo "tipo" é obrigatório.');
  } else if (!(TIPOS_VALIDOS as readonly string[]).includes(String(corpo.tipo))) {
    erros.push(
      `O tipo "${String(corpo.tipo)}" é inválido. Valores aceitos: ${TIPOS_VALIDOS.join(", ")}.`
    );
  }

  if (valorEmBranco(corpo.prioridade)) {
    erros.push('O campo "prioridade" é obrigatório.');
  } else if (
    !(PRIORIDADES_VALIDAS as readonly string[]).includes(
      String(corpo.prioridade)
    )
  ) {
    erros.push(
      `A prioridade "${String(corpo.prioridade)}" é inválida. Valores aceitos: ${PRIORIDADES_VALIDAS.join(", ")}.`
    );
  }

  // 3. Projeto (obrigatório, número inteiro positivo e precisa existir)
  const projetoId = Number(corpo.projetoId);

  if (valorEmBranco(corpo.projetoId)) {
    erros.push('O campo "projetoId" é obrigatório.');
  } else if (!Number.isInteger(projetoId) || projetoId <= 0) {
    erros.push(`O projeto com id "${String(corpo.projetoId)}" é inválido.`);
  } else if (!(await projetoExiste(projetoId))) {
    erros.push(`O projeto com id "${String(corpo.projetoId)}" não existe.`);
  }

  // 4. Responsável (opcional; se vier, precisa ser um inteiro positivo e existir)
  const temResponsavel = !valorEmBranco(corpo.responsavelId);
  const responsavelId = Number(corpo.responsavelId);

  if (temResponsavel) {
    if (!Number.isInteger(responsavelId) || responsavelId <= 0) {
      erros.push(
        `O responsável com id "${String(corpo.responsavelId)}" é inválido.`
      );
    } else if (!(await usuarioExiste(responsavelId))) {
      erros.push(
        `O responsável com id "${String(corpo.responsavelId)}" não existe.`
      );
    }
  }

  // 5. Prazo (opcional; se vier, precisa ser uma data válida AAAA-MM-DD)
  const temPrazo = !valorEmBranco(corpo.prazo);

  if (temPrazo && !prazoValido(corpo.prazo)) {
    erros.push(
      'O campo "prazo" deve estar no formato AAAA-MM-DD e ser uma data real (ex.: 2026-11-30).'
    );
  }

  return { erros, temResponsavel, temPrazo };
}

/*
  Busca uma demanda no Oracle pelo id, já com aliases em camelCase.
  Recebe a conexão pronta para reaproveitar a mesma conexão do INSERT/UPDATE.
*/
async function buscarDemandaNoOracle(
  conn: oracledb.Connection,
  id: number
): Promise<Demanda | null> {
  const resultado = await conn.execute(
    `SELECT ID AS "id",
            TITULO AS "titulo",
            DESCRICAO AS "descricao",
            TIPO AS "tipo",
            PRIORIDADE AS "prioridade",
            STATUS AS "status",
            PROJETO_ID AS "projetoId",
            RESPONSAVEL_ID AS "responsavelId",
            TO_CHAR(DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataCriacao",
            TO_CHAR(DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataAtualizacao",
            TO_CHAR(PRAZO, 'YYYY-MM-DD') AS "prazo"
       FROM DEMANDAS
      WHERE ID = :id`,
    { id }
  );

  const linha = (resultado.rows ?? [])[0] as Demanda | undefined;
  return linha ?? null;
}

/*
  Gera o próximo id no fallback em memória (maior id + 1).
*/
function gerarProximoId(): number {
  let maior = 0;
  for (const demanda of demandas) {
    if (demanda.id > maior) {
      maior = demanda.id;
    }
  }
  return maior + 1;
}

// Rota: POST /demandas

router.post("/demandas", async (req: Request, res: Response) => {
  try {
    // 1. Login e permissão (Administrador ou Líder de Projeto)
    if (!(await autorizar(req, res, "cadastrar demandas"))) {
      return;
    }

    // 2. Validação dos campos
    const corpo = (req.body ?? {}) as Record<string, unknown>;
    const { erros, temResponsavel, temPrazo } = await validarDemanda(corpo);

    if (erros.length > 0) {
      return res.status(400).json({
        erro: "Dados inválidos.",
        detalhes: erros,
      });
    }

    // 3. Dados já validados da nova demanda
    const dados = {
      titulo: String(corpo.titulo).trim(),
      descricao: String(corpo.descricao).trim(),
      tipo: String(corpo.tipo),
      prioridade: String(corpo.prioridade),
      status: STATUS_INICIAL,
      projetoId: Number(corpo.projetoId),
      responsavelId: temResponsavel ? Number(corpo.responsavelId) : null,
      prazo: temPrazo ? String(corpo.prazo) : null,
    };

    // 4. Grava no Oracle (quando disponível)
    if (oracleDisponivel) {
      let conn: oracledb.Connection | undefined;

      try {
        conn = await getConn();

        /*
          Todos os valores vão por binds (:titulo, :projetoId, ...), nunca
          concatenados no SQL. Isso evita SQL Injection.
          RETURNING ID INTO :id devolve o id gerado pelo banco.
        */
        const resultado = await conn.execute(
          `INSERT INTO DEMANDAS (
             TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
             PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO
           ) VALUES (
             :titulo, :descricao, :tipo, :prioridade, :status,
             :projetoId, :responsavelId, SYSDATE, SYSDATE,
             TO_DATE(:prazo, 'YYYY-MM-DD')
           )
           RETURNING ID INTO :id`,
          {
            titulo: dados.titulo,
            descricao: dados.descricao,
            tipo: dados.tipo,
            prioridade: dados.prioridade,
            status: dados.status,
            projetoId: dados.projetoId,
            responsavelId: dados.responsavelId,
            prazo: dados.prazo,
            id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          } as oracledb.BindParameters,
          { autoCommit: true }
        );

        const novoId = Number(
          (resultado.outBinds as { id: number[] }).id[0]
        );

        const demandaCriada = await buscarDemandaNoOracle(conn, novoId);

        // 201 = "Created" (registro criado). Devolvemos a demanda completa.
        return res.status(201).json(demandaCriada);
      } catch (erro) {
        console.error("Erro ao cadastrar demanda no Oracle:", erro);
        return res
          .status(500)
          .json({ mensagem: "Erro ao cadastrar a demanda." });
      } finally {
        if (conn) await conn.close();
      }
    }

    // 5. Fallback: grava na memória (só quando o Oracle não está disponível)
    const hoje = obterDataHoje();

    const novaDemanda: Demanda = {
      id: gerarProximoId(),
      titulo: dados.titulo,
      descricao: dados.descricao,
      tipo: dados.tipo as Demanda["tipo"],
      prioridade: dados.prioridade as Demanda["prioridade"],
      status: STATUS_INICIAL,
      projetoId: dados.projetoId,
      responsavelId: dados.responsavelId,
      dataCriacao: hoje,
      dataAtualizacao: hoje,
      prazo: dados.prazo,
    };

    demandas.push(novaDemanda);

    return res.status(201).json(novaDemanda);
  } catch (erro) {
    console.error("Erro na rota POST /demandas:", erro);
    return res.status(500).json({ mensagem: "Erro ao cadastrar a demanda." });
  }
});

// Rota: GET /projetos

router.get("/projetos", async (_req: Request, res: Response) => {
  // 1. Lê do Oracle quando disponível
  if (oracleDisponivel) {
    let conn: oracledb.Connection | undefined;

    try {
      conn = await getConn();

      const resultado = await conn.execute(
        `SELECT ID AS "id", NOME AS "nome"
           FROM PROJETOS
          ORDER BY ID`
      );

      return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
      console.error("Erro ao listar projetos no Oracle:", erro);
      return res
        .status(500)
        .json({ mensagem: "Erro ao listar os projetos." });
    } finally {
      if (conn) await conn.close();
    }
  }

  // 2. Fallback: dados em memória
  return res.status(200).json(projetos);
});

// Rota: GET /usuarios
// Usada para preencher o select de responsável na tela.
// Mantém o mesmo formato da rota já existente: id, nome, email e perfil.

router.get("/usuarios", async (_req: Request, res: Response) => {
  // 1. Lê do Oracle quando disponível
  if (oracleDisponivel) {
    let conn: oracledb.Connection | undefined;

    try {
      conn = await getConn();

      const resultado = await conn.execute(
        `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
           FROM USUARIOS
          ORDER BY ID`
      );

      return res.status(200).json(resultado.rows ?? []);
    } catch (erro) {
      console.error("Erro ao listar usuários no Oracle:", erro);
      return res
        .status(500)
        .json({ mensagem: "Erro ao listar os usuários." });
    } finally {
      if (conn) await conn.close();
    }
  }

  // 2. Fallback: dados em memória (sem a senha)
  return res.status(200).json(
    usuarios.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      perfil: u.perfil,
    }))
  );
});

// Rota: PUT /demandas/:id

router.put("/demandas/:id", async (req: Request, res: Response) => {
  try {
    // 1. Id válido?
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: "Id da demanda inválido." });
    }

    // 2. Login e permissão
    if (!(await autorizar(req, res, "editar demandas"))) {
      return;
    }

    // 3. Validação dos campos
    const corpo = (req.body ?? {}) as Record<string, unknown>;
    const { erros, temResponsavel, temPrazo } = await validarDemanda(corpo);

    if (erros.length > 0) {
      return res.status(400).json({
        erro: "Dados inválidos.",
        detalhes: erros,
      });
    }

    // 4. Dados já validados
    const dados = {
      titulo: String(corpo.titulo).trim(),
      descricao: String(corpo.descricao).trim(),
      tipo: String(corpo.tipo),
      prioridade: String(corpo.prioridade),
      projetoId: Number(corpo.projetoId),
      responsavelId: temResponsavel ? Number(corpo.responsavelId) : null,
      prazo: temPrazo ? String(corpo.prazo) : null,
    };

    // 5. Atualiza no Oracle (quando disponível)
    if (oracleDisponivel) {
      let conn: oracledb.Connection | undefined;

      try {
        conn = await getConn();

        // O status e a data de criação NÃO mudam nesta rota: isso é
        // responsabilidade do ciclo de vida do status (etapa futura).
        const resultado = await conn.execute(
          `UPDATE DEMANDAS
              SET TITULO = :titulo,
                  DESCRICAO = :descricao,
                  TIPO = :tipo,
                  PRIORIDADE = :prioridade,
                  PROJETO_ID = :projetoId,
                  RESPONSAVEL_ID = :responsavelId,
                  PRAZO = TO_DATE(:prazo, 'YYYY-MM-DD'),
                  DATA_ATUALIZACAO = SYSDATE
            WHERE ID = :id`,
          {
            id,
            titulo: dados.titulo,
            descricao: dados.descricao,
            tipo: dados.tipo,
            prioridade: dados.prioridade,
            projetoId: dados.projetoId,
            responsavelId: dados.responsavelId,
            prazo: dados.prazo,
          },
          { autoCommit: true }
        );

        // Nenhuma linha atualizada significa que o id não existe.
        if (resultado.rowsAffected === 0) {
          return res.status(404).json({ mensagem: "Demanda não encontrada." });
        }

        // Consulta a demanda atualizada para devolvê-la ao frontend.
        const demandaAtualizada = await buscarDemandaNoOracle(conn, id);

        return res.status(200).json(demandaAtualizada);
      } catch (erro) {
        console.error("Erro ao editar demanda no Oracle:", erro);
        return res
          .status(500)
          .json({ mensagem: "Erro ao editar a demanda." });
      } finally {
        if (conn) await conn.close();
      }
    }

    // 6. Fallback: atualiza a memória
    const demanda = demandas.find((d) => d.id === id);

    if (!demanda) {
      return res.status(404).json({ mensagem: "Demanda não encontrada." });
    }

    demanda.titulo = dados.titulo;
    demanda.descricao = dados.descricao;
    demanda.tipo = dados.tipo as Demanda["tipo"];
    demanda.prioridade = dados.prioridade as Demanda["prioridade"];
    demanda.projetoId = dados.projetoId;
    demanda.responsavelId = dados.responsavelId;
    demanda.prazo = dados.prazo;
    demanda.dataAtualizacao = new Date().toISOString();

    return res.status(200).json(demanda);
  } catch (erro) {
    console.error("Erro na rota PUT /demandas/:id:", erro);
    return res.status(500).json({ mensagem: "Erro ao editar a demanda." });
  }
});

export default router;
