//Matheus Augusto Papa Batista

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
function mostrarErro(campo, elementoErro, mensagem) {
    elementoErro.innerText = mensagem;
}

//função para limpar o erro caso seja consertado 
function limparErros() {
    mensagensDeErro.forEach(function (elementoErro) {
        elementoErro.innerText = "";
    });
}

formulario.addEventListener("submit", function(evento) {
    evento.preventDefault();
    limparErros();

    const email = inputEmail.value.trim();
    const senha = inputSenha.value.trim();

    let formValido = true;

    if(email === "") {
        mostrarErro(inputEmail, erroEmail, "Você deve informar um email!");
        formValido = false;
    } else if(inputEmail.validity.typeMismatch) {
        mostrarErro(inputEmail, erroEmail, "Informe um email válido");
        formValido = false;
    }

    const possuiMaiucula = /[A-Z]/.test(senha);
    const possuiMinuscula = /[a-z]/.test(senha);
    const possuiNum = /[0-9]/.test(senha);
    const possuiEsp = /#|@|!|_/.test(senha);

    if (senha === "") {
        mostrarErro(inputSenha, erroSenha, "Você deve informar uma senha!");
        formValido = false;
    } else if(senha.length < 8) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 8 caracteres!");
        formValido = false;
    } else if(!possuiMaiucula) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere maiúsculo!");
        formValido = false;
    } else if(!possuiMinuscula) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere minúsculo!");
        formValido = false;
    } else if(!possuiNum) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 número!");
        formValido = false;
    } else if (!possuiEsp) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere especial('#', '@', '_', '!')!");
        formValido = false;
    }

    if (formValido) {
        autenticar(email, senha).then(function(sucesso) {
            if (sucesso) {
                window.location.href = "dashboard.html";
            }
        });
    }
});
