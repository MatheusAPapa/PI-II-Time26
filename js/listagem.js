/*Gabriela Tomie Mauri Tajima */

// Verifica se o usuário está logado antes de carregar a listagem
const usuario = exigirLogin();
if (!usuario) {
  throw new Error("Usuário não logado");
}

// Dados de teste 
const dadosProvisorios = [
    { id: 1, titulo: "Corrigir erro no Login", tipo: "Defeito", prioridade: "Crítica", status: "Aberta", projeto: "Portal Web", responsavel: "João Silva", dataCriacao: "10/08/2026", prazoFinalizacao: "15/09/2026" },
    { id: 2, titulo: "Documentação da API", tipo: "Documentação", prioridade: "Baixa", status: "Em andamento", projeto: "API Gateway", responsavel: "Maria Santos", dataCriacao: "08/08/2026", prazoFinalizacao: "22/10/2026" },
    { id: 3, titulo: "Criar relatório de vendas", tipo: "Tarefa", prioridade: "Média", status: "Aberta", projeto: "Dashboard BI", responsavel: "João Silva", dataCriacao: "12/08/2026", prazoFinalizacao: "30/09/2026" },
    { id: 4, titulo: "Ajustar layout do menu", tipo: "Melhoria", prioridade: "Alta", status: "Concluída", projeto: "Portal Web", responsavel: "Ana Souza", dataCriacao: "01/08/2026", prazoFinalizacao: "10/08/2026" },
    { id: 5, titulo: "Configurar banco de dados", tipo: "Tarefa", prioridade: "Crítica", status: "Em andamento", projeto: "API Gateway", responsavel: "Carlos Lima", dataCriacao: "05/08/2026", prazoFinalizacao: "20/08/2026" }
];

// Seleciona os elementos do HTML
const campoBusca = document.querySelector("#campoBusca");
const btnBuscar = document.querySelector("#btnBuscar");
const erroBusca = document.querySelector("#erroBusca");

const selectStatus = document.querySelector("#selectStatus");
const selectResponsavel = document.querySelector("#selectResponsavel");
const btnLimpar = document.querySelector("#btnLimpar");

// Assim que a página abre, busca as demandas
document.addEventListener("DOMContentLoaded", function () {
    carregarDemandas();
});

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

        // Pega a lista de demandas em JSON devolvida pela API
        const demandas = await resposta.json();

        // Chama a função para desenhar na tabela
        montarTabela(demandas);

    } catch (erro) {
        // Se API estiver com problema, carrega dados provisórios 
        let resultado = dadosProvisorios;

        // Aplica o filtro local nos dados provisórios
        if (filtros.busca) {
            resultado = resultado.filter(item => 
                item.titulo.toLowerCase().includes(filtros.busca.toLowerCase()) || 
                String(item.id).includes(filtros.busca)
            );
        }
        if (filtros.status) {
            resultado = resultado.filter(item => item.status === filtros.status);
        }
        if (filtros.responsavel) {
            resultado = resultado.filter(item => item.responsavel === filtros.responsavel);
        }

        montarTabela(resultado);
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

        linha.innerHTML = `
            <td>00${item.id}</td>
            <td>${item.titulo}</td>
            <td>${item.tipo}</td>
            <td>${item.prioridade}</td>
            <td>${item.status}</td>
            <td>${item.projeto}</td>
            <td>${item.responsavel}</td>
            <td>${item.dataCriacao}</td>
            <td>${item.prazoFinalizacao}</td>
            <td>
                <!-- Redireciona para a tela de detalhes -->
                <button class="btn-ver" onclick="window.location.href='detalhesDaDemanda.html?id=${item.id}'">Ver</button>
                <button class="btn-editar" onclick="window.location.href='ed-demanda.html?id=${item.id}'">Editar</button>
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
