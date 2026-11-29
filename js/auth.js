// Rafael Salazar Ahumada Comitre
// Autenticação do frontend

const API_BASE = "http://localhost:3000";
const API_LOGIN = API_BASE + "/login";
const API_ME = API_BASE + "/auth/me";
const API_LOGOUT = API_BASE + "/auth/logout";

let usuarioCache = null;

// Chama a API de login. Envia email e senha com credentials: 'include'
// para que o navegador envie/receba o cookie de sessão (portal.sid).
async function autenticar(email, senha) {
  try {
    const resposta = await fetch(API_LOGIN, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, senha }),
    });

    if (!resposta.ok) {
      const erro = await resposta.json().catch(() => ({}));
      throw new Error(erro.erro || "Email ou senha inválidos");
    }

    const usuario = await resposta.json();
    usuarioCache = usuario;
    return true;
  } catch (erro) {
    const erroSenha = document.getElementById("erroSenha");
    if (erroSenha) {
      erroSenha.textContent = erro instanceof Error ? erro.message : "Email ou senha inválidos";
    }
    return false;
  }
}

// Verifica se há usuário logado consultando GET /auth/me.
// Se retornar 401, redireciona para telaLogin.html.
// Se retornar 200, guarda o usuário em cache e retorna os dados.
async function exigirLogin() {
  try {
    const resposta = await fetch(API_ME, {
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    });

    if (!resposta.ok) {
      window.location.href = "telaLogin.html";
      return null;
    }

    const usuario = await resposta.json();
    usuarioCache = usuario;
    return usuario;
  } catch {
    window.location.href = "telaLogin.html";
    return null;
  }
}

// Versão síncrona para compatibilidade com trechos que ainda chamam exigirLogin() sem await.
function exigirLoginSync() {
  return usuarioCache;
}

// Limpa a sessão no servidor e redireciona para o login.
async function deslogar() {
  try {
    await fetch(API_LOGOUT, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // ignora erro de rede no logout
  }
  usuarioCache = null;
  window.location.href = "telaLogin.html";
}

// Retorna os dados do usuário logado (do cache).
function obterUsuarioLogado() {
  return usuarioCache;
}

// Retorna true se o usuário logado for Administrador ou Líder de Projeto.
function podeCadastrarDemanda() {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  return usuario.perfil === "Administrador" || usuario.perfil === "Líder de Projeto";
}

// Retorna true se o usuário pode editar a demanda informada.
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

// Retorna true se o usuário pode cancelar demandas (Apenas Administrador e Líder de Projeto).
function podeCancelarDemanda() {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  return usuario.perfil === "Administrador" || usuario.perfil === "Líder de Projeto";
}

// Cabeçalhos padrão para requisições à API (com credentials: 'include' para o cookie de sessão).
function headersApi() {
  return { "Content-Type": "application/json" };
}
