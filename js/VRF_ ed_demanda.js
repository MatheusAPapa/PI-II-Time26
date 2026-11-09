// Verifica se o usuário está logado antes de permitir edição de demanda
const usuario = exigirLogin();
if (!usuario) {
  throw new Error("Usuário não logado");
}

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

const camposComErro = [
campoProjeto,
campoTipoDaDemanda,
campoTitulo,
campoDataInicio,
campoPrazo,
campoDescricao,
campoResponsavel,
campoPrioridade
];

const mensagensDeErro = [
erroProjeto,
erroTipoDaDemanda,
erroTitulo,
erroDataInicio,
erroPrazo,
erroDescricao,
erroResponsavel,
erroPrioridade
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

Demanda.addEventListener("submit", function (event) {


event.preventDefault();
limparErros();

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
    mostrarErro(
        campoProjeto,
        erroProjeto,
        "O projeto é obrigatório"
    );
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
    mostrarErro(
        campoTitulo,
        erroTitulo,
        "O título é obrigatório"
    );
    DemandaValido = false;
}
else if (titulo.length < 2) {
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
    mostrarErro(
        campoDescricao,
        erroDescricao,
        "A descrição é obrigatória"
    );
    DemandaValido = false;
}
else if (descricao.length < 5) {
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

// Se tudo estiver correto
if (DemandaValido) {
    alert("Alterações salvas com sucesso!");
}


});
