// Rafael Salazar Ahumada Comitre

// GUARDA os dados do usuário no sessionStorage do navegador para que, ao navegar entre telas, o sistema saiba quem é e qual perfil ele tem.

// Endpoint da API de login
const API_LOGIN = "http://localhost:3000/login";

// Chave usada para guardar o usuário no sessionStorage
const CHAVE_USUARIO = "usuarioLogado";

// Chama a API de login. Se der certo, salva o usuário no sessionStorage e retorna true. Se der erro, mostra a mensagem na tela.
async function autenticar(email, senha) {
  try {
    // Envia email e senha para a API
    const resposta = await fetch(API_LOGIN, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });

    // Se a resposta não for OK (ex: 401 senha errada), lança erro
    if (!resposta.ok) {
      const erro = await resposta.json();
      throw new Error(erro.erro || "Email ou senha inválidos");
    }

    // Pega os dados do usuário retornados pela API
    const usuario = await resposta.json();

    // Guarda o usuário no sessionStorage (soma enquanto a aba estiver aberta)
    sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));

    return true;
  } catch (erro) {
    // Mostra o erro na tela de login
    const erroSenha = document.getElementById("erroSenha");
    if (erroSenha) {
      erroSenha.textContent = erro.message;
    }
    return false;
  }
}

// Checa se tem usuário logado no sessionStorage.
// Se não tiver, redireciona para telaLogin.html.
// Se tiver, retorna os dados do usuário.
function exigirLogin() {
  // Pega o usuário salvo no sessionStorage
  const usuarioSalvo = sessionStorage.getItem(CHAVE_USUARIO);

  // Se não houver usuário salvo, manda para a tela de login
  if (!usuarioSalvo) {
    window.location.href = "telaLogin.html";
    return null;
  }

  // Converte o texto de volta para objeto e retorna
  return JSON.parse(usuarioSalvo);
}


// Além de exigir login, verifica se o perfil do usuário permite aquela ação. Se não permitir, mostra aviso e bloqueia. Útil para botões que nem todo mundo deve usar.
function exigirPerfil(perfilAceito) {
  const usuario = exigirLogin();

  // Se não tem login, já parou aqui (exigirLogin redireciona)
  if (!usuario) return false;

  // Se o perfil do usuário não é o perfil exigido, bloqueia
  if (usuario.perfil !== perfilAceito) {
    alert("Você não tem permissão para fazer isso.");
    return false;
  }

  return true;
}

// Limpa o sessionStorage e volta para a tela de login.
function deslogar() {
  sessionStorage.removeItem(CHAVE_USUARIO);
  window.location.href = "telaLogin.html";
}

// Retorna os dados do usuário logado, sem redirecionar.
// Útil para mostrar o nome do usuário no canto da tela.
function obterUsuarioLogado() {
  const usuarioSalvo = sessionStorage.getItem(CHAVE_USUARIO);
  if (!usuarioSalvo) return null;
  return JSON.parse(usuarioSalvo);
}

// Retorna true se o usuário logado for Administrador ou Líder de Projeto.
// Esses são os únicos perfis que podem criar/cadastrar demandas.
function podeCadastrarDemanda() {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  return usuario.perfil === "Administrador" || usuario.perfil === "Líder de Projeto";
}

// Retorna true se o usuário pode editar a demanda informada.
//   - Membro da Equipe: só se for o responsável (responsavelId === usuario.id)
//   - Líder de Projeto: sempre (segue a regra de projeto vinculado no backend)
//   - Administrador: sempre
function podeEditarDemanda(responsavelId) {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  if (usuario.perfil === "Administrador") return true;
  if (usuario.perfil === "Líder de Projeto") return true;
  if (usuario.perfil === "Membro da Equipe") {
    return responsavelId != null && responsavelId !== "" && Number(responsavelId) === usuario.id;
  }
  return false;
}

// Retorna true se o usuário pode cancelar demandas.
//   - Apenas Administrador e Líder de Projeto.
function podeCancelarDemanda() {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  return usuario.perfil === "Administrador" || usuario.perfil === "Líder de Projeto";
}

// Cabeçalhos padrão para requisições à API, incluindo o id do usuário logado.
function headersApi() {
  const usuario = obterUsuarioLogado();
  const h = { "Content-Type": "application/json" };
  if (usuario) {
    h["x-usuario-id"] = String(usuario.id);
  }
  return h;
}
