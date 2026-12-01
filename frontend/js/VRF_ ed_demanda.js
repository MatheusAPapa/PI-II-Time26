// Luis Gustavo Fortunato Filho
// Só executa depois que GET /sessao confirmou o login.
comSessao(function () {

const usuario = exigirLogin();
if (!usuario) return;

const API_BASE = API_BASE_URL;

// Lê o ID da demanda da URL (?id=X)
const params = new URLSearchParams(window.location.search);
const demandaId = params.get("id");

const Demanda = document.querySelector("#corpoDemanda");

const campoProjeto = document.querySelector("#projeto");
const campoTipoDaDemanda = document.querySelector("#tipoDemanda");
const campoTitulo = document.querySelector("#titulo");
const campoDataCriacao = document.querySelector("#dataCriacao");
const campoPrazo = document.querySelector("#prazo");
const campoDescricao = document.querySelector("#descricao");
const campoResponsavel = document.querySelector("#responsavel");
const campoPrioridade = document.querySelector("#prioridade");
const btnStatus = document.getElementById("statusDemanda");

const erroProjeto = document.querySelector("#erroProjeto");
const erroTipoDaDemanda = document.querySelector("#erroTipoDemanda");
const erroTitulo = document.querySelector("#erroTitulo");
const erroDataCriacao = document.querySelector("#erroDataCriacao");
const erroPrazo = document.querySelector("#erroPrazo");
const erroDescricao = document.querySelector("#erroDescricao");
const erroResponsavel = document.querySelector("#erroResponsavel");
const erroPrioridade = document.querySelector("#erroPrioridade");

const camposComErro = [
campoProjeto,
campoTipoDaDemanda,
campoTitulo,
campoDataCriacao,
campoPrazo,
campoDescricao,
campoResponsavel,
campoPrioridade
];

const mensagensDeErro = [
erroProjeto,
erroTipoDaDemanda,
erroTitulo,
erroDataCriacao,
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

// Se for Membro da Equipe, só pode alterar o status (todos os outros campos desabilitados)
if (usuario.perfil === "Membro da Equipe") {
  document.querySelectorAll("#corpoDemanda input, #corpoDemanda select, #corpoDemanda textarea").forEach((el) => {
    if (el.id !== "statusDemanda") el.disabled = true;
  });
  const btnCancelar = document.querySelector(".cancelarDemanda");
  if (btnCancelar) btnCancelar.style.display = "none";
}

// Carrega projetos para o select
async function carregarProjetos() {
  try {
    const resposta = await fetch(`${API_BASE}/projetos`, {
      headers: headersApi(),
      credentials: "same-origin",
    });
    if (!resposta.ok) {
      campoProjeto.innerHTML = '<option value="">Erro ao carregar projetos</option>';
      return;
    }
    const projetos = await resposta.json();
    campoProjeto.innerHTML = '<option value="">Selecione um projeto</option>';
    projetos.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.nome;
      campoProjeto.appendChild(opt);
    });
  } catch (erro) {
    console.error("Erro ao carregar projetos:", erro);
    campoProjeto.innerHTML = '<option value="">Erro ao carregar projetos</option>';
  }
}

// Carrega responsáveis para o select
async function carregarResponsaveis() {
  try {
    const resposta = await fetch(`${API_BASE}/usuarios`, {
      headers: headersApi(),
      credentials: "same-origin",
    });
    if (!resposta.ok) {
      campoResponsavel.innerHTML = '<option value="">Erro ao carregar responsáveis</option>';
      return;
    }
    const usuarios = await resposta.json();
    campoResponsavel.innerHTML = '<option value="">Selecione o responsável</option>';
    usuarios.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u.id;
      opt.textContent = u.nome;
      campoResponsavel.appendChild(opt);
    });
  } catch (erro) {
    console.error("Erro ao carregar responsáveis:", erro);
    campoResponsavel.innerHTML = '<option value="">Erro ao carregar responsáveis</option>';
  }
}

