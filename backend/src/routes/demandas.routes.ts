/*
  Gabriela Tomie Mauri Tajima

  O que a rota faz:
  - Esta rota do tipo GET (/demandas) é responsável por fornecer a listagem de todas as demandas cadastradas.
  - Ela retorna os dados estruturados em formato JSON utilizando os dados do banco Oracle (via consultas.ts).
  - Traduz os identificadores numéricos de projetos e usuários para seus respectivos nomes legíveis.
  - Permite filtrar por status, responsável ou texto no título, descrição e ID.
  - Valida login e perfil do usuário via cabeçalho x-usuario-id.
*/

import { Router, Request, Response } from "express";
import { autenticar } from "../middleware/auth";
import { buscarDemandas, buscarProjetos, buscarUsuarios } from "../data/consultas";
import { oracleDisponível } from "../BD";
import { demandas, projetos, usuarios, projetosDoUsuario } from "../data/dados";
import { Demanda } from "../data/tipo";

// Inicializa o roteador do Express para as rotas de demandas
const router = Router();

/*
  Função para associar os IDs numéricos aos nomes reais dos projetos e usuários,
  facilitando a exibição correta na tela de listagem.
*/
function formatarDadosDemanda(
  itemDemanda: Demanda,
  projetos: { id: number; nome: string }[],
  usuarios: { id: number; nome: string }[]
) {
  const projetoEncontrado = projetos.find((proj) => proj.id === itemDemanda.projetoId);
  const responsavelEncontrado = usuarios.find((user) => user.id === itemDemanda.responsavelId);

  return {
    id: itemDemanda.id,
    titulo: itemDemanda.titulo,
    descricao: itemDemanda.descricao ?? "",
    tipo: itemDemanda.tipo,
    prioridade: itemDemanda.prioridade,
    status: itemDemanda.status,
    projeto: projetoEncontrado ? projetoEncontrado.nome : "Não informado",
    responsavel: responsavelEncontrado ? responsavelEncontrado.nome : "Não atribuído",
    responsavelId: itemDemanda.responsavelId ?? null,
    dataInicio: itemDemanda.dataInicio || null,
    dataCriacao: itemDemanda.dataCriacao || "Sem data",
    prazo: itemDemanda.prazo || "Sem prazo",
  };
}

// Configuração da rota GET 
router.get("/", autenticar, async (req: Request, res: Response) => {
  try {
    // Usuário já autenticado pelo middleware (disponível em req.usuario)
    const usuarioLogado = (req as any).usuario;

    // Busca projetos e usuários para traduzir IDs em nomes
    let demandasLista: Demanda[] = [];
    let projetosLista: { id: number; nome: string }[] = projetos;
    let usuariosLista: { id: number; nome: string }[] = usuarios;

    if (oracleDisponível) {
      try {
        const [demandasBanco, projetosBanco, usuariosBanco] = await Promise.all([
          buscarDemandas(),
          buscarProjetos(),
          buscarUsuarios(),
        ]);
        demandasLista = demandasBanco;
        projetosLista = projetosBanco.map((p: any) => ({ id: p.id, nome: p.nome }));
        usuariosLista = usuariosBanco.map((u: any) => ({ id: u.id, nome: u.nome }));
      } catch (erro) {
        console.error("Erro ao buscar do Oracle, usando memória:", erro);
        demandasLista = demandas;
      }
    } else {
      demandasLista = demandas;
    }

    // FILTRO POR PERFIL (conforme Documento de Visão item 2.1):
    //   - Administrador: vê todas as demandas
    //   - Líder de Projeto: apenas demandas dos projetos aos quais está vinculado
    //   - Membro da Equipe: demandas dos projetos vinculados OU atribuídas a ele
    const idUsuario = usuarioLogado.id;
    const perfil = usuarioLogado.perfil;

    if (perfil !== "Administrador" && idUsuario !== undefined) {
      const projetosPermitidos = projetosDoUsuario(idUsuario, perfil);
      demandasLista = demandasLista.filter((d) => {
        const projetoVinculado = projetosPermitidos.includes(d.projetoId);
        const eResponsavel = d.responsavelId !== null && d.responsavelId === idUsuario;
        if (perfil === "Líder de Projeto") {
          return projetoVinculado;
        }
        if (perfil === "Membro da Equipe") {
          return eResponsavel;
        }
        return false;
      });
    }

    // Mapeia as demandas aplicando a formatação de nomes legíveis
    let listaDemandas = demandasLista.map((d) => formatarDadosDemanda(d, projetosLista, usuariosLista));

    let listaFiltrada = listaDemandas;

    // Captura os parâmetros de filtro 
    const { status, responsavel, busca } = req.query;

    // Aplica o filtro de status, caso tenha sido enviado
    if (status) {
      listaFiltrada = listaFiltrada.filter(
        (demanda) => demanda.status.toLowerCase() === String(status).toLowerCase()
      );
    }

    // Aplica o filtro de responsável, caso tenha sido enviado
    if (responsavel) {
      listaFiltrada = listaFiltrada.filter(
        (demanda) => demanda.responsavel.toLowerCase().includes(String(responsavel).toLowerCase())
      );
    }

    // Aplica o filtro de busca por texto 
    if (busca) {
      const termoBusca = String(busca).toLowerCase();
      listaFiltrada = listaFiltrada.filter(
        (demanda) =>
          demanda.titulo.toLowerCase().includes(termoBusca) ||
          demanda.descricao.toLowerCase().includes(termoBusca) ||
          String(demanda.id).includes(termoBusca) ||
          `00${demanda.id}`.includes(termoBusca) // ID formatado com zeros à esquerda (ex: "005")
      );
    }

    // Aplica ordenação, caso tenha sido enviado
    const { ordenacao } = req.query;
    if (ordenacao) {
      const campoOrdenacao = String(ordenacao).toLowerCase();
      const pesosPrioridade: Record<string, number> = { crítica: 4, alta: 3, média: 2, baixa: 1 };
      const pesosStatus: Record<string, number> = { aberta: 5, "em andamento": 4, "em revisão": 3, concluída: 2, cancelada: 1 };

      listaFiltrada.sort((a, b) => {
        if (campoOrdenacao === "prioridade") {
          return (pesosPrioridade[b.prioridade?.toLowerCase()] ?? 0) - (pesosPrioridade[a.prioridade?.toLowerCase()] ?? 0);
        }
        if (campoOrdenacao === "datacriacao" || campoOrdenacao === "data_criacao") {
          return new Date(a.dataCriacao).getTime() - new Date(b.dataCriacao).getTime();
        }
        if (campoOrdenacao === "prazo") {
          if (!a.prazo) return 1;
          if (!b.prazo) return -1;
          return new Date(a.prazo).getTime() - new Date(b.prazo).getTime();
        }
        if (campoOrdenacao === "status") {
          return (pesosStatus[b.status?.toLowerCase()] ?? 0) - (pesosStatus[a.status?.toLowerCase()] ?? 0);
        }
        return 0;
      });
    }

    // Retorna os dados em formato JSON 
    return res.status(200).json({
      quantidade: listaFiltrada.length,
      demandas: listaFiltrada,
    });

  } catch (erroServidor) {
    console.error("Erro na rota GET /demandas:", erroServidor);
    // Retorna mensagem de erro padronizada caso algo falhe
    return res.status(500).json({ mensagem: "Erro ao processar a listagem de demandas.", detalhe: String(erroServidor) });
  }
});

export default router;