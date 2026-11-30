//Daniel de Castro
// CAMPOS DE TEXTO
const camposTexto=document.querySelectorAll('input[type="text"]');
const campoTitulo=camposTexto[0];
const campoDescricao=camposTexto[1];

// GRUPOS DE BOTÕES
const grupos=document.querySelectorAll(".grupobotoes");
const grupoTipo=grupos[0];
const grupoPrioridade=grupos[1];

// BOTÃO CADASTRAR
const botoes=document.querySelectorAll("button");
const botaoCadastrar=document.querySelector("#botaoCadastrar");

// CRIANDO AS MENSAGENS DE ERRO
const erroTitulo=document.createElement("p");
const erroTipo=document.createElement("p");
const erroPrioridade=document.createElement("p");
const erroDescricao=document.createElement("p");

erroTitulo.classList.add("mensagem-erro");
erroTipo.classList.add("mensagem-erro");
erroPrioridade.classList.add("mensagem-erro");
erroDescricao.classList.add("mensagem-erro");
campoTitulo.after(erroTitulo);
grupoTipo.after(erroTipo);
grupoPrioridade.after(erroPrioridade);
campoDescricao.after(erroDescricao);

// FUNÇÃO PARA MOSTRAR ERRO
function mostrarErro(campo,elementoErro, mensagem) {
    campo.classList.add("is-invalid");
    elementoErro.innerText=mensagem;
}
// FUNÇÃO PARA LIMPAR OS ERROS
function limparErros() {
    campoTitulo.classList.remove("is-invalid");
    campoDescricao.classList.remove("is-invalid");
    erroTitulo.innerText="";
    erroTipo.innerText="";
    erroPrioridade.innerText="";
    erroDescricao.innerText="";
}
// QUANDO CLICAR EM CADASTRAR
botaoCadastrar.addEventListener("click", function() {
    limparErros();
    const titulo=campoTitulo.value.trim();
    const descricao=campoDescricao.value.trim();
    const tipo=document.querySelector('input[name="tipo"]:checked');
    const prioridade=document.querySelector('input[name="prioridade"]:checked');
    let formValido=true;

    // VALIDAR TÍTULO
    if (titulo==="") {
        mostrarErro(
            campoTitulo,
            erroTitulo,
            "O título é obrigatório"
        );
        formValido=false;

    } else if (titulo.length<5) {
        mostrarErro(
            campoTitulo,
            erroTitulo,
            "O título deve possuir no mínimo 5 caracteres"
        );
        formValido=false;

    } else if (titulo.length>200) {
        mostrarErro(
            campoTitulo,
            erroTitulo,
            "O título deve possuir no máximo 200 caracteres"
        );
        formValido=false;
    }
    // VALIDAR TIPO DE DEMANDA
    if (tipo===null) {
        erroTipo.innerText="Selecione um tipo de demanda";
        formValido=false;
    }
    // VALIDAR PRIORIDADE
    if (prioridade===null) {
        erroPrioridade.innerText="Selecione uma prioridade";
        formValido=false;
    }
    // VALIDAR DESCRIÇÃO
    if (descricao==="") {
        mostrarErro(
            campoDescricao,
            erroDescricao,
            "A descrição é obrigatória"
        );
        formValido=false;

    } else if (descricao.length<10) {
        mostrarErro(
            campoDescricao,
            erroDescricao,
            "A descrição deve possuir no mínimo 10 caracteres"
        );
        formValido=false;

    } else if (descricao.length>500) {
        mostrarErro(
            campoDescricao,
            erroDescricao,
            "A descrição deve possuir no máximo 500 caracteres"
        );
        formValido=false;
    }
    // SE NAO TIVER ERRO
    if (formValido===true) {
        alert("Demanda cadastrada com sucesso!");
    }
});