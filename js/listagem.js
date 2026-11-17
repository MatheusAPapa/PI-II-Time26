/*Gabriela Tomie Mauri Tajima */

// Verifica se o usuário está logado antes de carregar a listagem
const usuario = exigirLogin();
if (!usuario) {
  throw new Error("Usuário não logado");
}

// Seleciona os elementos do HTML
const campoBusca = document.querySelector("#campoBusca");
const btnBuscar = document.querySelector("#btnBuscar");
const erroBusca = document.querySelector("#erroBusca");
const btnNovaDemanda = document.querySelector("#btnNovaDemanda");

// Oculta o botão de nova demanda se o usuário não for Admin ou Líder
if (!podeCadastrarDemanda()) {
  btnNovaDemanda.style.display = "none";
}

const selectStatus = document.querySelector("#selectStatus");
const selectResponsavel = document.querySelector("#selectResponsavel");
const btnLimpar = document.querySelector("#btnLimpar");

// Assim que a página abre, busca as demandas e os responsáveis
document.addEventListener("DOMContentLoaded", function () {
    carregarDemandas();
    carregarResponsaveis();
});

// Carrega os usuários para o select de filtro de responsável
async function carregarResponsaveis() {
    try {
        const resposta = await fetch("http://localhost:3000/usuarios", {
            headers: headersApi(),
        });
        if (!resposta.ok) return;
        const usuarios = await resposta.json();
        usuarios.forEach((u) => {
            const opt = document.createElement("option");
            opt.value = u.nome;
            opt.textContent = u.nome;
            selectResponsavel.appendChild(opt);
        });
    } catch (erro) {
        console.error("Erro ao carregar responsáveis:", erro);
    }
}

// Busca a lista de demanda do servidor
async function carregarDemandas(filtros = {}) {
    try {
        erroBusca.innerText = ""; // Limpa erros anteriores

        // Converte o objeto de filtros em texto para enviar na URL
        const params = new URLSearchParams(filtros).toString();
        
        // Faz a chamada HTTP GET para a API, enviando o ID do usuário logado
        const resposta = await fetch(`http://localhost:3000/demandas?${params}`, {
            headers: {
                "x-usuario-id": usuario ? usuario.id : ""
            }
        });

        // Trata erros de status HTTP retornados pela API 
        if (!resposta.ok) {
            const erroData = await resposta.json().catch(() => ({}));
            throw new Error(erroData.mensagem || `Erro na API: status ${resposta.status}`);
        }

        // Pega a lista de demandas em JSON devolvida pela API (formato: { quantidade, demandas: [] })
        const dados = await resposta.json();
        const listaDemandas = dados.demandas || dados;

        // Chama a função para desenhar na tabela
        montarTabela(listaDemandas);

    } catch (erro) {
        // Se API estiver com problema, exibe erro ao usuário
        erroBusca.innerText = "Não foi possível conectar ao servidor. Verifique se a API está em execução.";
        corpoTabela.innerHTML = `<tr><td colspan="10" style="text-align: center;">Erro ao carregar demandas.</td></tr>`;
    }
}

// Função para linhas na tabela HTML
function montarTabela(dados) {
    const corpoTabela = document.querySelector("tbody");
    if (!corpoTabela) return;

    corpoTabela.innerHTML = ""; // Limpa a tabela

    if (!dados || dados.length === 0) {
        corpoTabela.innerHTML = `<tr><td colspan="10" style="text-align: center;">Nenhuma demanda encontrada.</td></tr>`;
        return;
    }

    for (let i = 0; i < dados.length; i++) {
        let item = dados[i];
        let linha = document.createElement("tr");

        // Verifica se o usuário pode editar esta demanda
        const podeEditar = podeEditarDemanda(item.responsavelId);

        let botoesAcao = `
            <button class="btn-ver" onclick="window.location.href='detalhesDaDemanda.html?id=${item.id}'">Ver</button>
        `;
        if (podeEditar) {
            botoesAcao += `<button class="btn-editar" onclick="window.location.href='ed-demanda.html?id=${item.id}'">Editar</button>`;
        }

        linha.innerHTML = `
            <td>00${item.id}</td>
            <td>${item.titulo}</td>
            <td>${item.tipo}</td>
            <td>${item.prioridade}</td>
            <td>${item.status}</td>
            <td>${item.projeto}</td>
            <td>${item.responsavel}</td>
            <td>${item.dataCriacao}</td>
            <td>${item.prazo}</td>
            <td>
                ${botoesAcao}
            </td>
        `;
        corpoTabela.appendChild(linha);
    }
}

// Botão buscar / filtrar
btnBuscar.addEventListener("click", function () {
    
    // Limpar mensagens antigas de erro
    erroBusca.innerText = "";

    const textoDigitado = campoBusca.value.trim();
    const statusEscolhido = selectStatus.value;
    const responsavelEscolhido = selectResponsavel.value;

    // Verifica oq a pessoa digitou
    if (textoDigitado !== "" && textoDigitado.length < 3) {
        erroBusca.innerText = "A busca deve ter pelo menos 3 caracteres.";
        return; 
    }

    const filtros = {};
    if (textoDigitado) filtros.busca = textoDigitado;
    if (statusEscolhido) filtros.status = statusEscolhido;
    if (responsavelEscolhido) filtros.responsavel = responsavelEscolhido;

    // Recarrega a tabela buscando os dados filtrados
    carregarDemandas(filtros);
});

// Botão de limpar filtro
btnLimpar.addEventListener("click", function () {
    
    // Esvazia o campo de texto
    campoBusca.value = "";
    
    // Volta as caixas de filtro para o padrão
    selectStatus.value = "";
    selectResponsavel.value = "";
    
    // Apaga a mensagem de erro
    erroBusca.innerText = "";

    // Chama para trazer todas as demandas
    carregarDemandas();
});
