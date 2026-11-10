/* Gabriela Tomie Mauri Tajima*/

// Ajuste API
const API_URL = "http://localhost:3000";
const PARAMS = { busca: "busca", status: "status", responsavel: "responsavel", ordenar: "ordenar" };

// Evita que texto vindo do banco seja interpretado como HTML
function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Converte datas 
function formatarData(valor) {
    if (!valor) return "";
    const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(valor);
}

document.addEventListener("DOMContentLoaded", function () {
    const campoBusca = document.querySelector("#campoBusca");
    const btnBuscar = document.querySelector("#btnBuscar");
    const erroBusca = document.querySelector("#erroBusca");
    const selectStatus = document.querySelector("#selectStatus");
    const selectResponsavel = document.querySelector("#selectResponsavel");
    const selectOrdenar = document.querySelector("#selectOrdenar");
    const btnLimpar = document.querySelector("#btnLimpar");
    const btnNovaDemanda = document.querySelector("#btnNovaDemanda");
    const corpoTabela = document.querySelector("#corpoTabela");

    // Ao abrir a página, carrega todas as demandas do banco
    carregarDemandas();

    if (btnNovaDemanda) {
        btnNovaDemanda.addEventListener("click", function () {
            window.location.href = "cad-demanda.html";
        });
    }

    if (btnBuscar) btnBuscar.addEventListener("click", carregarDemandas);

    if (campoBusca) {
        campoBusca.addEventListener("keyup", function (e) {
            if (e.key === "Enter") carregarDemandas();
        });
    }

    // Filtros se aplicam assim que o usuário escolhe uma opção
    [selectStatus, selectResponsavel, selectOrdenar].forEach(function (sel) {
        if (sel) sel.addEventListener("change", carregarDemandas);
    });

    if (btnLimpar) {
        btnLimpar.addEventListener("click", function () {
            if (campoBusca) campoBusca.value = "";
            if (selectStatus) selectStatus.value = "";
            if (selectResponsavel) selectResponsavel.value = "";
            if (selectOrdenar) selectOrdenar.value = "";
            carregarDemandas(); // volta a mostrar todas as demandas
        });
    }

    // Monta a requisição, chama a API e desenha a tabela
    async function carregarDemandas() {
        mostrarErro("");

        const texto = campoBusca ? campoBusca.value.trim() : "";
        const ehNumero = /^\d+$/.test(texto);

        // Busca por texto precisa de 3+ caracteres 
        if (texto !== "" && !ehNumero && texto.length < 3) {
            mostrarErro("A busca deve ter pelo menos 3 caracteres.");
            return;
        }

        // Só envia à API os filtros que foram preenchidos
        const params = new URLSearchParams();
        if (texto) params.set(PARAMS.busca, texto);
        if (selectStatus && selectStatus.value) params.set(PARAMS.status, selectStatus.value);
        if (selectResponsavel && selectResponsavel.value) params.set(PARAMS.responsavel, selectResponsavel.value);
        if (selectOrdenar && selectOrdenar.value) params.set(PARAMS.ordenar, selectOrdenar.value);

        const url = `${API_URL}/demandas` + (params.toString() ? `?${params}` : "");

        try {
            const resposta = await fetch(url);

            if (!resposta.ok) {
                // Mostra na tela a mensagem de erro devolvida pela API 
                let mensagem = `Erro ${resposta.status} ao buscar as demandas.`;
                try {
                    const corpo = await resposta.json();
                    mensagem = corpo.mensagem || corpo.erro || corpo.message || mensagem;
                } catch (e) { /* resposta sem JSON: mantém a mensagem padrão */ }
                mostrarErro(mensagem);
                montarTabela([]);
                return;
            }

            const corpo = await resposta.json();
            // Aceita uma lista direta 
            const lista = Array.isArray(corpo) ? corpo : (corpo.demandas || corpo.dados || []);
            montarTabela(lista);
        } catch (e) {
            mostrarErro("Não foi possível conectar à API. Verifique se o servidor está rodando.");
            montarTabela([]);
        }
    }

    function mostrarErro(mensagem) {
        if (erroBusca) erroBusca.innerText = mensagem;
    }

    function montarTabela(dados) {
        if (!corpoTabela) return;
        corpoTabela.innerHTML = "";

        if (!dados || dados.length === 0) {
            corpoTabela.innerHTML = `<tr><td colspan="10" style="text-align: center; padding: 15px;">Nenhuma demanda encontrada.</td></tr>`;
            return;
        }

        dados.forEach(function (item) {
            const linha = document.createElement("tr");
            linha.innerHTML = `
                <td>${String(item.id).padStart(3, "0")}</td>
                <td>${escapar(item.titulo)}</td>
                <td>${escapar(item.tipo)}</td>
                <td>${escapar(item.prioridade)}</td>
                <td>${escapar(item.status)}</td>
                <td>${escapar(item.projeto)}</td>
                <td>${escapar(item.responsavel)}</td>
                <td>${formatarData(item.dataCriacao)}</td>
                <td>${formatarData(item.prazoFinalizacao)}</td>
                <td>
                    <button type="button" class="btn btn-acao" onclick="window.location.href='detalhesDaDemanda.html?id=${encodeURIComponent(item.id)}'">Ver</button>
                    <button type="button" class="btn btn-acao" onclick="window.location.href='ed-demanda.html?id=${encodeURIComponent(item.id)}'">Editar</button>
                </td>
            `;
            corpoTabela.appendChild(linha);
        });
    }
});
