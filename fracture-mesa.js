/* FRACTURE — a mesa de cartas na tela, usada pela ficha e pelo painel.
   Só desenha o que recebe do motor (fracture-combate.js) e devolve os cliques como pedidos. */
(function () {
"use strict";
const num = FR.num, C = FRCombate;
const esc = s => String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parado = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const EXEC = { "": "ação padrão", "Padrão": "ação padrão", "Completa": "ação completa", "Movimento": "movimento", "Reação": "reação", "Livre": "livre" };

const HEX = `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 92,27 92,73 50,97 8,73 8,27"/><path d="M50,3 L22,65 L78,65 Z M22,65 L8,27 M78,65 L92,27 M22,65 L50,97 L78,65 M8,73 L22,65 M92,73 L78,65"/></svg>`;

const COSTAS = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M58,0 L46,17 L60,36 L42,55 L57,73 L45,100 M46,17 L25,26 M60,36 L82,45 M42,55 L20,66 M57,73 L78,84"/></svg>`;

// Miniatura em pé (5:7) para viajar leve pela rede
function miniatura(url) {
    return new Promise(ok => {
        const img = new Image();
        img.onload = () => {
            const L = 220, A = 308, k = Math.max(L / img.naturalWidth, A / img.naturalHeight), c = document.createElement("canvas");
            c.width = L; c.height = A;
            c.getContext("2d").drawImage(img, (L - img.naturalWidth * k) / 2, (A - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
            ok(c.toDataURL("image/jpeg", 0.78));
        };
        img.onerror = () => ok("");
        img.src = url;
    });
}

// A foto chega como texto enorme. Vira um endereço curto do navegador, para não ser relida a cada desenho.
const leves = new Map();
function fotoLeve(url) {
    if (typeof url !== "string" || url.indexOf("data:image/") !== 0) return url || "";
    if (leves.has(url)) return leves.get(url);
    let leve = url;
    try {
        const [cab, corpo] = url.split(","), bin = cab.indexOf("base64") > 0 ? atob(corpo) : decodeURIComponent(corpo), b = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
        leve = URL.createObjectURL(new Blob([b], { type: cab.slice(5).split(";")[0] }));
    } catch (err) { /* fica com o texto original */ }
    leves.set(url, leve);
    return leve;
}

// Resumo de uma habilidade para a carta
function rodadasTexto(x) { return x.rod === 0 ? "até o fim da cena" : x.rod === 1 ? "por 1 rodada" : `por ${x.rod} rodadas`; }
function tagsHabilidade(h, apr) {
    const e = C.efeitosDe(h, apr), nome = x => C.info(x).nome, per = C.periciaDe(h);
    return [EXEC[h.execucao || ""], e.dano ? `dano ${e.dano}` : "", e.cura ? `cura ${e.cura}` : "", ...e.buffs.concat(e.debuffs).map(nome), e.buffs.length || e.debuffs.length ? rodadasTexto(e.buffs[0] || e.debuffs[0]) : "", per ? `testa ${per.nome}` : "", h.alvos === C.VARIOS ? "vários alvos" : ""].filter(Boolean).join(", ");
}

// Só a parte de efeitos, para o resumo na ficha
// Cor da carta: vermelho para inimigo, verde para jogador, dourado para aliado
function timeDe(k) { return k.inimigo ? "inimigo" : k.tipo || (k.lado === "jogador" ? "jogador" : "aliado"); }
function resumoEfeitos(h) { return tagsHabilidade(Object.assign({}, h, { execucao: "" }), false).replace(/^ação padrão(, )?/, ""); }

/* ---------- Formação: tamanho e lugar de cada carta ----------
   Quanto mais gente, menores as cartas. Elas se espalham em leque, viradas para o centro da mesa. */
function formacao(n, larg, alt, maxima) {
    if (!n) return { w: 0, alt: 0, pos: [] };
    const info = w => w >= 104 ? 60 : w >= 74 ? 46 : 32, vao = larg < 300 ? 7 : 14;
    let melhor = null;
    for (let filas = 1; filas <= Math.min(n, 5); filas++) {
        const cols = Math.ceil(n / filas), desvio = filas > 1 && larg >= 300 ? 0.5 : 0;
        let w = Math.min(maxima, (larg - vao * (cols - 1)) / (cols + desvio), ((alt - vao * (filas - 1)) / filas - 40) / 1.42);
        w = Math.min(w, ((alt - vao * (filas - 1)) / filas - info(w)) / 1.42);
        if (!melhor || w > melhor.w + 2) melhor = { w, filas, cols, desvio };
    }
    const w = Math.max(40, Math.floor(melhor.w)), a = w * 1.42 + info(w), { filas, cols, desvio } = melhor, pos = [];
    const solto = Math.min(vao * 2.2, cols > 1 ? Math.max(vao, (larg - w * (cols + desvio)) / (cols - 1 + (desvio ? 0.5 : 0))) : 0);
    for (let i = 0, f = 0; f < filas; f++) {
        const nesta = Math.min(cols, n - i), total = nesta * w + (nesta - 1) * solto, anda = desvio ? (f % 2 ? 1 : -1) * (w + solto) / 4 : 0;
        for (let k = 0; k < nesta; k++, i++) {
            const meio = nesta > 1 ? k / (nesta - 1) * 2 - 1 : 0, giro = larg < 300 ? 0 : meio * (filas > 1 ? 1.6 : 3);
            pos.push({ x: Math.round((larg - total) / 2 + anda + k * (w + solto)), y: Math.round(f * (a + vao) + meio * meio * (larg < 300 ? 0 : filas > 1 ? 5 : 12)), r: giro.toFixed(2) });
        }
    }
    return { w, alt: Math.ceil(filas * a + (filas - 1) * vao + 14), pos };
}

/* ctx: { mestre, meu() -> id da minha carta (ficha), estado(id) -> ficha de quem age, foto(id) -> url,
          pedir(p) -> manda { tipo, de, ... }; só no mestre: abrir(id) -> abre a ficha, adicionar(esquerda), tirar(id), podeTirar(id), mudarLado(id), tipos, tipo(id), mudarTipo(id, tipo) } */
function criar(el, ctx) {
    let v = null, ultima = "", vistos = null, pct = {}, turnoVisto = "", esperando = 0, tempoEspera = null;
    const ui = { alvo: "", ator: "", aba: "ataque", modo: "", mod: 0, multi: null, extras: [] };
    let folha = null, chamada = null, chamadaTipo = "", escolha = "", fila = [], tocando = false, minhaIni = null, iniTimer = null, viraTimer = null, segura = 0;
    const nos = new Map(), partes = {}; // cartas e pedaços já desenhados: só mexe no que mudou
    let passa = { chave: "", desde: 0 };

    const carta = id => v ? v.cartas.find(k => k.id === id) : null;
    const minha = () => ctx.mestre ? null : carta(ctx.meu());
    // carta de inimigo chega sem números, mas a pessoa sempre vê os da própria ficha
    function completarMinha() {
        const eu = minha();
        if (!eu || eu.vidaMax !== undefined) return;
        const est = ctx.estado(eu.id), cb = FR.combate(est), n = (x, max) => String(x || "").trim() === "" ? max : Number(x) || 0;
        Object.assign(eu, { vidaMax: cb.vidaMax, vida: n(est.campos.vidaAtual, cb.vidaMax), energiaMax: cb.energiaMax, energia: n(est.campos.energiaAtual, cb.energiaMax) });
    }
    const nomeDe = id => (carta(id) || { nome: "Alguém" }).nome;
    const turnos = () => !!v && v.fase === "turnos";

    /* ---------- pedidos ---------- */

    function rolaDado(p) {
        if (p.tipo === "responder") return true;
        if (p.tipo !== "agir") return false;
        if (p.acao !== "habilidade") return true;
        const h = ctx.estado(p.de).habilidades.find(x => x.nome === p.habNome), e = h && C.efeitosDe(h, p.aprimorada);
        return !!h && !!(e.dano || e.debuffs.length || e.cura || C.periciaDe(h));
    }
    function pedir(p) {
        if (esperando) return;
        if (!ctx.mestre) {
            if (rolaDado(p) && !tocando && !parado()) rolarCentro(p.de, p.tipo === "agir" ? "sua jogada" : "sua resposta");
            esperando = 1;
            clearTimeout(tempoEspera);
            tempoEspera = setTimeout(() => { if (esperando) { soltar(); if (!tocando) limparCentro(); FRUI.avisar("O painel do mestre não respondeu. Ele precisa estar aberto e conectado."); desenhar(); desenharChamada(true); } }, 9000);
        }
        ctx.pedir(p);
        if (!ctx.mestre) { desenhar(); desenharChamada(true); }
    }
    // o pedido não deu certo: a pessoa pode tentar de novo
    function soltar() { esperando = 0; minhaIni = null; escolha = ""; segura = 0; }
    // chamada quando o painel responde ao pedido (erro vazio = deu certo)
    function resposta(erro) {
        esperando = 0;
        clearTimeout(tempoEspera);
        if (erro) { FRUI.avisar(erro); soltar(); if (!tocando) limparCentro(); }
        desenhar();
        desenharChamada(true);
    }

    /* ---------- cartas ---------- */

    function fotoHtml(k) {
        const f = k.foto ? ctx.foto(k.id) : "";
        return f ? `<img src="${esc(fotoLeve(f))}" alt="" draggable="false" decoding="async">` : `<span class="mj-letra">${esc((k.nome[0] || "?").toUpperCase())}</span>`;
    }
    function barra(id, tipo, valor) {
        const chave = id + tipo, antes = pct[chave] === undefined ? valor : pct[chave];
        pct[chave] = valor;
        return `<span class="mj-barra ${tipo}"><i style="transform:scaleX(${antes / 100})" data-ate="${valor}"></i></span>`;
    }
    function escorrer(no) {
        const b = [...no.querySelectorAll("[data-ate]")];
        if (b.length) requestAnimationFrame(() => requestAnimationFrame(() => b.forEach(x => { x.style.transform = `scaleX(${x.dataset.ate / 100})`; })));
    }
    // troca o conteúdo só quando ele muda de verdade
    function trocar(no, html) {
        if (no.__html === html) return false;
        no.__html = html;
        no.innerHTML = html;
        escorrer(no);
        return true;
    }

    // Uma carta é criada uma vez e depois só recebe o que mudou. A foto não é tocada.
    function cartaNo(k) {
        let no = nos.get(k.id);
        if (!no) {
            no = document.createElement("button");
            no.type = "button";
            no.dataset.mj = "alvo";
            no.dataset.id = k.id;
            no.innerHTML = `<span class="mj-foto"><span class="mj-img"></span><span class="mj-sobre"></span></span><span class="mj-info"></span>`;
            nos.set(k.id, no);
        }
        const vez = v.atual === k.id;
        const cls = ["mj-carta", timeDe(k), vez ? "vez" : "", k.caido ? "caido" : "", k.morto ? "morto" : "", k.fora ? "fora" : "", no.classList.contains("golpe") ? "golpe" : "", no.classList.contains("ini-rola") ? "ini-rola" : "", no.classList.contains("arrastando") ? "arrastando" : ""].filter(Boolean).join(" ");
        if (no.className !== cls) no.className = cls;
        no.style.setProperty("--cor", k.cor || "");
        if (!k.cor) no.style.removeProperty("--cor");
        no.setAttribute("aria-label", `${k.nome}, ${k.morto ? "morto" : k.caido ? "nocauteado" : `vida ${k.vidaPct}%`}${vez ? ", é a vez" : ""}`);
        const [img, sobre] = no.firstChild.children, espera = v.fase === "iniciativa" && k.ini === null ? "girando…" : v.fase === "mao" && k.mao && !k.mao.pronto ? "escolhendo…" : k.fora ? "fora do ar" : "";
        trocar(img, fotoHtml(k));
        trocar(sobre, `${k.ini !== undefined && k.ini !== null ? `<em class="mj-ini" title="Iniciativa">${k.ini}</em>` : ""}${espera ? `<em class="mj-espera">${espera}</em>` : ""}${k.caido ? `<em class="mj-queda">${k.morto ? "Morto" : "Nocauteado"}</em>` : ""}${k.conds.length ? `<span class="mj-conds">${k.conds.map(x => `<i class="${x.bom ? "bom" : ""}">${esc(x.nome)}${x.rod ? ` (${x.rod})` : ""}</i>`).join("")}</span>` : ""}`);
        const chave = [k.nome, k.vidaPct, k.vida, k.vidaMax, k.energia, k.energiaMax].join("|");
        if (no.__info !== chave) {
            no.__info = chave;
            no.lastChild.innerHTML = `<strong>${esc(k.nome)}</strong><span class="mj-vida">${barra(k.id, "vida", k.vidaPct)}${k.vidaMax !== undefined ? `<b>${k.vida}<small>/${k.vidaMax}</small></b>` : ""}</span>${k.energiaMax !== undefined ? barra(k.id, "energia", Math.round(k.energia / Math.max(1, k.energiaMax) * 100)) : ""}`;
            escorrer(no.lastChild);
        }
        return no;
    }
    function ladoDesenhar(area, cartas, vazio) {
        const quer = cartas.map(cartaNo);
        [...area.children].forEach(x => { if (quer.indexOf(x) < 0) x.remove(); });
        quer.forEach((x, i) => { if (area.children[i] !== x) area.insertBefore(x, area.children[i] || null); });
        if (!quer.length) area.innerHTML = `<p>${vazio}</p>`;
    }
    function posicionar() {
        if (!v || !partes.mesa || !el.offsetParent && !document.body.classList.contains("mesa-cheia")) return;
        const cheia = document.body.classList.contains("mesa-cheia"), areas = [partes.jog, partes.npc], qtd = areas.map(a => a.querySelectorAll(".mj-carta").length), maior = Math.max(...qtd);
        const larg = areas[0].clientWidth, alt = cheia ? Math.max(270, window.innerHeight - 400) : larg < 300 ? (maior > 4 ? 430 : 330) : maior > 10 ? 400 : maior > 4 ? 350 : 262;
        if (!larg) return;
        areas.forEach((area, i) => {
            const f = formacao(qtd[i], larg, alt, cheia ? 158 : 126);
            area.style.height = Math.max(120, f.alt) + "px";
            area.classList.toggle("media", f.w < 104 && f.w >= 74);
            area.classList.toggle("mini", f.w < 74);
            area.style.setProperty("--w", f.w + "px");
            [...area.querySelectorAll(".mj-carta")].forEach((c, k) => { c.style.transform = `translate(${f.pos[k].x}px, ${f.pos[k].y}px) rotate(${f.pos[k].r}deg) scale(var(--z, 1))`; });
        });
    }

    function situacao() {
        const eu = minha();
        if (v.fase === "livre") return ctx.mestre ? ["Mesa aberta", "Chame a iniciativa quando o combate começar."] : ["Mesa aberta", "Clique em alguém para testar uma perícia ou ajudar com uma habilidade."];
        if (v.fase === "iniciativa") return ["Iniciativa", "Falta girar: " + v.cartas.filter(k => k.ini === null).map(k => k.nome).join(", ") + "."];
        if (v.fase === "mao") return ["Escolha das cartas", "Falta escolher: " + v.cartas.filter(k => k.mao && !k.mao.pronto).map(k => k.nome).join(", ") + "."];
        const t = carta(v.atual), nome = t ? t.nome : "";
        const defesa = !ctx.mestre && eu && eu.respostas ? eu.respostas.map(r => r.tipo) : [];
        if (defesa.indexOf("bloquear") >= 0) return ["Acertaram você!", "Quer se defender? Escolha antes de a barra acabar."];
        if (defesa.indexOf("contra") >= 0) return ["Erraram você feio!", "Quer contra-atacar? Escolha antes de a barra acabar."];
        if (defesa.indexOf("impeto") >= 0) return ["Não deu certo", "Quer gastar 1 de ímpeto e rolar de novo? Escolha antes de a barra acabar."];
        if (eu && eu.id === v.atual) return ["Sua vez!", eu.acoes ? "Clique em um inimigo ou aliado para agir. Depois da ação, o turno passa sozinho." : "Feito! O turno já vai passar."];
        return [`Vez de ${nome}`, ctx.mestre ? (t && t.lado === "npc" ? "Clique em um alvo para agir por essa carta." : "Quem joga é a pessoa. Se ela sumir, você pode agir por ela.") : "Espere a sua vez. Dá para usar habilidades de reação."];
    }

    function heroi() {
        const k = minha();
        if (!k) return "";
        const est = ctx.estado(k.id), linha = (rot, tipo, a, m) => `<div class="mj-rec"><span>${rot}</span>${barra("eu" + k.id, tipo, Math.round(a / Math.max(1, m) * 100))}<b>${a}/${m}</b></div>`;
        const cb = est ? FR.combate(est) : null;
        const gastos = turnos() && k.id === v.atual ? `<span class="mj-gastos"><i class="${k.acoes ? "on" : ""}">Ação${k.acoes > 1 ? " ×" + k.acoes : ""}</i><i class="${k.mov ? "on" : ""}">Movimento</i><i class="${k.livre ? "on" : ""}">Livre</i><i class="${k.reacao ? "on" : ""}">Reação</i></span>` : "";
        return `<div class="mj-heroi"><div class="mj-foto grande">${fotoHtml(k)}</div><div class="mj-heroi-info"><strong>${esc(k.nome)}</strong>${linha("Vida", "vida", k.vida, k.vidaMax)}${linha("Energia", "energia", k.energia, k.energiaMax)}
            <span class="mj-heroi-nums">${cb ? `Defesa ${cb.defesa}, ataque ${FR.sinal(cb.ataque)}` : ""}${gastos}</span></div></div>`;
    }

    function maoHtml() {
        const k = minha(), est = k && ctx.estado(k.id);
        if (!est || v.fase === "iniciativa" || v.fase === "mao") return "";
        const nomes = turnos() && k.mao ? k.mao.sorteadas.concat(k.mao.escolhida || []) : null;
        const lista = C.habilidadesValidas(est).filter(x => !nomes || nomes.indexOf(x.h.nome) >= 0);
        if (!lista.length) return "";
        return `<div class="mj-mao"><h3>${nomes ? "Sua mão neste combate" : "Suas habilidades"}</h3><div class="mj-mao-cartas">${lista.map(({ h }) => cartaHab(est, h, h.nome === (k.mao || {}).escolhida && nomes ? "escolhida" : "")).join("")}</div>
            ${nomes && k.mao.faltam ? `<p class="nota">Você entrou com ${lista.length} ${lista.length === 1 ? "habilidade" : "habilidades"}. O mínimo combinado é ${C.MAO_TOTAL}: complete a sua ficha antes do próximo combate.</p>` : ""}</div>`;
    }
    function cartaHab(est, h, cls, atributos) {
        const tag = atributos ? "button" : "div", custo = C.custoDe(h, FR.nivel(est), false);
        return `<${tag} class="mj-hab ${C.tipoHabilidade(h)} ${cls || ""}"${atributos ? ` type="button" ${atributos}` : ""}><em>${custo || "0"}</em><strong>${esc(h.nome)}</strong><small>${esc(tagsHabilidade(h, false))}</small><p>${esc(String(h.descricao || "").slice(0, 150))}</p></${tag}>`;
    }

    function respostasHtml() {
        const lista = [];
        v.cartas.forEach(k => { if (k.respostas && (ctx.mestre ? k.lado === "npc" || k.fora || !k.dono : k.id === ctx.meu())) k.respostas.forEach(r => lista.push([k, r])); });
        if (!lista.length) return "";
        const ev = id => v.eventos.find(e => e.id === id) || {};
        const texto = { impeto: "Usar ímpeto e rolar de novo", bloquear: "Bloquear (leva metade)", desviar: "Desviar (não leva nada, mas é difícil)", contra: "Contra-atacar" };
        return `<div class="mj-respostas">${lista.map(([k, r]) => `<button type="button" class="btn-mini${r.tipo === "impeto" ? " neutro" : ""}" data-mj="responder" data-id="${esc(k.id)}" data-r="${r.tipo}" data-ev="${esc(r.evento)}"${esperando ? " disabled" : ""}>${ctx.mestre ? esc(k.nome) + ": " : ""}${texto[r.tipo]}${ev(r.evento).titulo ? ` <small>(${esc(ev(r.evento).titulo)})</small>` : ""}</button>`).join("")}${[...new Set(lista.map(([k]) => k.id))].map(id => `<button type="button" class="btn-mini neutro" data-mj="dispensar" data-id="${esc(id)}"${esperando ? " disabled" : ""}>Deixar passar${ctx.mestre && lista.some(([k]) => k.id !== id) ? ` (${esc(nomeDe(id))})` : ""}</button>`).join("")}</div>`;
    }

    // Barrinha que mostra quanto falta para o turno passar sozinho
    function passaHtml() {
        if (!v.passa) { passa = { chave: "", desde: 0 }; return ""; }
        if (passa.chave !== v.passa.chave) passa = { chave: v.passa.chave, desde: Date.now() };
        return `<span class="mj-passa" title="O turno passa sozinho"><i style="animation-duration:${v.passa.ms}ms;animation-delay:-${Math.min(v.passa.ms, Date.now() - passa.desde)}ms"></i></span>`;
    }

    /* ---------- desenho ---------- */

    function montar() {
        const mais = lado => ctx.mestre ? `<button type="button" class="mj-mais" data-mj="mais" data-lado="${lado}" title="Colocar uma carta deste lado">+ Carta</button>` : "";
        el.innerHTML = `<div class="mj${ctx.mestre ? " mestre-mesa" : ""}"><div class="mj-topo"><div data-p="heroi"></div><div class="mj-situacao" data-p="situacao"></div><div class="mj-botoes" data-p="botoes"></div></div>
            <div data-p="ordem"></div><div data-p="respostas"></div>
            <div class="mj-mesa" data-p="mesa"><svg class="mj-fenda" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true"><path class="halo" d="M22,0 L15,14 L25,30 L14,47 L24,62 L16,80 L21,100"/><path d="M22,0 L15,14 L25,30 L14,47 L24,62 L16,80 L21,100"/></svg>
                <section class="mj-lado"><h3>Jogadores e aliados${mais("esq")}</h3><div class="mj-cartas" data-p="jog"></div></section>
                <section class="mj-lado"><h3>${mais("dir")}NPCs e inimigos</h3><div class="mj-cartas" data-p="npc"></div></section>
                <div class="mj-centro" data-p="centro" aria-live="polite"></div></div>
            <div data-p="mao"></div><div data-p="registro"></div></div>`;
        el.querySelectorAll("[data-p]").forEach(x => { partes[x.dataset.p] = x; });
        partes.raiz = el.firstChild;
    }

    function desenhar() {
        if (!v) { el.innerHTML = ""; nos.clear(); Object.keys(partes).forEach(k => { delete partes[k]; }); return; }
        if (!partes.mesa) montar();
        const [titulo, sub] = situacao(), eu = minha(), minhaVez = !!eu && turnos() && eu.id === v.atual;
        partes.raiz.classList.toggle("minha-vez", minhaVez);
        trocar(partes.heroi, heroi());
        trocar(partes.situacao, `<strong>${esc(titulo)}</strong><span>${esc(sub)}</span>${turnos() ? `<small>Rodada ${v.rodada}</small>` : ""}`);
        const barraPassa = passaHtml();
        if (partes.situacao.__passa !== passa.chave || !partes.situacao.querySelector(".mj-passa")) {
            partes.situacao.__passa = passa.chave;
            partes.situacao.querySelectorAll(".mj-passa").forEach(x => x.remove());
            partes.situacao.insertAdjacentHTML("beforeend", barraPassa);
        }
        trocar(partes.botoes, `${minhaVez && eu.acoes ? `<button type="button" data-mj="passar"${esperando ? " disabled" : ""}>Passar a vez</button>` : ""}<button type="button" class="neutro btn-mini" data-mj="cheia">${document.body.classList.contains("mesa-cheia") ? "Sair da tela cheia" : "Tela cheia"}</button>`);
        trocar(partes.ordem, turnos() ? `<ol class="mj-ordem">${v.cartas.map(k => `<li class="${timeDe(k)}${k.id === v.atual ? " vez" : ""}${k.caido ? " caido" : ""}${k.morto ? " morto" : ""}">${esc(k.nome)}</li>`).join("")}</ol>` : "");
        trocar(partes.respostas, respostasHtml());
        ladoDesenhar(partes.jog, v.cartas.filter(k => k.esquerda), "Ninguém conectado ainda.");
        ladoDesenhar(partes.npc, v.cartas.filter(k => !k.esquerda), "Ninguém deste lado por enquanto.");
        [...nos.keys()].forEach(id => { if (!carta(id)) nos.delete(id); });
        trocar(partes.mao, maoHtml());
        trocar(partes.registro, v.eventos.length ? `<ul class="mj-registro">${v.eventos.slice(0, 6).map(e => `<li class="${e.critico ? "critico" : e.desastre ? "desastre" : ""}">${e.total !== undefined ? `<b>${e.total}</b>` : ""}<span>${esc(e.texto)}</span></li>`).join("")}</ul>` : "");
        posicionar();
    }

    /* ---------- jogadas na tela ---------- */

    let pousarCentro = null, rolouEm = 0;
    // O dado do centro começa a rolar no clique e pousa quando o resultado chega
    function rolarCentro(de, titulo) {
        const c = partes.centro;
        if (!c) return;
        rolouEm = Date.now();
        c.innerHTML = `<div class="mj-jogada rolando"><div class="dado">${HEX}<b></b></div><strong>${esc(nomeDe(de))}: ${esc(titulo)}</strong><span>rolando…</span></div>`;
        pousarCentro = FRUI.tombarDado(c.querySelector(".dado"));
    }
    function limparCentro() { rolouEm = 0; pousarCentro = null; if (partes.centro) partes.centro.innerHTML = ""; }
    function mostrarCentro(e) {
        const c = partes.centro;
        if (!c) return;
        const passa = e.tipo === "pericia" || e.tipo === "bloqueio", grau = e.critico ? "Crítico!" : e.desastre ? "Desastre" : e.sucesso === null || e.cura ? "" : e.sucesso ? (passa ? "Passou" : "Acertou") : passa ? "Falhou" : "Errou";
        const cls = `mj-jogada${e.critico ? " critico" : e.desastre ? " desastre" : ""}`, conta = [grau, e.d20 !== undefined ? `d20 [${e.dados.join(", ")}]${e.bonus === null ? "" : " " + FR.sinal(e.bonus)}` : "", e.detalhe].filter(Boolean).join(", ");
        const j = c.querySelector(".mj-jogada.rolando");
        if (j && pousarCentro && e.total !== undefined) {
            j.className = cls;
            j.querySelector("strong").textContent = `${nomeDe(e.de)}: ${e.titulo}`;
            j.querySelector("span").textContent = conta;
            pousarCentro(e.total);
        } else c.innerHTML = `<div class="${cls}">${e.total !== undefined ? `<div class="dado">${HEX}<b>${e.total}</b></div>` : ""}<strong>${esc(nomeDe(e.de))}: ${esc(e.titulo)}</strong><span>${esc(conta)}</span></div>`;
        pousarCentro = null;
        rolouEm = 0;
    }
    function tocarFila() {
        if (tocando || !fila.length) return;
        const e = fila.shift();
        tocando = e;
        const revelar = () => {
            mostrarCentro(e);
            (e.alvos || []).forEach(a => {
                const alvo = nos.get(a.id);
                if (!alvo) return;
                const f = document.createElement("span");
                f.className = "mj-flutua " + (a.dano ? "dano" : a.cura ? "cura" : a.ok ? "efeito" : "erro");
                f.textContent = a.dano ? "−" + a.dano : a.cura ? "+" + a.cura : a.ok ? a.cond || "" : "errou";
                if (f.textContent) { alvo.appendChild(f); setTimeout(() => f.remove(), 2100); }
                if (a.dano) { alvo.classList.add("golpe"); setTimeout(() => alvo.classList.remove("golpe"), 450); }
            });
        };
        let espera = 0;
        if (!parado() && e.d20 !== undefined) {
            if (!pousarCentro) rolarCentro(e.de, e.titulo);
            espera = Math.max(80, 400 - (Date.now() - rolouEm)); // o tempo que o pedido levou para ir e voltar já conta
            setTimeout(revelar, espera);
        } else revelar();
        setTimeout(() => {
            tocando = false;
            if (!fila.length) limparCentro();
            tocarFila();
        }, espera + (fila.length ? 700 : 1500));
    }
    // Iniciativa: cada carta rola o próprio dado, todas quase juntas, em vez de uma fila no centro
    function iniciativaNaCarta(e, i) {
        const no = nos.get(e.de);
        if (!no || parado()) return;
        const d = document.createElement("span");
        d.className = "mj-dadinho dado";
        d.style.animationDelay = i * 60 + "ms";
        d.innerHTML = `${HEX}<b></b>`;
        no.querySelectorAll(".mj-dadinho").forEach(x => x.remove());
        no.firstChild.appendChild(d);
        no.classList.add("ini-rola");
        const pousar = FRUI.tombarDado(d);
        setTimeout(() => pousar(e.total), 420 + i * 60);
        setTimeout(() => { d.remove(); no.classList.remove("ini-rola"); }, 1250 + i * 60);
    }

    /* ---------- escolher a ação ---------- */

    function fecharFolha() { if (folha) folha.remove(); folha = null; ui.alvo = ""; ui.multi = null; }
    function abrirFolha(id) {
        const k = carta(id);
        if (!k) return;
        if (!ctx.mestre && (v.fase === "iniciativa" || v.fase === "mao")) { FRUI.avisar("Espere a ordem do combate ficar pronta."); return; }
        const eu = minha();
        if (!ctx.mestre && !eu) { FRUI.avisar("Sua carta ainda não está neste combate. Peça para o mestre colocar."); return; }
        ui.alvo = id;
        ui.multi = null; ui.extras = []; ui.modo = ""; ui.mod = 0;
        if (ctx.mestre) { const npc = v.cartas.find(x => x.lado === "npc" && !x.caido && x.id !== id) || v.cartas[0]; ui.ator = turnos() ? v.atual : npc.id; } else ui.ator = eu.id;
        const outro = carta(ui.ator).inimigo !== k.inimigo;
        ui.aba = turnos() && outro ? "ataque" : turnos() || !outro ? "hab" : "pericia";
        desenharFolha();
    }

    // Por que esta ação não dá agora ("" = dá)
    function impedido(ator, execucao, custo) {
        if (ator.caido) return ator.morto ? "quem morreu não age" : "nocauteado não age até receber uma cura";
        if (custo > ator.energia) return "falta energia";
        if (!turnos()) return "";
        if (execucao === "Reação") return ator.reacao ? "" : "reação já usada";
        if (ator.id !== v.atual) return "espere a vez";
        if (execucao === "Livre") return ator.livre ? "" : "habilidade livre já usada";
        if (execucao === "Movimento") return ator.mov ? "" : "movimento já usado";
        if (!ator.acoes) return "ação já usada";
        return execucao === "Completa" && !ator.mov ? "precisa do movimento" : "";
    }

    function desenharFolha() {
        const alvo = carta(ui.alvo), ator = carta(ui.ator), est = ator && ctx.estado(ator.id);
        if (!alvo || !ator || !est) { fecharFolha(); return; }
        const cb = FR.combate(est), si = ator.id === alvo.id, contra = ator.inimigo !== alvo.inimigo;
        const botao = (acao, extra, titulo, sub, nao, cls) => `<button type="button" class="mj-acao ${cls || ""}" data-mj="${acao}" ${extra}${nao || esperando ? " disabled" : ""}><strong>${titulo}</strong><small>${nao ? esc(nao) : sub}</small></button>`;
        let corpo = "";
        if (ui.multi) {
            const h = est.habilidades.find(x => x.nome === ui.multi.nome), ef = h ? C.efeitosDe(h, ui.multi.aprimorada) : { buffs: [], debuffs: [] }, soRuim = !!(ef.dano || ef.debuffs.length) && !(ef.cura || ef.buffs.length);
            corpo = `<p class="nota" style="margin-top:0">${esc(ui.multi.nome)} pega vários alvos. Marque quem mais entra.</p><div class="mj-extras">${v.cartas.filter(k => !k.morto && !(soRuim && k.id === ator.id)).map(k => `<button type="button" class="mj-extra${ui.extras.indexOf(k.id) >= 0 ? " on" : ""}" data-mj="extra" data-id="${esc(k.id)}" aria-pressed="${ui.extras.indexOf(k.id) >= 0}">${esc(k.nome)}</button>`).join("")}</div>
                <div class="botoes"><button type="button" class="cheio" data-mj="multi-ok"${ui.extras.length && !esperando ? "" : " disabled"}>Rodar em ${ui.extras.length} ${ui.extras.length === 1 ? "alvo" : "alvos"}</button><button type="button" class="neutro" data-mj="multi-nao">Voltar</button></div>`;
        } else if (ui.aba === "ataque") {
            const arma = String(est.campos["arma-nome"] || "").trim() || "Ataque básico";
            corpo = botao("atacar", "", `${esc(arma)} ${FR.sinal(cb.ataque)}`, `Dano ${esc(cb.danoTexto)}. Rola contra a defesa de ${esc(alvo.nome)}.`, !turnos() ? "o mestre precisa chamar a iniciativa" : si ? "escolha outra pessoa" : alvo.morto ? "esse alvo já morreu" : impedido(ator, "Padrão", 0), "ataque");
        } else if (ui.aba === "hab") {
            const mao = turnos() && ator.mao ? ator.mao.sorteadas.concat(ator.mao.escolhida || []) : null;
            const lista = C.habilidadesValidas(est).filter(x => !mao || mao.indexOf(x.h.nome) >= 0);
            corpo = lista.map(({ h }) => {
                const um = (x, apr) => {
                    const custo = C.custoDe(h, FR.nivel(est), apr), tipo = C.tipoHabilidade(h, apr), e = C.efeitosDe(h, apr);
                    const leva = !!(e.dano || e.debuffs.length) && (contra || !(e.cura || e.buffs.length));
                    const nao = alvo.morto ? "não funciona em quem já morreu" : leva && !turnos() ? "o mestre precisa chamar a iniciativa" : leva && si ? "escolha outra pessoa" : impedido(ator, h.execucao, custo);
                    return botao("hab", `data-n="${esc(h.nome)}"${apr ? ` data-apr="1"` : ""}`, `${esc(h.nome)}${apr ? " (aprimorada)" : ""} <em>${custo} de energia</em>`, esc(tagsHabilidade(h, apr)) + (x.descricao ? `<br>${esc(String(x.descricao).slice(0, 180))}` : ""), nao, tipo);
                };
                return um(h, false) + (h.ngc ? um(h.ngc, true) : "");
            }).join("") || `<p class="nota">Sem habilidades por aqui.</p>`;
        } else {
            const nao = impedido(ator, "Padrão", 0);
            corpo = `<p class="nota" style="margin-top:0">${nao ? esc(nao[0].toUpperCase() + nao.slice(1)) + "." : contra ? `${esc(alvo.nome)} resiste ao teste.` : "Teste aberto: o mestre diz o que acontece com o resultado."}</p><div class="mj-pericias">${FR.PERICIAS.map(p => `<button type="button" class="mj-per" data-mj="per" data-p="${p.chave}"${nao || esperando ? " disabled" : ""}>${p.nome}<b>${FR.sinal(FR.bonusPericia(est, p.chave))}</b></button>`).join("")}</div>`;
        }
        const preparando = v.fase === "iniciativa" || v.fase === "mao"; // só o mestre abre a carta aqui, para tirar ou ver a ficha
        if (preparando) corpo = `<p class="nota" style="margin-top:0">Para agir, espere a ordem do combate ficar pronta.</p>`;
        const aviso = preparando || !alvo.caido ? "" : alvo.morto ? "Morto. Cura e habilidades não funcionam mais." : contra ? "Nocauteado. Qualquer dano agora mata." : "Nocauteado. Uma cura coloca de pé, e qualquer dano mata.";
        const aba = (id, rot) => `<button type="button" class="chip${ui.aba === id ? " ativo" : ""}" data-mj="aba" data-a="${id}">${rot}</button>`;
        const modo = (id, rot) => `<button type="button" class="chip${ui.modo === id ? " ativo" : ""}" data-mj="modo" data-m="${id}">${rot}</button>`;
        const topo = folha ? folha.querySelector(".mj-folha-corpo").scrollTop : 0;
        if (!folha) {
            folha = document.createElement("div");
            folha.className = "modal mj-modal";
            folha.addEventListener("click", clique);
            folha.addEventListener("change", mudou);
            document.body.appendChild(folha);
        }
        folha.innerHTML = `<div class="mj-folha" role="dialog" aria-modal="true" aria-label="Ação em ${esc(alvo.nome)}">
            <div class="mj-folha-topo"><div class="mj-foto">${fotoHtml(alvo)}</div><div><small>${si ? "Em si" : "Alvo"}</small><strong>${esc(alvo.nome)}</strong><span class="mj-barra vida"><i style="transform:scaleX(${alvo.vidaPct / 100})"></i></span>${aviso ? `<span class="mj-aviso">${aviso}</span>` : ""}</div><button type="button" class="botao-remover" data-mj="fechar" aria-label="Fechar">×</button></div>
            ${ctx.mestre ? `<div class="mj-quem">${preparando ? "" : `<div class="field"><label>Quem age</label><select data-mj-campo="ator">${v.cartas.filter(k => !k.caido || k.id === ator.id).map(k => `<option value="${esc(k.id)}"${k.id === ator.id ? " selected" : ""}>${esc(k.nome)}</option>`).join("")}</select></div>`}<button type="button" class="btn-mini neutro" data-mj="ficha">Abrir ficha</button><button type="button" class="btn-mini neutro" data-mj="lado">Mudar de lado</button>${ctx.podeTirar(alvo.id) ? `<button type="button" class="btn-mini mj-tirar" data-mj="tirar">Tirar da mesa</button>` : ""}</div>
            <div class="mj-time"><span>Esta carta é</span>${Object.entries(ctx.tipos).map(([t, rot]) => `<button type="button" class="chip ${t}" data-mj="tipo" data-t="${t}" aria-pressed="${ctx.tipo(alvo.id) === t}">${rot}</button>`).join("")}</div>` : ""}
            ${ui.multi || preparando ? "" : `<div class="mj-abas">${aba("ataque", "Atacar")}${aba("hab", "Habilidades")}${aba("pericia", "Perícias")}</div>`}
            <div class="mj-folha-corpo">${corpo}</div>
            ${preparando ? "" : `<div class="mj-rolagem">${modo("", "Normal")}${modo("vantagem", "Vantagem")}${modo("desvantagem", "Desvantagem")}<label>Bônus <input type="number" data-mj-campo="mod" value="${ui.mod}" min="-20" max="20"></label></div>`}</div>`;
        folha.querySelector(".mj-folha-corpo").scrollTop = topo;
    }

    function agir(p) {
        const de = ui.ator, alvo = ui.alvo;
        const pedido = Object.assign({ tipo: "agir", de, alvos: [alvo], modo: ui.modo, mod: ui.mod }, p);
        fecharFolha();
        pedir(pedido);
    }

    /* ---------- iniciativa e escolha da mão: aparece por cima de qualquer aba ---------- */

    function desenharChamada(forcar) {
        const k = minha(), tipo = !k ? "" : v.fase === "iniciativa" && k.ini === null ? "ini" : (v.fase === "mao" || v.fase === "turnos") && k.mao && !k.mao.pronto ? "mao" : "";
        // deixa o dado da iniciativa pousar e a quarta carta sair antes de trocar a tela
        const falta = chamada ? segura - Date.now() : 0;
        if (falta > 0) { clearTimeout(iniTimer); iniTimer = setTimeout(() => { if (v) desenharChamada(true); }, falta); return; }
        if (tipo !== "ini") minhaIni = null;
        if (tipo === chamadaTipo && !forcar) return;
        if (tipo !== chamadaTipo) escolha = "";
        chamadaTipo = tipo;
        if (!tipo) { if (chamada) chamada.remove(); chamada = null; return; }
        if (!chamada) {
            chamada = document.createElement("div");
            chamada.className = "modal mj-modal mj-chamada";
            chamada.addEventListener("click", clique);
            document.body.appendChild(chamada);
        }
        const est = ctx.estado(k.id);
        if (tipo === "ini") {
            chamada.innerHTML = `<div class="mj-convite" role="dialog" aria-modal="true" aria-label="Iniciativa"><h2>O combate vai começar</h2><p>O mestre chamou a iniciativa.</p><button type="button" class="mj-d20" data-mj="iniciativa"${esperando ? " disabled" : ""}><span class="dado">${HEX}<b>${minhaIni ? minhaIni.total : 20}</b></span><span class="mj-d20-texto">${minhaIni ? `Você tirou ${minhaIni.total}` : `Girar iniciativa ${FR.sinal(FR.combate(est).iniciativa)}`}</span></button></div>`;
            return;
        }
        const sorteadas = k.mao.sorteadas, todas = C.habilidadesValidas(est).map(x => x.h);
        const quarta = `<h3>${escolha ? `${esc(escolha)} vai com você` : "Clique na quarta carta para levar"}</h3><div class="mj-mao-cartas escolher${escolha ? " levou" : ""}">${todas.filter(h => sorteadas.indexOf(h.nome) < 0).map(h => cartaHab(est, h, escolha === h.nome ? "on" : "", `data-mj="carta" data-n="${esc(h.nome)}"${escolha ? " disabled" : ""}`)).join("")}</div>`;
        // o sorteio é desenhado uma vez só, senão a animação seria cortada no meio
        const aberta = chamada.querySelector(".mj-quarta");
        if (aberta) { aberta.innerHTML = quarta; return; }
        const quieto = parado();
        chamada.innerHTML = `<div class="mj-convite larga" role="dialog" aria-modal="true" aria-label="Escolha das cartas"><h2>Sua mão</h2><p>Clique nas cartas para virar.</p>
            <div class="mj-sorteio${quieto ? "" : " sorteando"}">${sorteadas.map((n, i) => `<div class="mj-vira${quieto ? " aberta" : ""}" style="--i:${i}">${cartaHab(est, todas.find(h => h.nome === n) || { nome: n }, "")}<button type="button" class="mj-costas" data-mj="virar" aria-label="Virar a carta ${i + 1}">${COSTAS}</button></div>`).join("")}${quieto ? "" : `<div class="mj-baralho" aria-hidden="true">${Array.from({ length: 8 }, (_, k) => `<i style="--k:${k}">${COSTAS}</i>`).join("")}</div>`}</div>
            <div class="mj-quarta"${quieto ? "" : " hidden"}>${quarta}</div></div>`;
        // quem não clicar vê as cartas virarem sozinhas, uma por uma
        clearTimeout(viraTimer);
        if (!quieto) viraTimer = setTimeout(virarProxima, 6000);
    }
    function virarProxima() {
        const no = chamada && chamada.querySelector(".mj-vira:not(.aberta) .mj-costas");
        if (no) virarCarta(no, 520);
    }
    function virarCarta(costas, depois) {
        const no = costas.parentNode;
        if (no.classList.contains("aberta")) return;
        no.classList.add("aberta");
        costas.tabIndex = -1;
        clearTimeout(viraTimer);
        if (chamada.querySelector(".mj-vira:not(.aberta)")) { viraTimer = setTimeout(virarProxima, depois || 4000); return; }
        const quarta = chamada.querySelector(".mj-quarta");
        setTimeout(() => { quarta.hidden = false; }, 650);
    }

    // O dado rola aqui na hora, sem esperar a resposta do painel, e o número vai junto no pedido
    function girarMinha() {
        if (esperando || minhaIni) return;
        const d20 = 1 + Math.floor(Math.random() * 20), total = d20 + FR.combate(ctx.estado(ctx.meu())).iniciativa, quieto = parado();
        const dado = chamada.querySelector(".dado"), texto = chamada.querySelector(".mj-d20-texto"), pousar = quieto ? x => { dado.querySelector("b").textContent = x; } : FRUI.tombarDado(dado);
        const mostrar = () => { pousar(total); texto.textContent = `Você tirou ${total}`; };
        minhaIni = { total };
        segura = Date.now() + (quieto ? 700 : 1250);
        chamada.querySelector(".mj-d20").disabled = true;
        texto.textContent = "Rolando…";
        if (quieto) mostrar(); else setTimeout(mostrar, 430);
        pedir({ tipo: "iniciativa", de: ctx.meu(), d20 });
    }

    /* ---------- cliques ---------- */

    function mudou(e) {
        const campo = e.target.dataset.mjCampo;
        if (campo === "ator") { ui.ator = e.target.value; ui.multi = null; desenharFolha(); }
        if (campo === "mod") ui.mod = FR.clamp(num(e.target.value, 0), -20, 20);
    }
    function clique(e) {
        const b = e.target.closest("[data-mj]");
        if (!b) { if (folha && e.target === folha) fecharFolha(); return; }
        const d = b.dataset;
        if (d.mj === "alvo") abrirFolha(d.id);
        else if (d.mj === "fechar") fecharFolha();
        else if (d.mj === "aba") { ui.aba = d.a; desenharFolha(); }
        else if (d.mj === "modo") { ui.modo = d.m; desenharFolha(); }
        else if (d.mj === "ficha") { const id = ui.alvo; fecharFolha(); ctx.abrir(id); }
        else if (d.mj === "tirar") { const id = ui.alvo; fecharFolha(); ctx.tirar(id); }
        else if (d.mj === "lado") { const id = ui.alvo; fecharFolha(); ctx.mudarLado(id); }
        else if (d.mj === "tipo") ctx.mudarTipo(ui.alvo, d.t);
        else if (d.mj === "mais") ctx.adicionar(d.lado === "esq");
        else if (d.mj === "atacar") agir({ acao: "ataque" });
        else if (d.mj === "per") agir({ acao: "pericia", pericia: d.p });
        else if (d.mj === "hab") {
            const h = ctx.estado(ui.ator).habilidades.find(x => x.nome === d.n);
            if (h && h.alvos === C.VARIOS) { ui.multi = { nome: d.n, aprimorada: !!d.apr }; ui.extras = [ui.alvo]; desenharFolha(); }
            else agir({ acao: "habilidade", habNome: d.n, aprimorada: !!d.apr });
        }
        else if (d.mj === "extra") { const i = ui.extras.indexOf(d.id); if (i >= 0) ui.extras.splice(i, 1); else ui.extras.push(d.id); desenharFolha(); }
        else if (d.mj === "multi-nao") { ui.multi = null; desenharFolha(); }
        else if (d.mj === "multi-ok") agir({ acao: "habilidade", habNome: ui.multi.nome, aprimorada: ui.multi.aprimorada, alvos: ui.extras.slice() });
        else if (d.mj === "passar") pedir({ tipo: "passar", de: v.atual });
        else if (d.mj === "responder") pedir({ tipo: "responder", de: d.id, resposta: d.r, evento: d.ev });
        else if (d.mj === "dispensar") pedir({ tipo: "dispensar", de: d.id });
        else if (d.mj === "iniciativa") girarMinha();
        else if (d.mj === "virar") virarCarta(b);
        else if (d.mj === "carta") { if (esperando || escolha) return; escolha = d.n; desenharChamada(true); segura = Date.now() + 600; pedir({ tipo: "carta", de: ctx.meu(), nome: escolha }); }
        else if (d.mj === "cheia") { document.body.classList.toggle("mesa-cheia"); desenhar(); }
    }
    el.addEventListener("click", clique);

    // O mestre arrasta a carta: solta do outro lado, ela fica lá; solta no mesmo lado, ela volta para o lugar
    let arrasto = null, arrastouEm = 0;
    const centroDe = no => { const r = no.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    function ladoDoPonteiro(x) { const r = partes.mesa.getBoundingClientRect(); return x < r.left + r.width / 2; }
    function marcarLado(esquerda) {
        partes.jog.parentNode.classList.toggle("recebe", esquerda === true);
        partes.npc.parentNode.classList.toggle("recebe", esquerda === false);
    }
    function soltarCarta(valeu) {
        const a = arrasto, k = a && carta(a.no.dataset.id);
        arrasto = null;
        if (!a || !a.mexeu) return;
        arrastouEm = Date.now();
        marcarLado(null);
        const antes = centroDe(a.no);
        a.no.classList.remove("arrastando");
        a.no.style.translate = "";
        if (!k) return;
        if (valeu && ladoDoPonteiro(a.x) !== k.esquerda) ctx.mudarLado(k.id);
        if (parado()) return;
        // sai de onde foi solta e desliza até o lugar dela
        a.no.style.transition = "none";
        const agora = centroDe(a.no);
        a.no.style.transition = "";
        a.no.animate([{ translate: `${antes.x - agora.x}px ${antes.y - agora.y}px`, zIndex: 20 }, { translate: "0px 0px", zIndex: 20 }], { duration: 320, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.15)" });
    }
    if (ctx.mestre) {
        el.addEventListener("pointerdown", e => {
            const no = e.target.closest(".mj-carta");
            if (!no || e.button || arrasto) return;
            arrasto = { no, dedo: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, mexeu: false };
        });
        window.addEventListener("pointermove", e => {
            const a = arrasto;
            if (!a || e.pointerId !== a.dedo) return;
            const dx = e.clientX - a.x0, dy = e.clientY - a.y0;
            if (!a.mexeu) {
                if (Math.hypot(dx, dy) < 8) return;
                a.mexeu = true;
                a.no.classList.add("arrastando");
            }
            a.x = e.clientX;
            a.no.style.translate = `${dx}px ${dy}px`;
            marcarLado(ladoDoPonteiro(a.x));
        });
        window.addEventListener("pointerup", e => { if (arrasto && e.pointerId === arrasto.dedo) soltarCarta(true); });
        window.addEventListener("pointercancel", e => { if (arrasto && e.pointerId === arrasto.dedo) soltarCarta(false); });
        // o clique que vem junto com o soltar não abre a carta
        el.addEventListener("click", e => { if (Date.now() - arrastouEm < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
    }
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (folha) fecharFolha();
        else if (document.body.classList.contains("mesa-cheia")) { document.body.classList.remove("mesa-cheia"); desenhar(); }
    });

    // a mesa muda de largura com a janela, com o menu e com a tela cheia
    if (window.ResizeObserver) { let antes = 0; new ResizeObserver(() => { const w = el.clientWidth; if (w !== antes) { antes = w; posicionar(); } }).observe(el); }
    window.addEventListener("resize", () => { if (document.body.classList.contains("mesa-cheia")) posicionar(); });

    /* ---------- entrada ---------- */

    // Recebe a mesa publicada. Devolve as jogadas novas, para quem quiser guardar no histórico.
    function atualizar(nova) {
        if (nova && !(Array.isArray(nova.cartas) && Array.isArray(nova.eventos))) nova = null;
        if (!nova) { v = null; fecharFolha(); if (chamada) chamada.remove(); chamada = null; chamadaTipo = ""; fila = []; vistos = null; desenhar(); return []; }
        // o mesmo estado chega de novo a cada sinal de vida do painel: não precisa redesenhar
        const texto = JSON.stringify(nova);
        if (v && texto === ultima) return [];
        ultima = texto;
        const primeira = vistos === null, ids = new Set(nova.eventos.map(e => e.id)), novas = primeira ? [] : nova.eventos.filter(e => !vistos.has(e.id)).reverse();
        vistos = ids;
        v = nova;
        completarMinha();
        desenhar();
        if (folha) { if (ui.alvo && carta(ui.alvo) && (ctx.mestre || v.fase !== "iniciativa" && v.fase !== "mao")) desenharFolha(); else fecharFolha(); }
        desenharChamada(false);
        const inis = novas.filter(e => e.tipo === "iniciativa");
        inis.forEach(iniciativaNaCarta);
        fila = fila.concat(novas.filter(e => e.tipo !== "iniciativa")).slice(-8);
        tocarFila();
        const vez = turnos() && !ctx.mestre && v.atual === ctx.meu() ? v.cid + v.turno : "";
        if (vez && vez !== turnoVisto && !primeira) { FRUI.avisar("É a sua vez!"); if (navigator.vibrate) { try { navigator.vibrate(120); } catch (err) { /* sem problema */ } } }
        turnoVisto = vez;
        return novas;
    }

    return { atualizar, resposta, redesenhar: desenhar, vista: () => v, esperando: () => !!esperando };
}

window.FRMesa = { criar, miniatura, fotoLeve, formacao, resumoEfeitos };
})();
