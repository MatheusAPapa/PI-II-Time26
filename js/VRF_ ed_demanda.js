// Luis Gustavo Fortunato Filho
//
// Integração da tela de Edição de Demanda com a API (Aluno 4 - Reunião 5).
// O que este arquivo faz:
//   - lê o id da demanda na URL (?id=...);
//   - busca a demanda em GET /demandas/:id (rota já existente, do Aluno 5);
//   - preenche o formulário com os dados atuais;
//   - salva as alterações em PUT /demandas/:id (rota do Aluno 4);
//   - carrega projetos de GET /projetos e responsáveis de GET /usuarios;
//   - mostra na tela as mensagens de erro devolvidas pela API;
//   - mantém as validações locais criadas na Reunião 3.

// Usuário logado (função de auth.js). Sem login, vai para a tela de login.
const usuario = exigirLogin();
if (!usuario) {
  throw new Error("Usuário não logado");
}

// Endereço da API no computador local.
const API = "http://localhost:3000";

const Demanda = document.querySelector("#corpoDemanda");

const campoProjeto = document.querySelector("#projeto");
const campoTipoDaDemanda = document.querySelector("#tipoDemanda");
const campoTitulo = document.querySelector("#titulo");
const campoDataInicio = document.querySelector("#datai");
const campoPrazo = document.querySelector("#prazo");
const campoDescricao = document.querySelector("#descricao");
const campoResponsavel = document.querySelector("#responsavel");
const campoPrioridade = document.querySelector("#prioridade");
const botaoStatus = document.querySelector("#statusDemanda");

const erroProjeto = document.querySelector("#erroProjeto");
const erroTipoDaDemanda = document.querySelector("#erroTipoDemanda");
const erroTitulo = document.querySelector("#erroTitulo");
const erroDataInicio = document.querySelector("#erroDatai");
const erroPrazo = document.querySelector("#erroPrazo");
const erroDescricao = document.querySelector("#erroDescricao");
const erroResponsavel = document.querySelector("#erroResponsavel");
const erroPrioridade = document.querySelector("#erroPrioridade");

// Área usada para mensagens gerais da API (400, 401, 403, 404, 500).
const erroGeral = document.querySelector("#erroGeral");

// Id da demanda recebido pela URL. Ex.: ed-demanda.html?id=3
const parametros = new URLSearchParams(window.location.search);
const demandaId = parametros.get("id");

const camposComErro = [
  campoProjeto,
  campoTipoDaDemanda,
  campoTitulo,
  campoDataInicio,
  campoPrazo,
  campoDescricao,
  campoResponsavel,
  campoPrioridade,
];

const mensagensDeErro = [
  erroProjeto,
  erroTipoDaDemanda,
  erroTitulo,
  erroDataInicio,
  erroPrazo,
  erroDescricao,
  erroResponsavel,
  erroPrioridade,
];

function mostrarErro(campo, elementoErro, mensagem) {
  campo.classList.add("is-invalid");
  elementoErro.innerText = mensagem;
}

function limparErros() {
  camposComErro.forEach(function (campo) {
    campo.classList.remove("is-invalid");
  });

  mensagensDeErro.forEach(function (elementoErro) {
    elementoErro.innerText = "";
  });
}

// Mostra/limpa a mensagem geral de erro da API.
function mostrarErroGeral(mensagem) {
  erroGeral.innerText = mensagem;
}

function limparErroGeral() {
  erroGeral.innerText = "";
}

// Preenche um <select> com a lista devolvida pela API.
function preencherSelect(select, itens) {
  itens.forEach(function (item) {
    const opcao = document.createElement("option");
    opcao.value = item.id;
    opcao.textContent = item.nome;
    select.appendChild(opcao);
  });
}

// GET /projetos -> opções do select de projeto.
async function carregarProjetos() {
  try {
    const resposta = await fetch(API + "/projetos");

    if (!resposta.ok) {
      throw new Error("a API respondeu " + resposta.status);
    }

    const lista = await resposta.json();
    preencherSelect(campoProjeto, lista);
  } catch (erro) {
    mostrarErroGeral(
      "Não foi possível carregar os projetos: " + erro.message
    );
  }
}

// GET /usuarios -> opções do select de responsável.
async function carregarResponsaveis() {
  try {
    const resposta = await fetch(API + "/usuarios");

    if (!resposta.ok) {
      throw new Error("a API respondeu " + resposta.status);
    }

    const lista = await resposta.json();
    preencherSelect(campoResponsavel, lista);
  } catch (erro) {
    mostrarErroGeral(
      "Não foi possível carregar os responsáveis: " + erro.message
    );
  }
}

// GET /demandas/:id -> preenche o formulário com os dados atuais.
async function carregarDemanda() {
  try {
    const resposta = await fetch(API + "/demandas/" + demandaId);
    const dados = await resposta.json().catch(function () {
      return {};
    });

    if (!resposta.ok) {
      const mensagem =
        dados.erro || dados.mensagem || "Demanda não encontrada.";
      mostrarErroGeral(mensagem);
      return;
    }

    // Preenche os campos. O banco devolve as datas em texto; slice(0, 10)
    // deixa só "AAAA-MM-DD", que é o formato aceito pelo input type="date".
    campoProjeto.value = String(dados.projetoId);
    campoTipoDaDemanda.value = dados.tipo;
    campoTitulo.value = dados.titulo;
    campoDataInicio.value = (dados.dataCriacao || "").slice(0, 10);
    campoPrazo.value = dados.prazo || "";
    campoDescricao.value = dados.descricao;
    campoResponsavel.value =
      dados.responsavelId === null || dados.responsavelId === undefined
        ? ""
        : String(dados.responsavelId);
    campoPrioridade.value = dados.prioridade;

    // Mostra o status atual no botão do cabeçalho.
    // O ciclo de vida do status (mudar de Aberta para Em andamento etc.)
    // NÃO faz parte desta etapa; por isso o botão é apenas informativo.
    if (botaoStatus && dados.status) {
      botaoStatus.innerText = dados.status;
    }
  } catch (erro) {
    mostrarErroGeral("Não foi possível carregar a demanda: " + erro.message);
  }
}

