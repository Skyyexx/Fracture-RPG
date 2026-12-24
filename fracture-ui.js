/* FRACTURE — peças de tela usadas pela ficha e pelo painel: fundo, dado animado e avisos */
(function () {
"use strict";
const semMovimento = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function criarFundo() {
    const d = document.createElement("div");
    d.className = "fundo";
    d.setAttribute("aria-hidden", "true");
    const veio = "M62,0 L54,14 L66,27 L51,41 L60,55 L45,69 L57,83 L49,100";
    d.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="halo" d="${veio}"/><path class="veio" d="${veio}"/>
        <path class="fino" d="M54,14 L38,20 L33,31 L20,35 M66,27 L79,33 L84,45 L97,49 M51,41 L36,48 L30,60 L12,66 M60,55 L74,61 L78,73 L92,80 M45,69 L31,77 L28,90 M57,83 L70,88 L74,100 M38,20 L30,12 M79,33 L88,24 M36,48 L25,44"/></svg>`;
    document.body.prepend(d);
}

// O dado tomba com os números trocando. Devolve a função que faz ele pousar no resultado.
function tombarDado(dado) {
    const b = dado.querySelector("b");
    let n = 0;
    const trocar = () => { n = (n + 1 + Math.floor(Math.random() * 18)) % 20; b.textContent = n + 1; };
    trocar();
    const relogio = setInterval(() => { if (dado.isConnected) trocar(); else clearInterval(relogio); }, 60);
    dado.classList.remove("pousou");
    dado.classList.add("tombando");
    return valor => {
        clearInterval(relogio);
        dado.classList.remove("tombando");
        dado.classList.add("pousou");
        b.textContent = valor;
    };
}

let painel = null, tempo = null, giro = null;
function fecharDado() {
    clearTimeout(tempo); clearTimeout(giro);
    if (!painel) return;
    const p = painel;
    painel = null;
    p.classList.add("saindo");
    setTimeout(() => p.remove(), 260);
}
// item: { titulo, total, detalhe, grau, corGrau, critico, desastre }. botoes: [{ texto, acao }]
function mostrarRolagem(item, botoes) {
    clearTimeout(tempo); clearTimeout(giro);
    if (painel) painel.remove();
    const p = document.createElement("div");
    p.className = "dado-painel";
    p.setAttribute("role", "status");
    p.innerHTML = `<div class="dado"><svg viewBox="0 0 100 100"><polygon points="50,3 92,27 92,73 50,97 8,73 8,27"/><path d="M50,3 L22,65 L78,65 Z M22,65 L8,27 M78,65 L92,27 M22,65 L50,97 L78,65 M8,73 L22,65 M92,73 L78,65"/></svg><b></b></div>
        <div class="dado-info"><strong></strong><p></p><div class="botoes"></div></div><button type="button" class="botao-remover" aria-label="Fechar">×</button>`;
    const num = p.querySelector(".dado b"), info = p.querySelector(".dado-info p"), area = p.querySelector(".botoes");
    p.querySelector("strong").textContent = item.titulo;
    p.querySelector(".botao-remover").addEventListener("click", fecharDado);
    let pousar = null;
    const revelar = () => {
        clearTimeout(giro);
        p.classList.remove("rolando");
        if (item.critico) p.classList.add("critico");
        if (item.desastre) p.classList.add("desastre");
        if (pousar) pousar(item.total); else num.textContent = item.total;
        info.textContent = (item.critico ? "Crítico! " : item.desastre ? "Desastre. " : "") + (item.grau ? item.grau + ". " : "") + item.detalhe;
        (botoes || []).forEach(b => {
            const el = document.createElement("button");
            el.type = "button"; el.className = "btn-mini"; el.textContent = b.texto;
            el.addEventListener("click", () => { fecharDado(); b.acao(); });
            area.appendChild(el);
        });
        tempo = setTimeout(fecharDado, (botoes || []).length ? 8000 : 5000);
    };
    painel = p;
    document.body.appendChild(p);
    if (semMovimento()) { revelar(); return; }
    p.classList.add("rolando");
    pousar = tombarDado(p.querySelector(".dado"));
    giro = setTimeout(revelar, 380);
}

function avisar(texto, acao) {
    let area = document.querySelector(".avisos");
    if (!area) { area = document.createElement("div"); area.className = "avisos"; area.setAttribute("role", "status"); document.body.appendChild(area); }
    const a = document.createElement("div");
    a.className = "aviso";
    const t = document.createElement("span");
    t.textContent = texto;
    a.appendChild(t);
    if (acao) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn-mini"; b.textContent = acao.texto;
        b.addEventListener("click", () => { a.remove(); acao.acao(); });
        a.appendChild(b);
    }
    area.appendChild(a);
    while (area.children.length > 3) area.firstChild.remove();
    setTimeout(() => a.remove(), acao ? 7000 : 3800);
}

// Gráfico dos 6 atributos. valores e maximo na mesma escala.
function radar(valores, nomes, maximo) {
    const pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 3; return `${(100 + Math.cos(a) * r).toFixed(1)},${(100 + Math.sin(a) * r).toFixed(1)}`; };
    const hex = r => [0, 1, 2, 3, 4, 5].map(i => pt(i, r)).join(" ");
    return `<svg class="radar" viewBox="0 0 200 200" aria-hidden="true">${[24, 48, 72].map(r => `<polygon points="${hex(r)}"/>`).join("")}
        ${[0, 1, 2, 3, 4, 5].map(i => { const [x, y] = pt(i, 72).split(","); return `<line x1="100" y1="100" x2="${x}" y2="${y}"/>`; }).join("")}
        <polygon class="area" points="${valores.map((v, i) => pt(i, 8 + 64 * Math.min(1, v / Math.max(1, maximo)))).join(" ")}"/>
        ${nomes.map((n, i) => { const [x, y] = pt(i, 89).split(","); return `<text x="${x}" y="${y}">${n}</text>`; }).join("")}</svg>`;
}

// Aba Regras, dividida em páginas
function regras(el, mestre) {
    const paginas = FR.REGRAS.filter(p => mestre || !p.mestre);
    let atual = paginas[0].id;
    const desenhar = () => {
        const i = paginas.findIndex(p => p.id === atual), ant = paginas[i - 1], prox = paginas[i + 1];
        el.innerHTML = `<div class="regras-paginas" role="tablist">${paginas.map(p => `<button type="button" role="tab" class="chip${p.id === atual ? " ativo" : ""}" data-pagina="${p.id}" aria-selected="${p.id === atual}">${p.nome}</button>`).join("")}</div>
            <div class="regras" role="tabpanel">${paginas[i].html}</div>
            <div class="regras-pe">${ant ? `<button type="button" class="neutro" data-pagina="${ant.id}">‹ ${ant.nome}</button>` : "<span></span>"}${prox ? `<button type="button" class="neutro" data-pagina="${prox.id}">${prox.nome} ›</button>` : ""}</div>`;
    };
    el.addEventListener("click", e => {
        const b = e.target.closest("[data-pagina]");
        if (!b) return;
        atual = b.dataset.pagina;
        desenhar();
        const topo = el.getBoundingClientRect().top;
        if (topo < 0) window.scrollBy(0, topo - 140);
    });
    desenhar();
}

/* O que a habilidade faz: dano, cura, buff e debuff, cada um com os seus campos.
   at(campo) devolve os atributos que ligam o campo à ficha de cada página. */
function efeitosHtml(h, at) {
    const escapar = v => String(v || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const op = (lista, sel) => lista.map(([v, n]) => `<option value="${v}"${v === sel ? " selected" : ""}>${n}</option>`).join("");
    const linha = (id, abre, html) => `<div class="ef-linha" data-cor="${id}" data-ef-linha="${id}"${abre ? "" : " hidden"}>${html}</div>`;
    const numero = (id, rot, ph) => linha(id, h[id], `<div class="field"><label>${rot}</label><input ${at(id)} data-ef-dados placeholder="${ph}" value="${escapar(h[id])}"><input type="hidden" ${at(id + "Forca")} data-ef-forca value="${escapar(h[id + "Forca"])}"></div><small data-ef-media></small><div class="ef-faixas" data-ef-faixas="${id}"></div><small data-ef-nota></small>`);
    // vários de uma vez: cada efeito é um botão, e os que têm número abrem o campo ao lado
    const efeitos = (id, rot, bom, nota) => {
        const lista = h[id + "s"] || [], tem = x => lista.find(k => k.id === x);
        const item = (x, nome, max, dica) => { const k = tem(x); return `<span class="ef-item"><button type="button" class="chip" data-ef-item="${x}" data-base="${escapar(k && k.base)}" aria-pressed="${!!k}" title="${escapar(dica)}">${nome}</button>${max ? `<input type="number" min="1" max="${max}" data-ef-num value="${escapar(k ? k.valor || 2 : 2)}" aria-label="Quanto em ${nome}"${k ? "" : " hidden"}>` : ""}</span>`; };
        return linha(id, lista.length, `<div class="ef-rot">${rot}</div><div class="ef-itens">${FRCombate.EFEITOS.filter(e => bom || !e.soBuff).map(e => item(e.id, e.nome, e.max, e.id === "vida" ? "Absorve o dano antes da vida de verdade." : `${bom ? "Aumenta" : "Diminui"} ${e.nome.toLowerCase()}.`)).join("")}${FR.CONDICOES.filter(c => !!c.bom === bom).map(c => item(c.id, c.nome, 0, c.efeito)).join("")}</div>
            <input type="hidden" ${at(id + "s")} data-ef-json value="${escapar(JSON.stringify(lista))}"><small>${nota}</small>`);
    };
    const chip = (id, rot, on) => `<button type="button" class="chip" data-cor="${id}" data-ef="${id}" aria-pressed="${!!on}">${rot}</button>`, dura = (h.buffs || []).length || (h.debuffs || []).length || h.duracao;
    return `<div class="ef"><div class="ef-chips"><span>O que ela faz:</span>${chip("dano", "Dano", h.dano)}${chip("cura", "Cura", h.cura)}${chip("buff", "Buff", (h.buffs || []).length)}${chip("debuff", "Debuff", (h.debuffs || []).length)}</div>
        ${numero("dano", "Dano", "ex.: 2d8+3")}${numero("cura", "Cura", "ex.: 2d6+2")}
        ${efeitos("buff", "O que melhora (pode marcar vários)", true, "Vai para o aliado que você escolher. Se o alvo for um inimigo, fica com você quando acertar.")}${efeitos("debuff", "O que piora (pode marcar vários)", false, "Vai para o inimigo quando você acertar.")}
        <div class="ef-linha" data-cor="tempo" data-ef-linha="duracao"${dura ? "" : " hidden"}><div class="field"><label>Quanto tempo dura</label><select ${at("duracao")} data-ef-tempo>${op([["", "1 rodada (padrão)"], ["Instantânea", "Instantânea"], ["1 rodada", "1 rodada"], ["X rodadas", "Mais de uma rodada"], ["Cena", "A cena toda"]], h.duracao)}</select></div>
            <div class="field" data-ef-rodadas${h.duracao === "X rodadas" ? "" : " hidden"}><label>Quantas rodadas</label><input type="number" min="1" max="99" ${at("duracaoValor")} placeholder="2" value="${escapar(h.duracaoValor)}"></div></div>
        <div class="ef-linha" data-cor="tempo"><div class="field"><label>Perícia do teste (opcional)</label><select ${at("pericia")} data-ef-pericia>${op([["", "Nenhuma: usa o seu ataque"]].concat(FR.PERICIAS.map(p => [p.chave, p.nome])), h.pericia)}</select></div><small data-ef-teste>${testeTexto(h.pericia)}</small></div>
        <label class="ef-cresce"><input type="checkbox" data-ef-cresce${h.fixo ? "" : " checked"}> <span>Cresce com o level <small>Dano, cura, vida extra e energia sobem sozinhos.</small></span></label><input type="hidden" ${at("fixo")} data-ef-fixo value="${escapar(h.fixo)}">
        <p class="ef-custo" data-ef-custo></p></div>`;
}
// Dano e cura da versão aprimorada, com as mesmas forças prontas. Vazio = igual à normal.
function efeitosNgcHtml(g, at) {
    const escapar = v => String(v || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    return [["dano", "Dano"], ["cura", "Cura"]].map(([id, rot]) => `<div class="ngc-linha" data-cor="${id}" data-ngc-linha="${id}"><div class="field"><label>${rot}</label><input ${at(id)} data-ef-dados placeholder="igual à normal" value="${escapar(g[id])}"><input type="hidden" ${at(id + "Forca")} data-ef-forca value="${escapar(g[id + "Forca"])}"></div><div class="ef-faixas" data-ef-faixas="${id}" hidden></div></div>`).join("");
}
function testeTexto(chave) {
    if (!chave) return "Só rola quando o alvo é um inimigo, contra a defesa dele.";
    return FRCombate.PERICIAS_ATAQUE.indexOf(chave) >= 0 ? "Rola contra a defesa do inimigo." : `O inimigo resiste com ${FRCombate.resisteCom(chave).nome}. Em você ou em um aliado, o teste é aberto e o mestre diz o que acontece.`;
}
// Mostra o gasto calculado no cartão da habilidade. Devolve o gasto da versão normal.
function efeitosCusto(cartao, h, est) {
    const C = FRCombate, lv = FR.nivel(est);
    C.ajustarAoNivel(h, lv);
    escreverAjuste(cartao, h);
    const max = FR.combate(est).energiaMax, custo = C.custoDe(h, lv, false), auto = C.temEfeito(h, false), txt = cartao.querySelector("[data-ef-custo]");
    const campo = (x, valor, preso) => { if (!x) return; if (preso) x.value = valor; x.readOnly = preso; x.classList.toggle("auto", preso); x.title = preso ? "Calculado pelo que a habilidade faz" : ""; };
    campo(cartao.querySelector("[data-energia]"), custo, auto);
    const g = h.ngc, apr = g ? C.custoDe(h, lv, true) : 0;
    if (g) campo(cartao.querySelector("[data-energia-ngc]"), apr, !!(FR.lerDados(g.dano) || FR.lerDados(g.cura)));
    ["dano", "cura"].forEach(x => {
        const linha = cartao.querySelector(`[data-ef-linha="${x}"]`);
        if (!linha.hidden) mostrarFaixas(linha, h, x, lv, max, false);
        linha.querySelector("[data-ef-media]").textContent = linha.hidden ? "" : lerFaixa(h, x, lv, h[x]);
        linha.querySelector("[data-ef-nota]").textContent = porQueMudou(h, x);
        const melhor = cartao.querySelector(`[data-ngc-linha="${x}"]`);
        if (!melhor) return;
        const usa = !!(h[x] || g[x]);
        melhor.querySelector("[data-ef-faixas]").hidden = !usa;
        if (usa) mostrarFaixas(melhor, h, x, lv, max, true);
    });
    const forca = Math.round(C.forcaDe(h, lv, false) * 10) / 10;
    txt.innerHTML = auto ? `Gasta <b>${custo}</b> de energia, calculado sozinho. A força dela é de ${String(forca).replace(".", ",")} ${forca >= 2 ? "ataques comuns" : "ataque comum"} do level ${lv}.${g ? ` A aprimorada gasta <b>${apr}</b>.` : ""}${Math.max(custo, apr) > max ? ` Passa da sua energia máxima, que é ${max}.` : ""}` : "Sem dano, cura, buff ou debuff, você escreve o gasto de energia.";
    txt.classList.toggle("passou", Math.max(custo, apr) > max);
    return custo;
}
// Passa para o formulário os números que mudaram com o level
function escreverAjuste(cartao, h) {
    const por = (x, valor) => { if (x && x.value !== valor) x.value = valor; };
    ["dano", "cura"].forEach(campo => [[`[data-ef-linha="${campo}"]`, h], [`[data-ngc-linha="${campo}"]`, h.ngc]].forEach(([onde, v]) => {
        const linha = cartao.querySelector(onde);
        if (!linha || !v) return;
        por(linha.querySelector("[data-ef-dados]"), v[campo]);
        por(linha.querySelector("[data-ef-forca]"), v[campo + "Forca"]);
    }));
    [["buff", h.buffs], ["debuff", h.debuffs]].forEach(([id, lista]) => {
        const linha = cartao.querySelector(`[data-ef-linha="${id}"]`);
        lista.forEach(b => { const chip = linha.querySelector(`[data-ef-item="${b.id}"]`); chip.dataset.base = b.base || ""; if (b.base) por(chip.nextElementSibling, b.valor); });
        por(linha.querySelector("[data-ef-json]"), JSON.stringify(lista));
    });
}
// Explica os números menores ou maiores que o normal
function porQueMudou(h, campo) {
    const e = h.execucao, partes = [];
    if (e === "Livre" || e === "Reação" || e === "Movimento") partes.push(`a execução é ${e.toLowerCase()} e você ainda age no mesmo turno, então cada força vale metade`);
    if (e === "Completa") partes.push("a execução é completa, então cada força vale 15% a mais");
    if (h.alvos === FRCombate.VARIOS) partes.push("são vários alvos, então cada um recebe 40%");
    return partes.length ? `Nestes botões, ${partes.join(", e ")}.${campo === "cura" && e !== "Completa" ? " Para curar mais, use execução padrão em um alvo só." : ""}` : "";
}
// Botões com dano ou cura prontos para o level. Mudam junto com o level, os alvos e a execução.
function mostrarFaixas(linha, h, campo, lv, max, apr) {
    const caixa = linha.querySelector("[data-ef-faixas]"), valor = apr ? h.ngc[campo] : h[campo], atual = FRCombate.faixaDe(h, lv, campo, valor);
    if (!caixa.children.length) caixa.innerHTML = Array.from({ length: FRCombate.FAIXAS.length }, (_, i) => `<button type="button" class="ef-faixa" style="--f:${i * 4 + 4}%"><b></b><span></span><em></em><small></small></button>`).join("");
    FRCombate.faixasDe(h, lv, campo, apr).forEach((f, i) => {
        const b = caixa.children[i], [nome, dados, vida, custo] = b.children, caro = f.custo > max;
        nome.textContent = f.nome;
        dados.textContent = f.dados;
        custo.textContent = `${f.custo} de energia`;
        vida.textContent = `${campo === "cura" ? "cura" : "tira"} ${Math.round(FRCombate.parteDaVida(f.dados, lv) * 100)}% da vida`;
        b.dataset.dados = f.dados;
        b.dataset.forca = f.nome;
        b.setAttribute("aria-pressed", String(!!atual && !atual.fora && atual.i === i));
        b.classList.toggle("caro", caro);
        b.title = caro ? `Passa da energia máxima, que é ${max}` : `Em média ${Math.round(FR.mediaDados(f.dados))}`;
    });
}
// Traduz o valor escrito: a média, a faixa e o que isso representa contra alguém do mesmo level
function lerFaixa(h, campo, lv, valor) {
    if (!String(valor || "").trim()) return "Escolha uma força pronta ou escreva o seu valor.";
    const f = FRCombate.faixaDe(h, lv, campo, valor);
    if (!f) return "Escreva como 2d8+3.";
    const parte = FRCombate.parteDaVida(valor, lv), acertos = Math.ceil(1 / parte), varios = h.alvos === FRCombate.VARIOS ? " em cada alvo" : "";
    const faixa = f.fora > 0 ? `Passa de ${f.nome}: é demais para o level ${lv}.` : f.fora < 0 ? `Fica abaixo de ${f.nome}: quase não faz diferença no level ${lv}.` : `Equivale a ${f.nome} no level ${lv}.`;
    const pratica = campo === "cura" ? `Devolve uns ${Math.min(100, Math.round(parte * 100))}% da vida de alguém do mesmo level.` : acertos === 1 ? "Um acerto derruba alguém do mesmo level." : `Uns ${acertos} acertos derrubam alguém do mesmo level.`;
    return `Em média ${Math.round(FR.mediaDados(valor))}${varios}. ${faixa} ${pratica}`;
}
document.addEventListener("click", e => {
    const b = e.target.closest(".ef-faixa");
    if (!b) return;
    const linha = b.closest("[data-ef-linha], [data-ngc-linha]"), campo = linha.querySelector("[data-ef-dados]"), forca = linha.querySelector("[data-ef-forca]");
    campo.value = b.dataset.dados;
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    forca.value = b.dataset.forca;
    forca.dispatchEvent(new Event("input", { bubbles: true }));
});
// Escreveu outro valor: a conta do level recomeça dele. Vem antes de a página ler o campo.
document.addEventListener("input", e => {
    const d = e.target.dataset || {};
    if (d.efNum !== undefined) { e.target.previousElementSibling.dataset.base = ""; guardarEfeitos(e.target.closest("[data-ef-linha]")); }
    if (d.efDados === undefined) return;
    const forca = e.target.parentNode.querySelector("[data-ef-forca]");
    if (forca.value) { forca.value = ""; forca.dispatchEvent(new Event("input", { bubbles: true })); }
}, true);
// Junta os botões marcados no campo escondido, que é o que a ficha lê
function guardarEfeitos(linha) {
    const json = linha.querySelector("[data-ef-json]");
    json.value = JSON.stringify([...linha.querySelectorAll('[data-ef-item][aria-pressed="true"]')].map(b => { const n = b.nextElementSibling; return { id: b.dataset.efItem, valor: n ? n.value : "", base: b.dataset.base || "" }; }));
    json.dispatchEvent(new Event("input", { bubbles: true }));
}
document.addEventListener("click", e => {
    const b = e.target.closest("[data-ef-item]");
    if (!b) return;
    const liga = b.getAttribute("aria-pressed") !== "true", n = b.nextElementSibling;
    b.setAttribute("aria-pressed", String(liga));
    if (n) { n.hidden = !liga; if (liga) n.select(); }
    guardarEfeitos(b.closest("[data-ef-linha]"));
});
// Abre e fecha as partes do formulário. Vale para qualquer habilidade da página.
document.addEventListener("click", e => {
    const b = e.target.closest("[data-ef]");
    if (!b) return;
    const ef = b.closest(".ef"), liga = b.getAttribute("aria-pressed") !== "true", linha = ef.querySelector(`[data-ef-linha="${b.dataset.ef}"]`), campo = linha.querySelector("input, select");
    b.setAttribute("aria-pressed", String(liga));
    linha.hidden = !liga;
    const json = linha.querySelector("[data-ef-json]");
    if (json) {
        if (!liga) { linha.querySelectorAll("[data-ef-item]").forEach(x => x.setAttribute("aria-pressed", "false")); linha.querySelectorAll("[data-ef-num]").forEach(x => { x.hidden = true; }); guardarEfeitos(linha); }
    } else { campo.value = ""; campo.dispatchEvent(new Event("input", { bubbles: true })); }
    const dura = ef.querySelector('[data-ef-linha="duracao"]');
    dura.hidden = !(["buff", "debuff"].some(x => ef.querySelector(`[data-ef="${x}"]`).getAttribute("aria-pressed") === "true") || dura.querySelector("select").value);
});
document.addEventListener("input", e => {
    const t = e.target, ef = t.closest && t.closest(".ef");
    if (!ef) return;
    if (t.dataset.efTempo !== undefined) ef.querySelector("[data-ef-rodadas]").hidden = t.value !== "X rodadas";
    if (t.dataset.efCresce !== undefined) { const fixo = ef.querySelector("[data-ef-fixo]"); fixo.value = t.checked ? "" : "1"; fixo.dispatchEvent(new Event("input", { bubbles: true })); }
    if (t.dataset.efPericia !== undefined) ef.querySelector("[data-ef-teste]").textContent = testeTexto(t.value);
});

window.FRUI = { criarFundo, tombarDado, mostrarRolagem, fecharDado, avisar, radar, regras, efeitosHtml, efeitosNgcHtml, efeitosCusto };
criarFundo();
})();
