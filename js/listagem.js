/*Gabriela Tomie Mauri Tajima */

// Verifica se o usuário está logado antes de carregar a listagem
async function inicializar() {
  const usuario = await exigirLogin();
  if (!usuario) {
    return;
  }

  // Seleciona os elementos do HTML
  const campoBusca = document.querySelector("#campoBusca");
  const btnBuscar = document.querySelector("#btnBuscar");
  const erroBusca = document.querySelector("#erroBusca");
  const btnNovaDemanda = document.querySelector("#btnNovaDemanda");

  // Oculta o botão de nova demanda se o usuário não for Admin ou Líder
  if (!podeCadastrarDemanda()) {
    btnNovaDemanda.style.display = "none";
  }

  const selectStatus = document.querySelector("#selectStatus");
  const selectResponsavel = document.querySelector("#selectResponsavel");
  const selectOrdenacao = document.querySelector("#selectOrdenacao");
  const btnLimpar = document.querySelector("#btnLimpar");

  // Carrega as demandas e os responsáveis assim que a página abre
  carregarDemandas();
  carregarResponsaveis();

  // Carrega os usuários para o select de filtro de responsável
  async function carregarResponsaveis() {
    try {
      const resposta = await fetch("http://localhost:3000/usuarios", {
        headers: headersApi(),
        credentials: "include",
      });
      if (!resposta.ok) return;
      const usuarios = await resposta.json();
      usuarios.forEach((u) => {
        const opt = document.createElement("option");
        opt.value = u.nome;
        opt.textContent = u.nome;
        selectResponsavel.appendChild(opt);
      });
    } catch (erro) {
      console.error("Erro ao carregar responsáveis:", erro);
    }
  }

  // Busca a lista de demanda do servidor
  async function carregarDemandas(filtros = {}) {
    try {
      erroBusca.innerText = "";

      const params = new URLSearchParams(filtros).toString();

      const resposta = await fetch(`http://localhost:3000/demandas?${params}`, {
        headers: headersApi(),
        credentials: "include",
      });

      if (!resposta.ok) {
        const erroData = await resposta.json().catch(() => ({}));
        throw new Error(erroData.mensagem || `Erro na API: status ${resposta.status}`);
      }

      const dados = await resposta.json();
      const listaDemandas = dados.demandas || dados;

      montarTabela(listaDemandas);

    } catch (erro) {
      erroBusca.innerText = "Não foi possível conectar ao servidor. Verifique se a API está em execução.";
      const corpoTabela = document.querySelector("tbody");
      if (corpoTabela) {
        corpoTabela.innerHTML = `<tr><td colspan="10" style="text-align: center;">Erro ao carregar demandas.</td></tr>`;
      }
    }
  }

  function montarTabela(dados) {
    const corpoTabela = document.querySelector("tbody");
    if (!corpoTabela) return;

    corpoTabela.innerHTML = "";

    if (!dados || dados.length === 0) {
      corpoTabela.innerHTML = `<tr><td colspan="10" style="text-align: center;">Nenhuma demanda encontrada.</td></tr>`;
      return;
    }

    for (let i = 0; i < dados.length; i++) {
      let item = dados[i];
      let linha = document.createElement("tr");

      const podeEditar = podeEditarDemanda(item.responsavelId);

      let botoesAcao = `
          <button class="btn-ver" onclick="window.location.href='detalhesDaDemanda.html?id=${item.id}'">Ver</button>
      `;
      if (podeEditar) {
        botoesAcao += `<button class="btn-editar" onclick="window.location.href='ed-demanda.html?id=${item.id}'">Editar</button>`;
      }

      linha.innerHTML = `
          <td>00${item.id}</td>
          <td>${item.titulo}</td>
          <td>${item.tipo}</td>
          <td>${item.prioridade}</td>
          <td>${item.status}</td>
          <td>${item.projeto}</td>
          <td>${item.responsavel}</td>
          <td>${item.dataCriacao}</td>
          <td>${item.prazo}</td>
          <td>
              ${botoesAcao}
          </td>
      `;
      corpoTabela.appendChild(linha);
    }
  }

  btnBuscar.addEventListener("click", function () {
    erroBusca.innerText = "";

    const textoDigitado = campoBusca.value.trim();
    const statusEscolhido = selectStatus.value;
    const responsavelEscolhido = selectResponsavel.value;
    const ordenacaoEscolhida = selectOrdenacao.value;

    if (textoDigitado !== "" && textoDigitado.length < 3) {
      erroBusca.innerText = "A busca deve ter pelo menos 3 caracteres.";
      return;
    }

    const filtros = {};
    if (textoDigitado) filtros.busca = textoDigitado;
    if (statusEscolhido) filtros.status = statusEscolhido;
    if (responsavelEscolhido) filtros.responsavel = responsavelEscolhido;
    if (ordenacaoEscolhida) filtros.ordenacao = ordenacaoEscolhida;

    carregarDemandas(filtros);
  });

  btnLimpar.addEventListener("click", function () {
    campoBusca.value = "";
    selectStatus.value = "";
    selectResponsavel.value = "";
    selectOrdenacao.value = "";
    erroBusca.innerText = "";
    carregarDemandas();
  });
}

inicializar();