// Botão "Fechar": volta para a página anterior.
const botaoFechar = document.querySelector(".fechar");
if (botaoFechar) {
  botaoFechar.addEventListener("click", function () {
    window.history.back();
  });
}

// Carrega os selects primeiro e só depois preenche a demanda,
// para que os valores (ids) existam nas opções.
async function iniciarTela() {
  if (!demandaId) {
    mostrarErroGeral(
      "Nenhuma demanda foi informada. Abra esta tela a partir da listagem (ex.: ed-demanda.html?id=1)."
    );
    return;
  }

  await Promise.all([carregarProjetos(), carregarResponsaveis()]);
  await carregarDemanda();
}

iniciarTela();

Demanda.addEventListener("submit", async function (event) {
  event.preventDefault();
  limparErros();
  limparErroGeral();

  if (!demandaId) {
    mostrarErroGeral(
      "Nenhuma demanda foi informada. Abra esta tela a partir da listagem."
    );
    return;
  }

  const projeto = campoProjeto.value;
  const tipoDemanda = campoTipoDaDemanda.value;
  const titulo = campoTitulo.value.trim();
  const datai = campoDataInicio.value;
  const prazo = campoPrazo.value;
  const descricao = campoDescricao.value.trim();
  const responsavel = campoResponsavel.value;
  const prioridade = campoPrioridade.value;

  let DemandaValido = true;

  // Validação campo Projeto
  if (projeto === "") {
    mostrarErro(campoProjeto, erroProjeto, "O projeto é obrigatório");
    DemandaValido = false;
  }

  // Validação campo Tipo de demanda
  if (tipoDemanda === "") {
    mostrarErro(
      campoTipoDaDemanda,
      erroTipoDaDemanda,
      "O tipo da demanda é obrigatório"
    );
    DemandaValido = false;
  }

  // Validação campo Título
  if (titulo === "") {
    mostrarErro(campoTitulo, erroTitulo, "O título é obrigatório");
    DemandaValido = false;
  } else if (titulo.length < 2) {
    mostrarErro(
      campoTitulo,
      erroTitulo,
      "O título deve possuir mais de 2 caracteres"
    );
    DemandaValido = false;
  }

  // Validação Data de início
  if (datai === "") {
    mostrarErro(
      campoDataInicio,
      erroDataInicio,
      "A data de início é obrigatória"
    );
    DemandaValido = false;
  }

  // Validação Prazo
  if (prazo === "") {
    mostrarErro(
      campoPrazo,
      erroPrazo,
      "O prazo de finalização é obrigatório"
    );
    DemandaValido = false;
  }

  // Validação Descrição
  if (descricao === "") {
    mostrarErro(campoDescricao, erroDescricao, "A descrição é obrigatória");
    DemandaValido = false;
  } else if (descricao.length < 5) {
    mostrarErro(
      campoDescricao,
      erroDescricao,
      "A descrição deve possuir mais de 5 caracteres"
    );
    DemandaValido = false;
  }

  // Validação Responsável
  if (responsavel === "") {
    mostrarErro(
      campoResponsavel,
      erroResponsavel,
      "O responsável é obrigatório"
    );
    DemandaValido = false;
  }

  // Validação Prioridade
  if (prioridade === "") {
    mostrarErro(
      campoPrioridade,
      erroPrioridade,
      "A prioridade é obrigatória"
    );
    DemandaValido = false;
  }

  if (!DemandaValido) {
    return;
  }

  const botaoSalvar = Demanda.querySelector("button[type='submit']");
  botaoSalvar.disabled = true;

  try {
    const resposta = await fetch(API + "/demandas/" + demandaId, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        // A API usa este cabeçalho para saber quem está logado.
        "x-usuario-id": String(usuario.id),
      },
      body: JSON.stringify({
        titulo: titulo,
        descricao: descricao,
        tipo: tipoDemanda,
        prioridade: prioridade,
        projetoId: Number(projeto),
        responsavelId: responsavel === "" ? null : Number(responsavel),
        prazo: prazo === "" ? null : prazo,
      }),
    });

    const dados = await resposta.json().catch(function () {
      return {};
    });

    if (!resposta.ok) {
      const detalhes = Array.isArray(dados.detalhes) ? dados.detalhes : [];
      const mensagem =
        dados.erro ||
        dados.mensagem ||
        "Não foi possível salvar as alterações.";

      mostrarErroGeral([mensagem].concat(detalhes).join(" "));
      return;
    }

    alert("Alterações salvas com sucesso!");
  } catch (erro) {
    mostrarErroGeral("Não foi possível conectar à API: " + erro.message);
  } finally {
    botaoSalvar.disabled = false;
  }
});
