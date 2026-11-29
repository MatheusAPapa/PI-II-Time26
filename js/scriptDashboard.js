// Rafael Salazar Ahumada Comitre

/*
  O que este arquivo faz, em 3 passos:
    1. Verifica se o usuário está logado (exigirLogin).
    2. Pede os dados à API (GET /dashboard) quando a página abre.
    3. Preenche a tela com a resposta (totais, barras e listas).
*/

"use strict";

async function inicializar() {
  const usuario = await exigirLogin();
  if (!usuario) {
    return;
  }

  const MS_POR_DIA = 1000 * 60 * 60 * 24;

  const elConteudo = document.getElementById("conteudo");
  const elBotao = document.getElementById("botao-atualizar");
  const elAviso = document.getElementById("aviso-erro");
  const elListaCriticas = document.getElementById("lista-criticas");
  const elListaProximas = document.getElementById("lista-proximas");

  function formatar(numero) {
    return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(numero);
  }

  function criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
  }

  function formatarData(dataIso) {
    return dataIso.split("-").reverse().join("/");
  }

  function textoAberta(dataCriacao) {
    const dias = Math.floor((Date.now() - new Date(dataCriacao).getTime()) / MS_POR_DIA);
    if (dias <= 0) return "aberta hoje";
    if (dias === 1) return "aberta há 1 dia";
    return `aberta há ${dias} dias`;
  }

  function textoDoSelo(dias) {
    if (dias === 0) return "Hoje";
    if (dias === 1) return "Amanhã";
    return `Em ${dias} dias`;
  }

  function preencherResumo(dados) {
    document.getElementById("resumo-total").textContent = dados.total;

    const textosDaBarra = [];

    document.querySelectorAll(".resumo-status li").forEach((item) => {
      const status = item.dataset.status;
      const quantidade = dados.porStatus[status];
      const percentual = dados.total ? (quantidade / dados.total) * 100 : 0;

      item.querySelector(".numero").textContent = quantidade;
      item.querySelector(".percentual").textContent = `${formatar(percentual)}% do total`;

      document.querySelector(`#barra-status [data-status="${status}"]`).style.width = `${percentual}%`;

      textosDaBarra.push(`${formatar(percentual)}% ${item.querySelector(".rotulo").textContent.toLowerCase()}`);
    });

    document
      .getElementById("barra-status")
      .setAttribute("aria-label", `Distribuição: ${textosDaBarra.join(", ")}`);
  }

  function preencherBarras(idPainel, contagem) {
    const maior = Math.max(...Object.values(contagem));

    document.querySelectorAll(`#${idPainel} .linha`).forEach((linha) => {
      const quantidade = contagem[linha.dataset.chave];
      const largura = maior ? (quantidade / maior) * 100 : 0;

      linha.querySelector(".trilha span").style.width = `${largura}%`;
      linha.querySelector(".valor").textContent = quantidade;
    });
  }

  function preencherLista(lista, demandas, montarItem, textoVazio) {
    lista.replaceChildren();

    if (demandas.length === 0) {
      lista.append(criar("li", "lista-vazia", textoVazio));
    }

    demandas.forEach((demanda) => lista.append(montarItem(demanda)));
  }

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

    preencherLista(
      elListaCriticas,
      dados.criticasEmAberto.demandas,
      (d) => criarItem(d, `${d.responsavel ?? "Sem responsável"} · ${textoAberta(d.dataCriacao)}`),
      "Nenhuma demanda crítica pendente."
    );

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

  function mostrarErro(mensagem) {
    document.getElementById("aviso-erro-mensagem").textContent = mensagem;
    elAviso.hidden = false;
    preencherLista(elListaCriticas, [], null, "Dados indisponíveis.");
    preencherLista(elListaProximas, [], null, "Dados indisponíveis.");
  }

  function definirCarregando(carregando) {
    elConteudo.classList.toggle("carregando", carregando);
    elBotao.disabled = carregando;
    elBotao.textContent = carregando ? "Atualizando..." : "Atualizar";
  }

  async function carregarDashboard() {
    definirCarregando(true);
    elAviso.hidden = true;

    try {
      const resposta = await fetch("http://localhost:3000/dashboard", {
        headers: headersApi(),
        credentials: "include",
      });
      const dados = await resposta.json().catch(() => ({}));

      if (resposta.ok) {
        preencherTela(dados);
      } else {
        mostrarErro(`Erro ${resposta.status}: ${dados.erro ?? "Erro inesperado no servidor."}`);
      }
    } catch (erro) {
      console.error("Falha ao carregar o dashboard:", erro);
      mostrarErro("Não foi possível conectar ao servidor. Verifique se a API está em execução e tente novamente.");
    }

    definirCarregando(false);
  }

  elBotao.addEventListener("click", carregarDashboard);
  carregarDashboard();
}

inicializar();