/*
  Gabriela Tomie Mauri Tajima

  O que a rota faz:
  - Esta rota do tipo GET (/demandas) é responsável por fornecer a listagem de todas as demandas cadastradas.
  - Ela retorna os dados estruturados em formato JSON utilizando os dados do banco Oracle (via consultas.ts).
  - Traduz os identificadores numéricos de projetos e usuários para seus respectivos nomes legíveis.
  - Permite filtrar os resultados por status, responsável ou termos de busca.
  - Valida login e perfil do usuário via cabeçalho x-usuario-id.
*/

import { Router, Request, Response } from "express";
import { buscarDemandas, buscarProjetos, buscarUsuarios } from "../data/consultas";
import { oracleDisponível } from "../BD";
import { demandas, projetos, usuarios } from "../data/dados";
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
    tipo: itemDemanda.tipo,
    prioridade: itemDemanda.prioridade,
    status: itemDemanda.status,
    projeto: projetoEncontrado ? projetoEncontrado.nome : "Não informado",
    responsavel: responsavelEncontrado ? responsavelEncontrado.nome : "Não atribuído",
    dataCriacao: itemDemanda.dataCriacao || "Sem data",
    prazo: itemDemanda.prazo || "Sem prazo",
  };
}

// Configuração da rota GET 
router.get("/", async (req: Request, res: Response) => {
  try {
    // Pega o ID do usuário enviado no cabeçalho da requisição
    const usuarioId = req.headers["x-usuario-id"]
      ? Number(req.headers["x-usuario-id"])
      : null;

    // Busca o usuário para saber o perfil (Oracle ou memória)
    let usuarioLogado: any = null;
    if (oracleDisponível) {
      try {
        const usuariosBanco = await buscarUsuarios();
        usuarioLogado = usuarioId ? usuariosBanco.find((u) => u.id === usuarioId) : null;
      } catch {
        // Fallback: usa memória
        usuarioLogado = usuarioId ? usuarios.find((u) => u.id === usuarioId) : null;
      }
    } else {
      usuarioLogado = usuarioId ? usuarios.find((u) => u.id === usuarioId) : null;
    }

    // Se não tem usuário logado, bloqueia
    if (!usuarioLogado) {
      return res.status(401).json({ erro: "Você precisa estar logado para ver as demandas." });
    }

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

    // Mapeia as demandas aplicando a formatação de nomes legíveis
    let listaDemandas = demandasLista.map((d) => formatarDadosDemanda(d, projetosLista, usuariosLista));

    // FILTRO POR PERFIL:
    // Membro da Equipe vê apenas as demandas onde ele é o responsável
    const nomeUsuario = oracleDisponível && usuarioLogado?.NOME ? usuarioLogado.NOME : usuarioLogado?.nome;
    if (usuarioLogado.perfil === "Membro da Equipe" || usuarioLogado.PERFIL === "Membro da Equipe") {
      listaDemandas = listaDemandas.filter(
        (d) => d.responsavel === nomeUsuario
      );
    }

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
        (demanda) => demanda.titulo.toLowerCase().includes(termoBusca) || String(demanda.id).includes(termoBusca)
      );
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