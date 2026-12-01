/*Gabriela Tomie Mauri Tajima */

// Seleciona os elementos do HTML
const campoBusca = document.querySelector("#campoBusca");
const btnBuscar = document.querySelector("#btnBuscar");
const erroBusca = document.querySelector("#erroBusca");
const btnNovaDemanda = document.querySelector("#btnNovaDemanda");
const selectStatus = document.querySelector("#selectStatus");
const selectResponsavel = document.querySelector("#selectResponsavel");
const btnLimpar = document.querySelector("#btnLimpar");
const corpoTabela = document.querySelector("tbody");

// Só começa depois que GET /sessao confirmou quem está logado.
comSessao(function (usuario) {
    // Oculta o botão de nova demanda se o usuário não for Admin ou Líder
    if (!podeCadastrarDemanda()) {
        btnNovaDemanda.style.display = "none";
        const navCadastro = document.querySelector("#navCadastroListagem");
        if (navCadastro) navCadastro.style.display = "none";
    }

    // Membro só visualiza demandas atribuídas a ele: esconde o filtro de responsável
    if (usuario && usuario.perfil === "Membro da Equipe") {
        const selectResponsavel = document.querySelector("#selectResponsavel");
        if (selectResponsavel) selectResponsavel.style.display = "none";
    }

    // Botão + Nova Demanda redireciona para a tela de cadastro
    btnNovaDemanda.addEventListener("click", () => {
        window.location.href = "cad-demanda.html";
    });

    carregarDemandas();
    carregarResponsaveis();
});

// Carrega os usuários para o select de filtro de responsável
async function carregarResponsaveis() {
    try {
        const resposta = await fetch(`${API_BASE_URL}/usuarios`, {
            headers: headersApi(),
            credentials: "same-origin",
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
        erroBusca.innerText = ""; // Limpa erros anteriores

        // Converte o objeto de filtros em texto para enviar na URL
        const params = new URLSearchParams(filtros).toString();

        // O cookie da sessão identifica o usuário; nenhum id vem do navegador.
        const resposta = await fetch(`${API_BASE_URL}/demandas?${params}`, {
            headers: headersApi(),
            credentials: "same-origin",
        });

        // Trata erros de status HTTP retornados pela API
        if (!resposta.ok) {
            const erroData = await resposta.json().catch(() => ({}));
            throw new Error(erroData.erro || `Erro na API: status ${resposta.status}`);
        }

        const dados = await resposta.json();
        const listaDemandas = dados.demandas || dados;

        montarTabela(listaDemandas);

    } catch (erro) {
        erroBusca.innerText = "Não foi possível conectar ao servidor. Verifique se a API está em execução.";
        if (corpoTabela) {
            corpoTabela.replaceChildren();
            const linha = document.createElement("tr");
            const celula = document.createElement("td");
            celula.colSpan = 10;
            celula.style.textAlign = "center";
            celula.textContent = "Erro ao carregar demandas.";
            linha.appendChild(celula);
            corpoTabela.appendChild(linha);
        }
    }
}

// Monta as linhas da tabela. textContent evita interpretar dados como HTML (XSS).
function montarTabela(dados) {
    if (!corpoTabela) return;

    corpoTabela.replaceChildren();

    if (!dados || dados.length === 0) {
        const linha = document.createElement("tr");
        const celula = document.createElement("td");
        celula.colSpan = 10;
        celula.style.textAlign = "center";
        celula.textContent = "Nenhuma demanda encontrada.";
        linha.appendChild(celula);
        corpoTabela.appendChild(linha);
        return;
    }

    dados.forEach((item) => {
        const linha = document.createElement("tr");

        const colunas = [
            `00${item.id}`,
            item.titulo,
            item.tipo,
            item.prioridade,
            item.status,
            item.projeto,
            item.responsavel,
            item.dataCriacao ? String(item.dataCriacao).slice(0, 10) : "",
            item.prazo,
        ];

        colunas.forEach((valor) => {
            const celula = document.createElement("td");
            celula.textContent = valor ?? "";
            linha.appendChild(celula);
        });

        const celulaAcoes = document.createElement("td");

        const botaoVer = document.createElement("button");
        botaoVer.className = "btn-ver";
        botaoVer.textContent = "Ver";
        botaoVer.addEventListener("click", () => {
            window.location.href = `detalhesDaDemanda.html?id=${encodeURIComponent(item.id)}`;
        });
        celulaAcoes.appendChild(botaoVer);

        if (podeEditarDemanda(item.responsavelId, item.status)) {
            const botaoEditar = document.createElement("button");
            botaoEditar.className = "btn-editar";
            botaoEditar.textContent = "Editar";
            botaoEditar.addEventListener("click", () => {
                window.location.href = `ed-demanda.html?id=${encodeURIComponent(item.id)}`;
            });
            celulaAcoes.appendChild(botaoEditar);
        }

        linha.appendChild(celulaAcoes);
        corpoTabela.appendChild(linha);
    });
}

// Botão buscar / filtrar
btnBuscar.addEventListener("click", function () {

    // Limpar mensagens antigas de erro
    erroBusca.innerText = "";

    const textoDigitado = campoBusca.value.trim();
    const statusEscolhido = selectStatus.value;
    const responsavelEscolhido = selectResponsavel.value;

    // Verifica o que a pessoa digitou
    if (textoDigitado !== "" && textoDigitado.length < 3) {
        erroBusca.innerText = "A busca deve ter pelo menos 3 caracteres.";
        return;
    }

    const filtros = {};
    if (textoDigitado) filtros.busca = textoDigitado;
    if (statusEscolhido) filtros.status = statusEscolhido;
    if (responsavelEscolhido) filtros.responsavel = responsavelEscolhido;

    carregarDemandas(filtros);
});

// Botão de limpar filtro
btnLimpar.addEventListener("click", function () {

    campoBusca.value = "";
    selectStatus.value = "";
    selectResponsavel.value = "";
    erroBusca.innerText = "";

    carregarDemandas();
});
