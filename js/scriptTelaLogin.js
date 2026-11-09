//Autor: Matheus Augusto Papa Batista

const formulario = document.querySelector("#formLogin");
const caixaLogin = document.querySelector("#caixaLogin")
const tituloLogin = document.querySelector("#caixaLogin h1");
const botaoConteiner = document.querySelector("#botaoConteiner");
//inputs
const inputEmail = document.querySelector("#email");
const inputSenha = document.querySelector("#senha");
//divs de erro
const erroEmail = document.querySelector("#erroEmail");
const erroSenha = document.querySelector("#erroSenha");

//listas para faciliatar validação do formulário
const inputsComErro = [
    inputEmail,
    inputSenha
];

const mensagensDeErro = [
    erroEmail,
    erroSenha
];

//função para adicionar os erros
function mostrarErro(campo, elementoErro, mensagem, cor) {
    //fazendo a div de erro aparecer e adicionando a mensagem de erro
    campo.classList.add("is-invalid");
    elementoErro.classList.add(cor);
    elementoErro.classList.remove("d-none")
    elementoErro.innerText = mensagem;

    //ajustando caixa de login após aparecimento das divs de erros
    caixaLogin.classList.add("h-auto");
    botaoConteiner.classList.add("mb-4");
    tituloLogin.classList.add("mt-4");
}

//função para limpar o erro caso seja consertado 
function limparErros() {
    //limpando os inputs
    inputsComErro.forEach(function (campo) {
        campo.classList.remove("is-invalid");
    });

    //removendo a div de erro
    mensagensDeErro.forEach(function (elementoErro) {
        elementoErro.innerText = "";
        elementoErro.classList.add("d-none");
        elementoErro.classList.remove("alert-danger", "alert-warning");
    });

    //ajustando caixa de login após apagamento dos erros
    caixaLogin.classList.remove("h-auto");
    botaoConteiner.classList.remove("mb-4");
    tituloLogin.classList.remove("mt-4");

}

formulario.addEventListener("submit", function(evento) {
    //impedindo o comportamento padrão do navegador de enviar o formulário sem verificar no js
    evento.preventDefault();
    //reseta os erros da tela
    limparErros();

        //armazenando senha e email
    const email = inputEmail.value.trim();
    const senha = inputSenha.value.trim();

        //variável de controle de envio do formulário
    let formValido = true;

        //validando email
    if(email === "") {
        mostrarErro(inputEmail, erroEmail, "Você deve informar um email!", "alert-warning");
        formValido = false;
    } else if(inputEmail.validity.typeMismatch) {
        mostrarErro(inputEmail, erroEmail, "Informe um email válido", "alert-danger");
        formValido = false;
    }

        //definindo testes da senha
    const possuiMaiucula = /[A-Z]/.test(senha);
    const possuiMinuscula = /[a-z]/.test(senha);
    const possuiNum = /[0-9]/.test(senha);
    const possuiEsp = /#|@|!|_/.test(senha);

        //validando casos de senha
    if (senha === "") {
        mostrarErro(inputSenha, erroSenha, "Você deve informar uma senha!", "alert-warning");
        formValido = false;
    } else if(senha.length < 8) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 8 caracteres!", "alert-danger");
        formValido = false;
    } else if(!possuiMaiucula) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere maiúsculo!", "alert-danger");
        formValido = false;
    } else if(!possuiMinuscula) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere minúsculo!", "alert-danger");
        formValido = false;
    } else if(!possuiNum) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 número!", "alert-danger");
        formValido = false;
    } else if (!possuiEsp) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere especial('#', '@', '_', '!')!", "alert-danger");
        formValido = false;
    }

    // Se o formulário está válido, tenta fazer login na API
    if (formValido) {
        autenticar(email, senha).then(function(sucesso) {
            if (sucesso) {
                // Login feito com sucesso: vai para o dashboard
                window.location.href = "dashboard.html";
            }
        });
    }
});
