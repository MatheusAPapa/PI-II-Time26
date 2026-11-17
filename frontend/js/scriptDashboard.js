// Rafael Salazar Ahumada Comitre

/*
  O que este arquivo faz, em 3 passos:
    1. Verifica se o usuário está logado (exigirLogin).
    2. Pede os dados à API (GET /dashboard) quando a página abre.
    3. Preenche a tela com a resposta (totais, barras e listas).
*/

"use strict";

// Só carrega o dashboard depois que GET /sessao confirmou o login.
comSessao(function () {

// Oculta o link de Cadastro no sidebar se não for Admin ou Líder
if (!podeCadastrarDemanda()) {
  const navCadastro = document.querySelector("#navCadastro");
  if (navCadastro) navCadastro.style.display = "none";
}

const MS_POR_DIA = 1000 * 60 * 60 * 24; // milissegundos em um dia

// Elementos da página que o script altera
const elConteudo = document.getElementById("conteudo");
const elBotao = document.getElementById("botao-atualizar");
const elAviso = document.getElementById("aviso-erro");
const elListaCriticas = document.getElementById("lista-criticas");
const elListaProximas = document.getElementById("lista-proximas");


// Funções pequenas de apoio

// Número, com até 1 casa decimal.
function formatar(numero) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(numero);
}

// Cria um elemento com classe e texto. Usamos textContent (e não innerHTML) para que qualquer HTML digitado em um título apareça como texto e não seja executado na página.
function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  elemento.className = classe;
  elemento.textContent = texto;
  return elemento;
}

// "2026-10-14" (formato da API) -> "14/10/2026"
function formatarData(dataIso) {
  return dataIso.split("-").reverse().join("/");
}

// Há quantos dias completos a demanda foi criada
function textoAberta(dataCriacao) {
  const dias = Math.floor((Date.now() - new Date(dataCriacao).getTime()) / MS_POR_DIA);
  if (dias <= 0) return "aberta hoje";
  if (dias === 1) return "aberta há 1 dia";
  return `aberta há ${dias} dias`;
}

// Texto do selo de urgência da lista de próximas do prazo
function textoDoSelo(dias) {
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Amanhã";
  return `Em ${dias} dias`;
}


// Preenchimento da tela

// Bloco de resumo: total, números por status e barra segmentada. Cada <li> do HTML tem data-status com o texto exato do status na API.
function preencherResumo(dados) {
  document.getElementById("resumo-total").textContent = dados.total;

  const textosDaBarra = []; // usado na descrição da barra para leitores de tela

  document.querySelectorAll(".resumo-status li").forEach((item) => {
    const status = item.dataset.status;
    const quantidade = dados.porStatus[status];
    // Se o total for 0, (evita divisão por zero), o percentual é 0.
    const percentual = dados.total ? (quantidade / dados.total) * 100 : 0;

    item.querySelector(".numero").textContent = quantidade;
    item.querySelector(".percentual").textContent = `${formatar(percentual)}% do total`;

    // O pedaço da barra desse status tem a largura do percentual
    document.querySelector(`#barra-status [data-status="${status}"]`).style.width = `${percentual}%`;

    textosDaBarra.push(`${formatar(percentual)}% ${item.querySelector(".rotulo").textContent.toLowerCase()}`);
  });

  document
    .getElementById("barra-status")
    .setAttribute("aria-label", `Distribuição: ${textosDaBarra.join(", ")}`);
}

// Painéis de prioridade e tipo. A categoria com mais demandas ocupa 100% da barra e as outras ficam proporcionais a ela.
function preencherBarras(idPainel, contagem) {
  const maior = Math.max(...Object.values(contagem));

  document.querySelectorAll(`#${idPainel} .linha`).forEach((linha) => {
    const quantidade = contagem[linha.dataset.chave];
    const largura = maior ? (quantidade / maior) * 100 : 0;

    linha.querySelector(".trilha span").style.width = `${largura}%`;
    linha.querySelector(".valor").textContent = quantidade;
  });
}

