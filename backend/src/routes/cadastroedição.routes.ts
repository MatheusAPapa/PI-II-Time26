/*
  Luis Gustavo Fortunato Filho

  Rotas do Aluno 4 (tela de Cadastro/Edição de Demanda):
    - POST /demandas  -> cadastro de uma nova demanda;
    - GET  /projetos  -> lista dos projetos pré-cadastrados.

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

  Critérios definidos pela equipe:
    - tipo aceito: Tarefa, Defeito, Melhoria ou Documentação;
    - prioridade aceita: Crítica, Alta, Média ou Baixa;
    - o projeto informado precisa existir;
    - se houver responsável, o usuário precisa existir;
    - se houver prazo, precisa estar no formato AAAA-MM-DD e ser uma data real
      (ex.: 2026-02-31 é rejeitada).

  O que o GET /projetos faz:
    - devolve a lista de todos os projetos do banco Oracle, para a tela de
      cadastro preencher o campo "projeto".

  Os dados são salvos no banco Oracle quando disponível, senão usam dados em memória.
  A demanda criada é inserida na tabela DEMANDAS ou no array em memória.

  ATENÇÃO: as rotas abaixo já têm o caminho completo ("/demandas" e
  "/projetos"). Por isso, no index.ts este router deve ser registrado SEM
  prefixo:  app.use(cadastroDemandaRouter);
*/

import { Router, Request, Response } from "express";
import { autenticar, autorizar } from "../middleware/auth";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { demandas, projetos, usuarios, projetosDoUsuarioComBanco } from "../data/dados";
import { historicoMemoria } from "../data/historico";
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
  Devolve a data de hoje no formato "AAAA-MM-DD" (horário local),
  o mesmo formato usado no prazo. padStart completa com zero à esquerda
  (mês 3 vira "03").
