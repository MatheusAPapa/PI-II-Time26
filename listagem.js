/*Gabriela Tomie Mauri Tajima */

// Seleciona os elementos do HTML
const campoBusca = document.querySelector("#campoBusca");
const btnBuscar = document.querySelector("#btnBuscar");
const erroBusca = document.querySelector("#erroBusca");

const selectStatus = document.querySelector("#selectStatus");
const selectResponsavel = document.querySelector("#selectResponsavel");
const btnLimpar = document.querySelector("#btnLimpar");

// Botão buscar 
btnBuscar.addEventListener("click", function () {
    
    // Limpar mensagens antigas de erro
    erroBusca.innerText = "";

    // Deixa o texto digitado pelo usuario certo para busca
    const textoDigitado = campoBusca.value.trim();

    // Buscar vazio
    if (textoDigitado === "") {
        // AMensagem de erro
        erroBusca.innerText = "Por favor, digite um titulo ou ID para buscar.";
        return; 
    }

    // Verifica se tem pelo menos 3 caracteres
    if (textoDigitado.length < 3) {
        // Mostra mensagem em relação a quantidade de caracteres
        erroBusca.innerText = "A busca deve ter pelo menos 3 caracteres.";
        return; 
    }

    // Junta as informações caso não tenha nenhum erro
    const dadosBusca = {
        termo: textoDigitado,
        statusSelecionado: selectStatus.value,
        responsavelSelecionado: selectResponsavel.value
    };

    // Pega as informações e deixa mais facil de ler
    const jsonDados = JSON.stringify(dadosBusca, null, 2);

    // Confirma os dados caso não tenha erro
    console.log("Busca validada com sucesso!");
    console.log(jsonDados);
});
// Botão de limpar filtro
btnLimpar.addEventListener("click", function () {
    
    // Esvazia o campo de texto
    campoBusca.value = "";
    
    // Volta as caixas de filtro para normal
    selectStatus.value = "";
    selectResponsavel.value = "";
    
    // Apaga a mensagem de erro
    erroBusca.innerText = "";

    // Ação de limpar foi concluida
    console.log("Todos os filtros foram limpos!");
});
