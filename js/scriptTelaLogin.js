// Autor: Matheus Augusto Papa Batista
// Responsável por: validar o formulário de login e enviar os dados para a API de autenticação

const formulario = document.querySelector("#formLogin");
const caixaLogin = document.querySelector("#caixaLogin");
const tituloLogin = document.querySelector("#caixaLogin h1");
const botaoConteiner = document.querySelector("#botaoConteiner");

// Inputs do formulário de login
const inputEmail = document.querySelector("#email");
const inputSenha = document.querySelector("#senha");

// Divs onde as mensagens de erro são exibidas
const erroEmail = document.querySelector("#erroEmail");
const erroSenha = document.querySelector("#erroSenha");

// Listas usadas para facilitar a validação dos campos
const inputsComErro = [
    inputEmail,
    inputSenha
];

const mensagensDeErro = [
    erroEmail,
    erroSenha
];

// Exibe a mensagem de erro no campo e ajusta o layout da caixa de login
function mostrarErro(campo, elementoErro, mensagem, cor) {
    campo.classList.add("is-invalid");
    elementoErro.classList.add(cor);
    elementoErro.classList.remove("d-none");
    elementoErro.innerText = mensagem;

    caixaLogin.classList.add("h-auto");
    botaoConteiner.classList.add("mb-4");
    tituloLogin.classList.add("mt-4");
}

// Limpa as mensagens de erro e restaura o layout original da caixa
function limparErros() {
    inputsComErro.forEach(function (campo) {
        campo.classList.remove("is-invalid");
    });

    mensagensDeErro.forEach(function (elementoErro) {
        elementoErro.innerText = "";
        elementoErro.classList.add("d-none");
        elementoErro.classList.remove("alert-danger", "alert-warning");
    });

    caixaLogin.classList.remove("h-auto");
    botaoConteiner.classList.remove("mb-4");
    tituloLogin.classList.remove("mt-4");
}

// Evento de envio do formulário: valida os campos e tenta autenticar na API
formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    limparErros();

    const email = inputEmail.value.trim();
    const senha = inputSenha.value.trim();
    let formValido = true;

    // Validação do campo e-mail
    if (email === "") {
        mostrarErro(inputEmail, erroEmail, "Você deve informar um email!", "alert-warning");
        formValido = false;
    } else if (inputEmail.validity.typeMismatch) {
        mostrarErro(inputEmail, erroEmail, "Informe um email válido", "alert-danger");
        formValido = false;
    }

    // Testes de complexidade da senha
    const possuiMaiucula = /[A-Z]/.test(senha);
    const possuiMinuscula = /[a-z]/.test(senha);
    const possuiNum = /[0-9]/.test(senha);
    const possuiEsp = /#|@|!|_/.test(senha);

    // Validação dos requisitos da senha
    if (senha === "") {
        mostrarErro(inputSenha, erroSenha, "Você deve informar uma senha!", "alert-warning");
        formValido = false;
    } else if (senha.length < 8) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 8 caracteres!", "alert-danger");
        formValido = false;
    } else if (!possuiMaiucula) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere maiúsculo!", "alert-danger");
        formValido = false;
    } else if (!possuiMinuscula) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere minúsculo!", "alert-danger");
        formValido = false;
    } else if (!possuiNum) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 número!", "alert-danger");
        formValido = false;
    } else if (!possuiEsp) {
        mostrarErro(inputSenha, erroSenha, "A senha deve conter pelo menos 1 caractere especial('#', '@', '_', '!')!", "alert-danger");
        formValido = false;
    }

    // Se o formulário está válido, chama a função de autenticação (definida em auth.js)
    if (formValido) {
        autenticar(email, senha).then(function (sucesso) {
            if (sucesso) {
                // Login feito com sucesso: redireciona para o dashboard
                window.location.href = "dashboard.html";
            }
        });
    }
});