*/
function obterDataHoje(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/*
  Verifica se uma data é feriado nacional consultando uma API externa.
  O ano usado é o da própria data do prazo, não o ano atual.
  Se a API estiver indisponível, o prazo é BLOQUEADO (conforme escopo 2.2.5),
  pois é obrigatório verificar se a data é feriado.
*/
async function prazoEhFeriado(dataTexto: string): Promise<boolean> {
  const anoPrazo = new Date(dataTexto).getFullYear();
  try {
    const resposta = await fetch(`https://brasilapi.com.br/api/feriados/v1/${anoPrazo}`);
    if (!resposta.ok) {
      throw new Error(`API de feriados indisponível (status ${resposta.status}).`);
    }
    const feriados = await resposta.json();
    return feriados.some((f: any) => f.date === dataTexto);
  } catch (erro) {
    // Bloqueia o prazo quando a API de feriados não pode ser consultada.
    throw new Error(
      `Não foi possível verificar se ${dataTexto} é feriado nacional. Verifique a conexão com a API de feriados.`
    );
  }
}

/*
  Valida se a transição de status respeita o ciclo de vida do escopo:
  Aberta → Em andamento
  Em andamento → Em revisão
  Em revisão → Concluída
  Em revisão → Em andamento
  Qualquer status → Cancelada (se não estiver concluída)
  Bloqueado: Andamento → Concluída direto, Andamento → Aberta, Concluída → qualquer outra
*/
function transicaoStatusValida(statusAtualPUT: string, novoStatus: string): boolean {
  const transicoesPermitidas: Record<string, string[]> = {
    Aberta: ["Em andamento", "Cancelada"],
    "Em andamento": ["Em revisão", "Cancelada"],
    "Em revisão": ["Concluída", "Em andamento", "Cancelada"],
    Concluída: [],
    Cancelada: [],
  };

  const permitidas = transicoesPermitidas[statusAtualPUT];
  if (!permitidas) return false;
  return permitidas.includes(novoStatus);
}

/*
  Verifica se o perfil do usuário tem permissão para realizar a transição de status.
  Membro da Equipe só pode: Aberta → Em andamento e Em andamento → Em revisão.
*/
function perfilPodeMudarStatus(perfil: string, statusAtualPUT: string, novoStatus: string): boolean {
  if (perfil === "Administrador" || perfil === "Líder de Projeto") {
    return transicaoStatusValida(statusAtualPUT, novoStatus);
  }
  if (perfil === "Membro da Equipe") {
    const permitidasParaMembro: Record<string, string[]> = {
      Aberta: ["Em andamento"],
      "Em andamento": ["Em revisão"],
    };
    const permitidas = permitidasParaMembro[statusAtualPUT];
    if (!permitidas) return false;
    return permitidas.includes(novoStatus);
  }
  return false;
}

// Rota: POST /demandas

router.post("/demandas", autenticar, autorizar("Administrador", "Líder de Projeto"), async (req: Request, res: Response) => {
  try {
    // Usuário já autenticado pelo middleware (disponível em req.usuario)
    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
      return res.status(401).json({ erro: "Você precisa estar logado para cadastrar demandas." });
    }

    // Só Administrador e Líder de Projeto podem criar demandas
    const perfil = usuarioLogado.perfil;
    console.log("DEBUG: usuarioLogado =", JSON.stringify(usuarioLogado), "perfil =", perfil);
    if (perfil !== "Administrador" && perfil !== "Líder de Projeto") {
      return res.status(403).json({ erro: "Você não tem permissão para cadastrar demandas.", debug: { perfil, usuarioId: usuarioLogado.id } });
    }

    // Se a requisição vier sem corpo, usamos um objeto vazio para não quebrar.
    const corpo = req.body ?? {};

    // Líder de Projeto só pode criar demanda em projeto ao qual está vinculado
    if (perfil === "Líder de Projeto") {
      const projetosPermitidos = await projetosDoUsuarioComBanco(usuarioLogado.id, perfil);
      const projetoIdEnviado = corpo.projetoId !== undefined && corpo.projetoId !== null ? Number(corpo.projetoId) : null;
      if (projetoIdEnviado === null || !projetosPermitidos.includes(projetoIdEnviado)) {
        return res.status(403).json({ erro: "Líder de Projeto só pode criar demanda em projeto ao qual está vinculado." });
      }
    }

    // Em vez de parar no primeiro erro, juntamos todos e devolvemos de uma vez.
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
    } else if (!(TIPOS_VALIDOS as readonly string[]).includes(corpo.tipo)) {
      erros.push(
        `O tipo "${corpo.tipo}" é inválido. Valores aceitos: ${TIPOS_VALIDOS.join(", ")}.`
      );
    }

    if (valorEmBranco(corpo.prioridade)) {
      erros.push('O campo "prioridade" é obrigatório.');
    } else if (
      !(PRIORIDADES_VALIDAS as readonly string[]).includes(corpo.prioridade)
    ) {
      erros.push(
        `A prioridade "${corpo.prioridade}" é inválida. Valores aceitos: ${PRIORIDADES_VALIDAS.join(", ")}.`
      );
    }

    // 3. Projeto (obrigatório e precisa existir)
    if (valorEmBranco(corpo.projetoId)) {
      erros.push('O campo "projetoId" é obrigatório.');
    } else {
      if (oracleDisponível) {
        try {
          const projetosBanco = await consultar<any>(`SELECT ID FROM PROJETOS WHERE ID = :projetoId`, { projetoId: Number(corpo.projetoId) });
          if (projetosBanco.length === 0) {
            erros.push(`O projeto com id "${corpo.projetoId}" não existe.`);
          }
        } catch {
          // Se Oracle falhar, valida em memória
          const projetoExiste = projetos.some((p) => p.id === Number(corpo.projetoId));
          if (!projetoExiste) {
            erros.push(`O projeto com id "${corpo.projetoId}" não existe.`);
          }
        }
      } else {
        const projetoExiste = projetos.some((p) => p.id === Number(corpo.projetoId));
        if (!projetoExiste) {
          erros.push(`O projeto com id "${corpo.projetoId}" não existe.`);
        }
      }
    }

    // 4. Responsável (opcional; se vier, o usuário precisa existir)
    const temResponsavel = !valorEmBranco(corpo.responsavelId);

    if (temResponsavel) {
      if (oracleDisponível) {
        try {
          const usuariosBanco = await consultar<any>(`SELECT ID FROM USUARIOS WHERE ID = :responsavelId`, { responsavelId: Number(corpo.responsavelId) });
          if (usuariosBanco.length === 0) {
            erros.push(`O responsável com id "${corpo.responsavelId}" não existe.`);
          }
        } catch {
          const usuarioExiste = usuarios.some((u) => u.id === Number(corpo.responsavelId));
          if (!usuarioExiste) {
            erros.push(`O responsável com id "${corpo.responsavelId}" não existe.`);
          }
        }
      } else {
        const usuarioExiste = usuarios.some((u) => u.id === Number(corpo.responsavelId));
        if (!usuarioExiste) {
          erros.push(`O responsável com id "${corpo.responsavelId}" não existe.`);
        }
      }
    }

    // 5. Prazo (opcional; se vier, precisa ser uma data válida AAAA-MM-DD)
    const temPrazo = !valorEmBranco(corpo.prazo);

    if (temPrazo && !prazoValido(corpo.prazo)) {
      erros.push(
        'O campo "prazo" deve estar no formato AAAA-MM-DD e ser uma data real (ex.: 2026-11-30).'
      );
    }

    // 6. Prazo não pode ser feriado nacional (item 2.2.5 do escopo)
    if (temPrazo && prazoValido(corpo.prazo)) {
      try {
        const ehFeriado = await prazoEhFeriado(corpo.prazo);
        if (ehFeriado) {
          erros.push(`A data ${corpo.prazo} é feriado nacional. Não é possível definir como prazo.`);
        }
      } catch (erro) {
        erros.push(erro instanceof Error ? erro.message : "Erro ao verificar feriado nacional.");
      }
    }

    // Data de início (opcional; mesma validação de data real do prazo)
    if (!valorEmBranco(corpo.dataInicio) && !prazoValido(corpo.dataInicio)) {
      erros.push('O campo "dataInicio" deve estar no formato AAAA-MM-DD e ser uma data real.');
    }

    // 7. Se houve qualquer erro, responde 400 e não cadastra nada
    if (erros.length > 0) {
      res.status(400).json({
        erro: "Dados inválidos.",
        detalhes: erros,
      });
      return;
    }

    // 7. Cadastra a demanda (no Oracle ou em memória)
    const hoje = obterDataHoje();

    if (oracleDisponível) {
      try {
        await consultar<any>(`
          INSERT INTO DEMANDAS (
            TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
            PROJETO_ID, RESPONSAVEL_ID, DATA_INICIO, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO
          ) VALUES (
            :titulo, :descricao, :tipo, :prioridade, :status,
            :projetoId, :responsavelId,
            CASE WHEN :dataInicio IS NOT NULL THEN TO_DATE(:dataInicio, 'YYYY-MM-DD') END,
            TO_DATE(:hoje, 'YYYY-MM-DD'), TO_DATE(:hoje, 'YYYY-MM-DD'),
            CASE WHEN :prazo IS NOT NULL THEN TO_DATE(:prazo, 'YYYY-MM-DD') END
          )
        `, {
          titulo: corpo.titulo.trim(),
          descricao: corpo.descricao.trim(),
          tipo: corpo.tipo,
          prioridade: corpo.prioridade,
          status: STATUS_INICIAL,
          projetoId: Number(corpo.projetoId),
          responsavelId: temResponsavel ? Number(corpo.responsavelId) : null,
          dataInicio: valorEmBranco(corpo.dataInicio) ? null : corpo.dataInicio,
          hoje,
          prazo: temPrazo ? corpo.prazo : null,
        });

        // Busca a demanda recém-criada para retornar com o ID gerado
        const demandaCriada = await consultar<any>(`
          SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
                 PROJETO_ID, RESPONSAVEL_ID,
                 TO_CHAR(DATA_INICIO, 'YYYY-MM-DD') AS DATA_INICIO,
                 TO_CHAR(DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_CRIACAO,
                 TO_CHAR(DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_ATUALIZACAO,
                 TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
            FROM DEMANDAS
           WHERE ID = (SELECT MAX(ID) FROM DEMANDAS)
        `);

        const d = demandaCriada[0];

        // 201 = "Created" (registro criado). Devolvemos a demanda completa.
        return res.status(201).json({
          id: d.ID,
          titulo: d.TITULO,
          descricao: d.DESCRICAO,
          tipo: d.TIPO,
          prioridade: d.PRIORIDADE,
          status: d.STATUS,
          projetoId: d.PROJETO_ID,
          responsavelId: d.RESPONSAVEL_ID,
          dataInicio: d.DATA_INICIO,
          dataCriacao: d.DATA_CRIACAO,
          dataAtualizacao: d.DATA_ATUALIZACAO,
          prazo: d.PRAZO,
        });
      } catch (erroOracle) {
        console.error("Oracle falhou na inserção, usando memória:", erroOracle);
        // Continua para o fallback abaixo
      }
    }

    // Fallback: adiciona ao array em memória
    const { demandas: demandasMemoria } = await import("../data/dados");

    // Gera próximo ID baseado no array em memória
    let maior = 0;
    for (const d of demandasMemoria) {
      if (d.id > maior) maior = d.id;
    }
    const novoId = maior + 1;

    const novaDemanda: Demanda = {
      id: novoId,
      titulo: corpo.titulo.trim(),
      descricao: corpo.descricao.trim(),
      tipo: corpo.tipo,
      prioridade: corpo.prioridade,
      status: STATUS_INICIAL,
      projetoId: Number(corpo.projetoId),
      responsavelId: temResponsavel ? Number(corpo.responsavelId) : null,
      dataInicio: valorEmBranco(corpo.dataInicio) ? null : corpo.dataInicio,
      dataCriacao: hoje,
      dataAtualizacao: hoje,
      prazo: temPrazo ? corpo.prazo : null,
    };

    demandasMemoria.push(novaDemanda);

    return res.status(201).json(novaDemanda);

  } catch (erro) {
    console.error("Erro na rota POST /demandas:", erro);
    return res.status(500).json({ mensagem: "Erro ao cadastrar a demanda." });
  }
});

