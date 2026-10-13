/*
  Gabriela Tomie Mauri Tajima

  O que a rota faz:
  - Esta rota do tipo GET (/demandas) é responsável por fornecer a listagem de todas as demandas cadastradas.
  - Ela retorna os dados estruturados em formato JSON utilizando os dados em memória (src/data/dados.ts), sem necessidade de banco de dados nesta etapa.
  - Traduz os identificadores numéricos de projetos e usuários para seus respectivos nomes legíveis.
  - Permite filtrar os resultados por status, responsável ou termos de busca.
*/

import { Router, Request, Response } from "express";
import { demandas, projetos, usuarios } from "../data/dados";
import { Demanda } from "../data/tipo";

// Inicializa o roteador do Express para as rotas de demandas
const router = Router();

/*
  Função para associar os IDs numéricos aos nomes reais dos projetos e usuários,
  facilitando a exibição correta na tela de listagem.
*/
function formatarDadosDemanda(itemDemanda: Demanda) {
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
router.get("/", (req: Request, res: Response) => {
  try {
    // Captura os parâmetros de filtro 
    const { status, responsavel, busca } = req.query;

    // Mapeia as demandas aplicando a formatação de nomes legíveis
    let listaDemandas = demandas.map(formatarDadosDemanda);

    let listaFiltrada = listaDemandas;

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
    // Retorna mensagem de erro padronizada caso algo falhe
    return res.status(500).json({ mensagem: "Erro ao processar a listagem de demandas." });
  }
});

export default router;
