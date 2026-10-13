/*Gabriela Tomie Mauri Tajima */

// Lista de demandas 
const listaDeDemandas = [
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

// Assim que a página abre, mostra todas as demandas na tabela
document.addEventListener("DOMContentLoaded", function () {
    montarTabela(listaDeDemandas);
});

// Função para linhas na tabela HTML
function montarTabela(dados) {
    const corpoTabela = document.querySelector("tbody");
    if (!corpoTabela) return;

    corpoTabela.innerHTML = ""; // Limpa a tabela

    if (dados.length === 0) {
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
                <button class="btn-ver">Ver</button>
                <button class="btn-editar">Editar</button>
            </td>
        `;
        corpoTabela.appendChild(linha);
    }
}

// Botão buscar / filtrar
btnBuscar.addEventListener("click", function () {
    
    // Limpar mensagens antigas de erro
    erroBusca.innerText = "";

    const textoDigitado = campoBusca.value.trim().toLowerCase();
    const statusEscolhido = selectStatus.value;
    const responsavelEscolhido = selectResponsavel.value;

    // Verifica oq a pessoa digitou
    if (textoDigitado !== "" && textoDigitado.length < 3) {
        erroBusca.innerText = "A busca deve ter pelo menos 3 caracteres.";
        return; 
    }

    // Filtra a lista com base no que foi preenchido 
    let listaFiltrada = [];

    for (let i = 0; i < listaDeDemandas.length; i++) {
        let item = listaDeDemandas[i];

        // Se o campo de texto estiver vazio, aceita tudo. Se tiver texto, confere se o título ou id batem.
        let combinaTexto = textoDigitado === "" || item.titulo.toLowerCase().includes(textoDigitado) || String(item.id).includes(textoDigitado);
        
        // Se o select de status estiver vazio, aceita tudo. Se tiver escolhido, confere se bate exatamente.
        let combinaStatus = statusEscolhido === "" || item.status === statusEscolhido;
        
        // Se o select de responsável estiver vazio, aceita tudo. Se tiver escolhido, confere se bate.
        let combinaResponsavel = responsavelEscolhido === "" || item.responsavel === responsavelEscolhido;

        // Se passar em todas as condições ativas, guarda na lista
        if (combinaTexto && combinaStatus && combinaResponsavel) {
            listaFiltrada.push(item);
        }
    }

    // Mostra na tela apenas os itens filtrados
    montarTabela(listaFiltrada);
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

    // Devolve todas as demandas para a tabela
    montarTabela(listaDeDemandas);
});
