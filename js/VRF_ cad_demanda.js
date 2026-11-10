// Luis Gustavo Fortunato Filho
//
// Integração da tela de Cadastro de Demanda com a API (Aluno 4 - Reunião 5).
// O que este arquivo faz:
//   - carrega os projetos de GET /projetos e os responsáveis de GET /usuarios;
//   - preenche os selects com os dados vindos do banco (não mais fixos no HTML);
//   - envia a nova demanda para POST /demandas, informando o usuário logado;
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

const erroProjeto = document.querySelector("#erroProjeto");
const erroTipoDaDemanda = document.querySelector("#erroTipoDemanda");
const erroTitulo = document.querySelector("#erroTitulo");
const erroDataInicio = document.querySelector("#erroDatai");
const erroPrazo = document.querySelector("#erroPrazo");
const erroDescricao = document.querySelector("#erroDescricao");
const erroResponsavel = document.querySelector("#erroResponsavel");
const erroPrioridade = document.querySelector("#erroPrioridade");

// Área usada para mensagens gerais da API (400, 401, 403, 500).
const erroGeral = document.querySelector("#erroGeral");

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
// value recebe o id (número) e o texto visível recebe o nome.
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

// O script está com defer, então o HTML já foi carregado quando chega aqui.
carregarProjetos();
carregarResponsaveis();

// Botão "Cancelar": volta para a página anterior.
const botaoCancelar = document.querySelector(".cancelar");
if (botaoCancelar) {
  botaoCancelar.addEventListener("click", function () {
    window.history.back();
  });
}

Demanda.addEventListener("submit", async function (event) {
  event.preventDefault();
  limparErros();
  limparErroGeral();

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

  // Se houver erro local, não chama a API.
  if (!DemandaValido) {
    return;
  }

  // Desabilita o botão enquanto a requisição está em andamento,
  // evitando cadastrar a mesma demanda duas vezes.
  const botaoCriar = Demanda.querySelector("button[type='submit']");
  botaoCriar.disabled = true;

  try {
    const resposta = await fetch(API + "/demandas", {
      method: "POST",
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
        // O prazo só vai como texto AAAA-MM-DD ou null.
        prazo: prazo === "" ? null : prazo,
      }),
    });

    // Lê a resposta da API (mesmo quando é erro).
    const dados = await resposta.json().catch(function () {
      return {};
    });

    if (!resposta.ok) {
      // 400 -> dados.detalhes traz a lista de erros de validação.
      const detalhes = Array.isArray(dados.detalhes) ? dados.detalhes : [];
      const mensagem =
        dados.erro ||
        dados.mensagem ||
        "Não foi possível cadastrar a demanda.";

      mostrarErroGeral([mensagem].concat(detalhes).join(" "));
      return;
    }

    alert("Demanda cadastrada com sucesso!");
    Demanda.reset();
  } catch (erro) {
    // Erro de rede: servidor desligado, porta errada etc.
    mostrarErroGeral("Não foi possível conectar à API: " + erro.message);
  } finally {
    botaoCriar.disabled = false;
  }
});