// Esvazia a lista e coloca um <li> para cada demanda. Se não houver nenhuma, mostra o texto "vazio" no lugar.
function preencherLista(lista, demandas, montarItem, textoVazio) {
  lista.replaceChildren(); // limpa o que havia ("Carregando..." ou itens antigos)

  if (demandas.length === 0) {
    lista.append(criar("li", "lista-vazia", textoVazio));
  }

  // Com a lista vazia o forEach não executa nada, então montarItem nem é chamada
  demandas.forEach((demanda) => lista.append(montarItem(demanda)));
}

// <li> de uma demanda: código, título e uma linha de detalhes (meta)
function criarItem(demanda, detalhe, selo) {
  const item = document.createElement("li");
  const meta = criar("p", "meta", detalhe);
  if (selo) meta.append(selo);

  item.append(
    criar("span", "tag", `DM-${String(demanda.id).padStart(4, "0")}`),
    criar("p", "titulo", demanda.titulo),
    meta
  );
  return item;
}

function preencherTela(dados) {
  preencherResumo(dados);
  preencherBarras("painel-prioridade", dados.porPrioridade);
  preencherBarras("painel-tipo", dados.porTipo);

  // Críticas: "Responsável · aberta há N dias"
  preencherLista(
    elListaCriticas,
    dados.criticasEmAberto.demandas,
    (d) => criarItem(d, `${d.responsavel ?? "Sem responsável"} · ${textoAberta(d.dataCriacao)}`),
    "Nenhuma demanda crítica pendente."
  );

  // Próximas do prazo: "Prazo: DD/MM/AAAA" + selo (vermelho se for hoje, amarelo nos outros dias)
  preencherLista(
    elListaProximas,
    dados.proximasDoPrazo.demandas,
    (d) =>
      criarItem(
        d,
        `Prazo: ${formatarData(d.prazo)}`,
        criar("span", d.diasRestantes === 0 ? "urgencia" : "urgencia atencao", textoDoSelo(d.diasRestantes))
      ),
    "Nenhuma demanda próxima do prazo."
  );

  const agora = new Date();
  const hora = agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  document.getElementById("data-atualizacao").textContent =
    `Atualizado em ${agora.toLocaleDateString("pt-BR")} às ${hora}`;
}


// Erro e carregamento

// Mostra a faixa vermelha com a mensagem e troca as listas por um aviso
function mostrarErro(mensagem) {
  document.getElementById("aviso-erro-mensagem").textContent = mensagem;
  elAviso.hidden = false;
  preencherLista(elListaCriticas, [], null, "Dados indisponíveis.");
  preencherLista(elListaProximas, [], null, "Dados indisponíveis.");
}

// Enquanto carrega: conteúdo esmaecido e botão desativado
function definirCarregando(carregando) {
  elConteudo.classList.toggle("carregando", carregando);
  elBotao.disabled = carregando;
  elBotao.textContent = carregando ? "Atualizando..." : "Atualizar";
}

// Comunicação com a API

async function carregarDashboard() {
  definirCarregando(true);
  elAviso.hidden = true;

  try {
    // A tela é servida pelo mesmo servidor da API, então basta o caminho "/dashboard"
    const resposta = await fetch(`${API_BASE_URL}/dashboard`, {
        headers: headersApi(),
        credentials: "same-origin",
    });
    // Se a resposta não for JSON, usamos um objeto vazio em vez de quebrar
    const dados = await resposta.json().catch(() => ({}));

    if (resposta.ok) {
      preencherTela(dados);
    } else {
      // A API respondeu com erro (404, 500...): mostra o código e o texto enviado por ela
      mostrarErro(`Erro ${resposta.status}: ${dados.erro ?? "Erro inesperado no servidor."}`);
    }
  } catch (erro) {
    // O fetch só cai aqui quando nem chegou a obter resposta (servidor desligado)
    console.error("Falha ao carregar o dashboard:", erro);
    mostrarErro("Não foi possível conectar ao servidor. Verifique se a API está em execução e tente novamente.");
  }

  definirCarregando(false);
}

// Início

elBotao.addEventListener("click", carregarDashboard); // botão "Atualizar"
carregarDashboard(); // carrega os dados assim que a página abre

});