// Rota: GET /projetos

router.get("/projetos", autenticar, async (_req: Request, res: Response) => {
  try {
    const usuarioLogado = (_req as any).usuario;
    if (!usuarioLogado) {
      return res.status(401).json({ erro: "Você precisa estar logado para listar projetos." });
    }

    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;

    if (oracleDisponível) {
      try {
        let sql = `SELECT ID, NOME FROM PROJETOS`;
        if (perfil !== "Administrador") {
          const projetosPermitidos = await projetosDoUsuarioComBanco(idUsuario, perfil);
          if (projetosPermitidos.length === 0) {
            return res.json([]);
          }
          const listaIds = projetosPermitidos.join(",");
          sql = `SELECT ID, NOME FROM PROJETOS WHERE ID IN (${listaIds})`;
        }
        const projetosBanco = await consultar<any>(sql);
        return res.json(projetosBanco.map((p: any) => ({ id: p.ID, nome: p.NOME })));
        return;
      } catch {
        // Fallback para memória abaixo
      }
    }
    // Fallback: usa dados em memória (via projetosDoUsuarioComBanco, que cai na memória se Oracle estiver indisponível)
    if (perfil === "Administrador") {
      return res.json(projetos);
    } else {
      const idsPermitidos = await projetosDoUsuarioComBanco(idUsuario, perfil);
      return res.json(projetos.filter((p) => idsPermitidos.includes(p.id)));
    }
  } catch (erro) {
    console.error("Erro na rota GET /projetos:", erro);
    return res.json(projetos);
  }
});