// Busca os dados atuais da demanda para preencher o formulário
async function carregarDemanda() {
  try {
    const resposta = await fetch(`${API_BASE}/demandas/${demandaId}`, {
      headers: headersApi(),
      credentials: "same-origin",
    });
    if (!resposta.ok) {
      document.getElementById("mensagemBloqueioEdicao").style.display = "block";
      document.getElementById("corpoDemanda").style.display = "none";
      document.querySelector("#rodapeDemanda").style.display = "none";
      return;
    }
    const d = await resposta.json();
    // Suporte a nomes de campo em maiúsculas (Oracle) e minúsculas (memória)
    const campo = (maiusculo, minusculo) => d[maiusculo] !== undefined ? d[maiusculo] : d[minusculo];

    campoTitulo.value = campo('TITULO', 'titulo') || "";
    campoDescricao.value = campo('DESCRICAO', 'descricao') || "";
    campoProjeto.value = campo('PROJETO_ID', 'projetoId') || "";
    campoTipoDaDemanda.value = campo('TIPO', 'tipo') || "";
    campoPrioridade.value = campo('PRIORIDADE', 'prioridade') || "";
    campoPrazo.value = campo('PRAZO', 'prazo') ? String(campo('PRAZO', 'prazo')).split("T")[0] : "";
    const dataCriacao = campo('DATA_CRIACAO', 'dataCriacao');
    campoDataCriacao.value = dataCriacao ? String(dataCriacao).split("T")[0] : "";
    campoResponsavel.value = campo('RESPONSAVEL_ID', 'responsavelId') || "";
    if (btnStatus) btnStatus.value = campo('STATUS', 'status') || "";
  } catch (erro) {
    console.error("Erro ao carregar demanda:", erro);
  }
}

// Carrega projetos e responsáveis primeiro, depois a demanda
async function inicializarEdicao() {
  await carregarProjetos();
  await carregarResponsaveis();
  await carregarDemanda();
}

inicializarEdicao();

// Botão Fechar: volta para a listagem
const btnFechar = document.querySelector(".fechar");
if (btnFechar) {
  btnFechar.addEventListener("click", () => {
    window.location.href = "listagem.html";
  });
}

// Botão Cancelar demanda: Membro não pode cancelar (somente Admin e Líder)
const btnCancelar = document.querySelector(".cancelarDemanda");
if (btnCancelar) {
  if (usuario.perfil === "Membro da Equipe") {
    btnCancelar.style.display = "none";
  } else {
    btnCancelar.addEventListener("click", async () => {
      if (!confirm("Tem certeza que deseja cancelar esta demanda?")) return;
      try {
        const resposta = await fetch(`${API_BASE}/demandas/${demandaId}/cancelar`, {
          method: "PATCH",
          headers: headersApi(),
        credentials: "same-origin",
        });
        if (resposta.ok) {
          alert("Demanda cancelada com sucesso!");
          window.location.href = "listagem.html";
        } else {
          const erro = await resposta.json().catch(() => ({}));
          alert("Erro ao cancelar: " + (erro.erro || erro.mensagem || `Status ${resposta.status}`));
        }
      } catch (erro) {
        alert("Não foi possível conectar ao servidor.");
      }
    });
  }
}

Demanda.addEventListener("submit", function (event) {

event.preventDefault();
limparErros();

const projeto = campoProjeto.value;
const tipoDemanda = campoTipoDaDemanda.value;
const titulo = campoTitulo.value.trim();
const prazo = campoPrazo.value;
const descricao = campoDescricao.value.trim();
const responsavel = campoResponsavel.value;
const prioridade = campoPrioridade.value;

// Se for Membro, só pode enviar o campo status
let corpo;
if (usuario.perfil === "Membro da Equipe") {
  corpo = {
    status: btnStatus ? btnStatus.value.trim() : "",
  };
} else {
  corpo = {
    titulo,
    descricao,
    tipo: tipoDemanda,
    prioridade,
    projetoId: projeto ? Number(projeto) : undefined,
    responsavelId: responsavel ? Number(responsavel) : null,
    prazo: prazo || null,
    status: btnStatus ? btnStatus.value.trim() : undefined,
  };
}

// Remove chaves com valor undefined para não enviar null indesejado
Object.keys(corpo).forEach((key) => corpo[key] === undefined && delete corpo[key]);

fetch(`${API_BASE}/demandas/${demandaId}`, {
    method: "PUT",
    headers: headersApi(),
      credentials: "same-origin",
    body: JSON.stringify(corpo),
})
    .then(async (resposta) => {
        if (resposta.ok) {
            const dados = await resposta.json();
            alert("Alterações salvas com sucesso!");
            window.location.href = "listagem.html";
        } else {
            const erro = await resposta.json().catch(() => ({}));
            alert("Erro ao editar demanda: " + (erro.erro || erro.mensagem || `Status ${resposta.status}`));
        }
    })
    .catch((erro) => {
        console.error("Erro ao editar demanda:", erro);
        alert("Não foi possível conectar ao servidor. Verifique se a API está em execução.");
    });

});

});
