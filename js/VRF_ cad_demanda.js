// Luis Gustavo Fortunato Filho
// Verifica se o usuário está logado antes de permitir cadastro de demanda
const usuario = exigirLogin();
if (!usuario) {
  throw new Error("Usuário não logado");
}

// Somente Administrador e Líder de Projeto podem cadastrar demandas
if (!podeCadastrarDemanda()) {
  alert("Você não tem permissão para cadastrar demandas.");
  window.location.href = "dashboard.html";
  throw new Error("Permissão negada");
}

const API_BASE = "http://localhost:3000";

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

// Validação de formato e consistência da data do prazo (AAAA-MM-DD)
function prazoValido(texto) {
    if (typeof texto !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const [ano, mes, dia] = texto.split("-").map(Number);
    const data = new Date(ano, mes - 1, dia);
    return data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia;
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

// Validação Prioridade
if (prioridade === "") {
    mostrarErro(
        campoPrioridade,
        erroPrioridade,
        "A prioridade é obrigatória"
    );
    DemandaValido = false;
}

// Validação Prazo (formato e consistência da data)
if (prazo !== "" && !prazoValido(prazo)) {
    mostrarErro(
        campoPrazo,
        erroPrazo,
        "O prazo deve estar no formato AAAA-MM-DD e ser uma data válida."
    );
    DemandaValido = false;
}

if (DemandaValido) {
    // Envia para a API com o cabeçalho de autenticação
    const corpo = {
        titulo,
        descricao,
        tipo: tipoDemanda,
        prioridade,
        projetoId: Number(projeto),
        responsavelId: responsavel ? Number(responsavel) : null,
        prazo: prazo || null,
    };

    fetch(`${API_BASE}/demandas`, {
        method: "POST",
        headers: headersApi(),
        body: JSON.stringify(corpo),
    })
        .then(async (resposta) => {
            if (resposta.ok) {
                const dados = await resposta.json();
                alert("Demanda cadastrada com sucesso!");
                Demanda.reset();
                if (document.getElementById("criarOutra").checked) {
                    // permanece na mesma tela
                } else {
                    window.location.href = "listagem.html";
                }
            } else {
                const erro = await resposta.json().catch(() => ({}));
                alert("Erro ao cadastrar demanda: " + (erro.erro || erro.mensagem || `Status ${resposta.status}`));
            }
        })
        .catch((erro) => {
            console.error("Erro ao cadastrar demanda:", erro);
            alert("Não foi possível conectar ao servidor. Verifique se a API está em execução.");
        });
    }
});