// Rota: PUT /demandas/:id - editar demanda existente
router.put("/demandas/:id", autenticar, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    // Usuário já autenticado pelo middleware (disponível em req.usuario)
    const usuarioLogado = (req as any).usuario;
    console.log("DEBUG PUT: id=", id, "usuarioLogado=", usuarioLogado);
    if (!usuarioLogado) {
      return res.status(401).json({ erro: "Você precisa estar logado para editar demandas." });
    }

    const perfil = usuarioLogado.perfil;

    // Busca a demanda atual (Oracle primeiro, fallback em memória)
    let demandaAtual: any = null;
    try {
      if (oracleDisponível) {
        const linhas = await consultar<any>(`SELECT * FROM DEMANDAS WHERE ID = :id`, { id });
        demandaAtual = linhas[0];
      }
      if (!demandaAtual) {
        demandaAtual = demandas.find((d) => d.id === id) || null;
      }
    } catch {
      demandaAtual = demandas.find((d) => d.id === id) || null;
    }

    if (!demandaAtual) {
      return res.status(404).json({ erro: "Demanda não encontrada." });
    }

    const corpo = req.body ?? {};
    const erros: string[] = [];

    // Campos que podem ser atualizados
    const camposPermitidos = ["titulo", "descricao", "tipo", "prioridade", "responsavelId", "prazo", "status", "dataInicio"];
    const camposEnviados = Object.keys(corpo).filter((k) => camposPermitidos.includes(k));

    // CONTROLE DE ACESSO POR PERFIL (item 2.1 do escopo)
    const idUsuario = usuarioLogado.id;
    const respAtual = demandaAtual.RESPONSAVEL_ID ?? demandaAtual.responsavelId;
    const projetoIdDemanda = demandaAtual.PROJETO_ID ?? demandaAtual.projetoId;
    const statusAtualPUT = demandaAtual.STATUS ?? demandaAtual.status;

    // Se a demanda estiver Concluída ou Cancelada, só pode alterar o status
    if (statusAtualPUT === "Concluída" || statusAtualPUT === "Cancelada") {
      const camposNaoStatus = camposEnviados.filter((k) => k !== "status");
      if (camposNaoStatus.length > 0) {
        return res.status(403).json({ erro: "Demanda " + statusAtualPUT + " não pode ser editada. Apenas o status pode ser alterado." });
      }
    }

    if (perfil === "Membro da Equipe") {
      // Membro só edita demandas das quais é responsável
      if (respAtual !== idUsuario) {
        return res.status(403).json({ erro: "Membro da Equipe só pode editar demandas das quais é responsável." });
      }
      // Membro só pode alterar o status (transições restritas), nada mais
      const camposEnviadosMembro = camposEnviados.filter((k) => k === "status");
      if (camposEnviados.length !== camposEnviadosMembro.length) {
        return res.status(403).json({ erro: "Membro da Equipe só pode alterar o status da demanda." });
      }
    } else if (perfil === "Líder de Projeto") {
      // Líder só edita demandas de projetos aos quais está vinculado
      const projetosPermitidos = await projetosDoUsuarioComBanco(idUsuario, perfil);
      if (!projetosPermitidos.includes(projetoIdDemanda)) {
        return res.status(403).json({ erro: "Líder de Projeto só pode editar demandas de projetos aos quais está vinculado." });
      }
    } else if (perfil !== "Administrador") {
      return res.status(403).json({ erro: "Perfil sem permissão para editar demandas." });
    }

    if (camposEnviados.length === 0) {
      erros.push('Nenhum campo válido para atualização foi enviado.');
    }

    // Validar tipo se enviado
    if (corpo.tipo && !(TIPOS_VALIDOS as readonly string[]).includes(corpo.tipo)) {
      erros.push(`O tipo "${corpo.tipo}" é inválido.`);
    }

    // Validar prioridade se enviado
    if (corpo.prioridade && !(PRIORIDADES_VALIDAS as readonly string[]).includes(corpo.prioridade)) {
      erros.push(`A prioridade "${corpo.prioridade}" é inválida.`);
    }

    // Validar projeto se enviado
    if (corpo.projetoId !== undefined) {
      const projetoExiste = projetos.some((p) => p.id === Number(corpo.projetoId));
      if (!projetoExiste) {
        erros.push(`O projeto com id "${corpo.projetoId}" não existe.`);
      }
    }

    // Validar responsável se enviado
    if (corpo.responsavelId !== undefined && corpo.responsavelId !== null) {
      const usuarioExiste = usuarios.some((u) => u.id === Number(corpo.responsavelId));
      if (!usuarioExiste) {
        erros.push(`O responsável com id "${corpo.responsavelId}" não existe.`);
      }
      // Membro da Equipe não pode atribuir/alterar responsável
      if (perfil === "Membro da Equipe") {
        erros.push('Membro da Equipe não pode alterar responsável.');
      }
    }

    // Validar prioridade - Membro da Equipe não pode alterar
    if (corpo.prioridade !== undefined && perfil === "Membro da Equipe") {
      erros.push('Membro da Equipe não pode alterar prioridade.');
    }

    // Validar transição de status
    // statusAtualPUT já foi definido acima
    if (corpo.status !== undefined && corpo.status !== statusAtualPUT) {
      if (!transicaoStatusValida(statusAtualPUT, corpo.status)) {
        erros.push(`Transição de status inválida: de "${statusAtualPUT}" para "${corpo.status}".`);
      }
      if (!perfilPodeMudarStatus(perfil, statusAtualPUT, corpo.status)) {
        erros.push(`Seu perfil "${perfil}" não pode fazer essa transição de status.`);
      }
    }

    // Validar prazo (feriado) se enviado
    if (corpo.prazo !== undefined && corpo.prazo !== null) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(corpo.prazo)) {
        erros.push('O campo "prazo" deve estar no formato AAAA-MM-DD.');
      } else {
        try {
          const ehFeriado = await prazoEhFeriado(corpo.prazo);
          if (ehFeriado) {
            erros.push(`A data ${corpo.prazo} é feriado nacional. Não é possível definir como prazo.`);
          }
        } catch (erro) {
          erros.push(erro instanceof Error ? erro.message : "Erro ao verificar feriado nacional.");
        }
      }
    }

    // Data de início (opcional; mesma validação de data real do prazo)
    if (!valorEmBranco(corpo.dataInicio) && !prazoValido(corpo.dataInicio)) {
      erros.push('O campo "dataInicio" deve estar no formato AAAA-MM-DD e ser uma data real.');
    }

    if (erros.length > 0) {
      return res.status(400).json({ erro: "Dados inválidos.", detalhes: erros });
    }

    const hoje = obterDataHoje();
    // Permite limpar DATA_INICIO quando o campo é enviado vazio.
    const limparDataInicio = Object.prototype.hasOwnProperty.call(corpo, "dataInicio") &&
      valorEmBranco(corpo.dataInicio);

    // Campos alterados, registrados no histórico tanto no Oracle quanto em memória.
    const camposParaHistorico: Array<{ campo: string; valorAnterior: any; valorNovo: any }> = [];
    if (corpo.status !== undefined && corpo.status !== statusAtualPUT) {
      camposParaHistorico.push({ campo: "status", valorAnterior: statusAtualPUT, valorNovo: corpo.status });
    }
    if (corpo.responsavelId !== undefined) {
      const respAnt = demandaAtual.RESPONSAVEL_ID ?? demandaAtual.responsavelId;
      camposParaHistorico.push({ campo: "responsavel", valorAnterior: respAnt, valorNovo: corpo.responsavelId });
    }
    if (corpo.prioridade !== undefined && corpo.prioridade !== (demandaAtual.PRIORIDADE ?? demandaAtual.prioridade)) {
      camposParaHistorico.push({ campo: "prioridade", valorAnterior: demandaAtual.PRIORIDADE ?? demandaAtual.prioridade, valorNovo: corpo.prioridade });
    }
    if (corpo.prazo !== undefined) {
      const prazoAnt = demandaAtual.PRAZO ?? demandaAtual.prazo;
      camposParaHistorico.push({ campo: "prazo", valorAnterior: prazoAnt, valorNovo: corpo.prazo });
    }

    if (oracleDisponível) {
      try {
        await consultar<any>(`
          UPDATE DEMANDAS
          SET TITULO = NVL(:titulo, TITULO),
              DESCRICAO = NVL(:descricao, DESCRICAO),
              TIPO = NVL(:tipo, TIPO),
              PRIORIDADE = NVL(:prioridade, PRIORIDADE),
              STATUS = NVL(:status, STATUS),
              PROJETO_ID = NVL(:projetoId, PROJETO_ID),
              RESPONSAVEL_ID = NVL(:responsavelId, RESPONSAVEL_ID),
              DATA_INICIO = CASE
                WHEN :limparDataInicio = 1 THEN NULL
                WHEN :dataInicio IS NOT NULL THEN TO_DATE(:dataInicio, 'YYYY-MM-DD')
                ELSE DATA_INICIO
              END,
              DATA_ATUALIZACAO = TO_DATE(:hoje, 'YYYY-MM-DD'),
              PRAZO = CASE WHEN :prazo IS NOT NULL THEN TO_DATE(:prazo, 'YYYY-MM-DD') ELSE PRAZO END
            WHERE ID = :id
        `, {
          titulo: corpo.titulo?.trim() ?? null,
          descricao: corpo.descricao?.trim() ?? null,
          tipo: corpo.tipo ?? null,
          prioridade: corpo.prioridade ?? null,
          status: corpo.status ?? null,
          projetoId: !valorEmBranco(corpo.projetoId) ? Number(corpo.projetoId) : null,
          responsavelId: !valorEmBranco(corpo.responsavelId) ? Number(corpo.responsavelId) : null,
          dataInicio: valorEmBranco(corpo.dataInicio) ? null : corpo.dataInicio,
          limparDataInicio: limparDataInicio ? 1 : 0,
          hoje,
          prazo: corpo.prazo ?? null,
          id,
        });

        // Registra histórico de alterações no Oracle
        for (const h of camposParaHistorico) {
          await consultar<any>(`
            INSERT INTO HISTORICO_ALTERACOES (DEMANDA_ID, USUARIO_ID, CAMPO_ALTERADO, VALOR_ANTERIOR, VALOR_NOVO)
            VALUES (:id, :idUsuario, :campo, :valorAnterior, :valorNovo)
          `, {
            id,
            idUsuario,
            campo: h.campo,
            valorAnterior: h.valorAnterior !== null ? String(h.valorAnterior) : null,
            valorNovo: h.valorNovo !== null ? String(h.valorNovo) : null,
          });
        }

        const demandaAtualizada = await consultar<any>(`
          SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
                 PROJETO_ID, RESPONSAVEL_ID,
                 TO_CHAR(DATA_INICIO, 'YYYY-MM-DD') AS DATA_INICIO,
                 TO_CHAR(DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_CRIACAO,
                 TO_CHAR(DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_ATUALIZACAO,
                 TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
            FROM DEMANDAS
           WHERE ID = :id
        `, { id });

        const d = demandaAtualizada[0];
        return res.status(200).json({
          id: d.ID,
          titulo: d.TITULO,
          descricao: d.DESCRICAO,
          tipo: d.TIPO,
          prioridade: d.PRIORIDADE,
          status: d.STATUS,
          projetoId: d.PROJETO_ID,
          responsavelId: d.RESPONSAVEL_ID,
          dataInicio: d.DATA_INICIO,
          dataCriacao: d.DATA_CRIACAO,
          dataAtualizacao: d.DATA_ATUALIZACAO,
          prazo: d.PRAZO,
        });
      } catch (erroOracle) {
        console.error("Oracle falhou na atualização, usando memória:", erroOracle);
      }
    }

    // Fallback memória
    const idx = demandas.findIndex((d) => d.id === id);
    if (idx !== -1) {
      const d = demandas[idx];
      if (corpo.titulo) d.titulo = corpo.titulo.trim();
      if (corpo.descricao) d.descricao = corpo.descricao.trim();
      if (corpo.tipo) d.tipo = corpo.tipo;
      if (corpo.prioridade) d.prioridade = corpo.prioridade;
      if (corpo.status) d.status = corpo.status;
      if (!valorEmBranco(corpo.projetoId)) d.projetoId = Number(corpo.projetoId);
      if (corpo.responsavelId !== undefined) d.responsavelId = valorEmBranco(corpo.responsavelId) ? null : Number(corpo.responsavelId);
      if (corpo.prazo !== undefined) d.prazo = corpo.prazo ?? null;
      if (corpo.dataInicio !== undefined) d.dataInicio = valorEmBranco(corpo.dataInicio) ? null : corpo.dataInicio;
      d.dataAtualizacao = hoje;

      for (const h of camposParaHistorico) {
        historicoMemoria.push({
          id: historicoMemoria.length > 0 ? Math.max(...historicoMemoria.map((x) => x.id)) + 1 : 1,
          demandaId: id,
          usuarioId: idUsuario,
          campoAlterado: h.campo,
          valorAnterior: h.valorAnterior !== null && h.valorAnterior !== undefined ? String(h.valorAnterior) : null,
          valorNovo: h.valorNovo !== null && h.valorNovo !== undefined ? String(h.valorNovo) : null,
          dataHora: new Date().toISOString(),
        });
      }
      return res.status(200).json(d);
    }

    return res.status(404).json({ erro: "Demanda não encontrada." });
  } catch (erro) {
    console.error("Erro na rota PUT /demandas/:id:", erro);
    return res.status(500).json({ mensagem: "Erro ao editar a demanda." });
  }
});

