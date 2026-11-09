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
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { projetos, usuarios } from "../data/dados";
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

// Rota: POST /demandas

router.post("/demandas", async (req: Request, res: Response) => {
  try {
    // Pega o ID do usuário enviado no cabeçalho da requisição
    const usuarioId = req.headers["x-usuario-id"]
      ? Number(req.headers["x-usuario-id"])
      : null;

    // Busca o usuário para saber o perfil (Oracle ou memória)
    let usuarioLogado: any = null;
    if (oracleDisponível) {
      try {
        const usuariosBanco = await consultar<any>(`SELECT ID, NOME, PERFIL FROM USUARIOS WHERE ID = ${usuarioId}`);
        usuarioLogado = usuariosBanco[0] || null;
      } catch {
        usuarioLogado = usuarios.find((u) => u.id === usuarioId);
      }
    } else {
      usuarioLogado = usuarios.find((u) => u.id === usuarioId);
    }

    // Se não tem usuário logado, bloqueia
    if (!usuarioLogado) {
      return res.status(401).json({ erro: "Você precisa estar logado para cadastrar demandas." });
    }

    // Só Administrador e Líder de Projeto podem criar demandas
    const perfil = usuarioLogado.perfil ?? usuarioLogado.PERFIL;
    console.log("DEBUG: usuarioLogado =", JSON.stringify(usuarioLogado), "perfil =", perfil);
    if (perfil !== "Administrador" && perfil !== "Líder de Projeto") {
      return res.status(403).json({ erro: "Você não tem permissão para cadastrar demandas.", debug: { perfil, usuarioId } });
    }

    // Se a requisição vier sem corpo, usamos um objeto vazio para não quebrar.
    const corpo = req.body ?? {};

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
          const projetosBanco = await consultar<any>(`SELECT ID FROM PROJETOS WHERE ID = ${Number(corpo.projetoId)}`);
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
          const usuariosBanco = await consultar<any>(`SELECT ID FROM USUARIOS WHERE ID = ${Number(corpo.responsavelId)}`);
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

    // 6. Se houve qualquer erro, responde 400 e não cadastra nada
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
        const responsavelSql = temResponsavel ? Number(corpo.responsavelId) : "NULL";
        const prazoSql = temPrazo ? `TO_DATE('${corpo.prazo}', 'YYYY-MM-DD')` : "NULL";

        await consultar<any>(`
          INSERT INTO DEMANDAS (
            TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
            PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO, PRAZO
          ) VALUES (
            '${corpo.titulo.trim()}', '${corpo.descricao.trim()}', '${corpo.tipo}', '${corpo.prioridade}', '${STATUS_INICIAL}',
            ${Number(corpo.projetoId)}, ${responsavelSql}, TO_DATE('${hoje}', 'YYYY-MM-DD'), TO_DATE('${hoje}', 'YYYY-MM-DD'), ${prazoSql}
          )
        `);

        // Busca a demanda recém-criada para retornar com o ID gerado
        const demandaCriada = await consultar<any>(`
          SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
                 PROJETO_ID, RESPONSAVEL_ID,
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

router.get("/projetos", async (_req: Request, res: Response) => {
  try {
    if (oracleDisponível) {
      try {
        const projetosBanco = await consultar<any>(`SELECT ID, NOME FROM PROJETOS`);
        res.json(projetosBanco.map((p: any) => ({ id: p.ID, nome: p.NOME })));
        return;
      } catch {
        // Fallback para memória abaixo
      }
    }
    // Fallback: usa dados em memória
    res.json(projetos);
  } catch (erro) {
    console.error("Erro na rota GET /projetos:", erro);
    res.json(projetos);
  }
});

export default router;