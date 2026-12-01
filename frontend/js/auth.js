// Rafael Salazar Ahumada Comitre

// A sessão fica no servidor (cookie portal.sid). O navegador guarda só uma cópia
// em memória para montar a interface; a autoridade é sempre GET /sessao.

const API_BASE_URL = "";
let usuarioAtual = null;

// Busca o usuário da sessão no servidor. Chamado por todas as páginas antes do resto do JS.
async function carregarSessao() {
  try {
    const resposta = await fetch(`${API_BASE_URL}/sessao`, {
      credentials: "same-origin",
    });
    if (!resposta.ok) {
      usuarioAtual = null;
      window.location.href = "telaLogin.html";
      return null;
    }
    usuarioAtual = await resposta.json();
    return usuarioAtual;
  } catch {
    usuarioAtual = null;
    window.location.href = "telaLogin.html";
    return null;
  }
}

// Executa uma função só depois que a sessão foi carregada do servidor.
function comSessao(fn) {
  return carregarSessao().then(function (usuario) {
    if (!usuario) return undefined;
    return fn(usuario);
  });
}

// Envia email e senha para a API. O cookie da sessão é criado pelo servidor.
async function autenticar(email, senha) {
  try {
    const resposta = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
      credentials: "same-origin",
    });

    if (!resposta.ok) {
      const erro = await resposta.json();
      throw new Error(erro.erro || "Email ou senha inválidos");
    }

    usuarioAtual = await resposta.json();
    return true;
  } catch (erro) {
    const erroSenha = document.getElementById("erroSenha");
    if (erroSenha) {
      erroSenha.textContent = erro.message;
    }
    return false;
  }
}

// Devolve o usuário já carregado por carregarSessao(). Sem sessão, redireciona.
function exigirLogin() {
  if (!usuarioAtual) {
    window.location.href = "telaLogin.html";
    return null;
  }
  return usuarioAtual;
}

// Além de exigir login, verifica se o perfil do usuário permite aquela ação.
function exigirPerfil(perfilAceito) {
  const usuario = exigirLogin();
  if (!usuario) return false;

  if (usuario.perfil !== perfilAceito) {
    alert("Você não tem permissão para fazer isso.");
    return false;
  }

  return true;
}

// Encerra a sessão no servidor e só depois volta para o login.
async function deslogar() {
  try {
    await fetch(`${API_BASE_URL}/logout`, {
      method: "POST",
      credentials: "same-origin",
    });
  } finally {
    usuarioAtual = null;
    window.location.href = "telaLogin.html";
  }
}

// Retorna os dados do usuário logado, sem redirecionar.
function obterUsuarioLogado() {
  return usuarioAtual;
}

// Retorna true se o usuário logado for Administrador ou Líder de Projeto.
function podeCadastrarDemanda() {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  return usuario.perfil === "Administrador" || usuario.perfil === "Líder de Projeto";
}

// Retorna true se o usuário pode abrir a tela de edição da demanda.
// Membro da Equipe só abre as demandas das quais é responsável e, nela,
// só consegue alterar o status (regra aplicada no backend).
function podeEditarDemanda(responsavelId, status) {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  if (usuario.perfil === "Administrador") return true;
  if (usuario.perfil === "Líder de Projeto") return true;
  if (usuario.perfil === "Membro da Equipe") {
    const eResponsavel = responsavelId !== null && responsavelId !== undefined && Number(responsavelId) === usuario.id;
    return eResponsavel && (status === "Aberta" || status === "Em andamento");
  }
  return false;
}

// Retorna true se o usuário pode cancelar demandas.
function podeCancelarDemanda() {
  const usuario = obterUsuarioLogado();
  if (!usuario) return false;
  return usuario.perfil === "Administrador" || usuario.perfil === "Líder de Projeto";
}

// Cabeçalhos padrão para requisições à API. A identidade vem do cookie, não do cliente.
function headersApi() {
  return { "Content-Type": "application/json" };
}