// Rota: PATCH /demandas/:id/cancelar - cancelar demanda (sem exclusão física)
router.patch("/demandas/:id/cancelar", autenticar, autorizar("Administrador", "Líder de Projeto"), async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    // Usuário já autenticado pelo middleware (disponível em req.usuario)
    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
      return res.status(401).json({ erro: "Você precisa estar logado para cancelar demandas." });
    }

    const idUsuario = usuarioLogado.id;
    const perfil = usuarioLogado.perfil;

    let demandaAtual: any = null;
    let projetoIdDemanda: number | null = null;
    try {
      if (oracleDisponível) {
        const linhas = await consultar<any>(`SELECT STATUS, PROJETO_ID FROM DEMANDAS WHERE ID = :id`, { id });
        demandaAtual = linhas[0];
        projetoIdDemanda = linhas[0]?.PROJETO_ID ?? null;
      }
      if (!demandaAtual) {
        demandaAtual = demandas.find((d) => d.id === id) || null;
        projetoIdDemanda = demandaAtual?.projetoId ?? null;
      }
    } catch {
      demandaAtual = demandas.find((d) => d.id === id) || null;
      projetoIdDemanda = demandaAtual?.projetoId ?? null;
    }

    if (!demandaAtual) {
      return res.status(404).json({ erro: "Demanda não encontrada." });
    }

    // Controle de acesso por perfil para cancelamento
    if (perfil === "Líder de Projeto") {
      const projetosPermitidos = await projetosDoUsuarioComBanco(idUsuario, perfil);
      if (projetoIdDemanda === null || !projetosPermitidos.includes(projetoIdDemanda)) {
        return res.status(403).json({ erro: "Líder de Projeto só pode cancelar demandas de projetos aos quais está vinculado." });
      }
    }

    const statusAtualPUT = demandaAtual.STATUS ?? demandaAtual.status;
    if (statusAtualPUT === "Concluída") {
      return res.status(400).json({ erro: "Não é possível cancelar uma demanda já concluída." });
    }
    if (statusAtualPUT === "Cancelada") {
      return res.status(400).json({ erro: "Esta demanda já está cancelada." });
    }

    const hoje = obterDataHoje();

    if (oracleDisponível) {
      try {
        await consultar<any>(`
          UPDATE DEMANDAS
          SET STATUS = 'Cancelada', DATA_ATUALIZACAO = TO_DATE(:hoje, 'YYYY-MM-DD')
            WHERE ID = :id
        `, { hoje, id });

        await consultar<any>(`
          INSERT INTO HISTORICO_ALTERACOES (DEMANDA_ID, USUARIO_ID, CAMPO_ALTERADO, VALOR_ANTERIOR, VALOR_NOVO)
          VALUES (:id, :idUsuario, 'status', :valorAnterior, 'Cancelada')
        `, { id, idUsuario, valorAnterior: statusAtualPUT });

        return res.status(200).json({ mensagem: "Demanda cancelada com sucesso.", id });
      } catch (erroOracle) {
        console.error("Oracle falhou no cancelamento, usando memória:", erroOracle);
      }
    }

    const idx = demandas.findIndex((d) => d.id === id);
    if (idx !== -1) {
      demandas[idx].status = "Cancelada";
      demandas[idx].dataAtualizacao = hoje;
      return res.status(200).json({ mensagem: "Demanda cancelada com sucesso.", id });
    }

    return res.status(404).json({ erro: "Demanda não encontrada." });
  } catch (erro) {
    console.error("Erro na rota PATCH /demandas/:id/cancelar:", erro);
    return res.status(500).json({ mensagem: "Erro ao cancelar a demanda." });
  }
});

export default router;