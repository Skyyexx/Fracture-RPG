/* FRACTURE — a mesa de cartas na tela, usada pela ficha e pelo painel.
   Só desenha o que recebe do motor (fracture-combate.js) e devolve os cliques como pedidos. */
(function () {
"use strict";
const num = FR.num, C = FRCombate;
const esc = s => String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parado = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const condNome = id => (FR.CONDICOES.find(c => c.id === id) || { nome: id }).nome;
const EXEC = { "": "ação padrão", "Padrão": "ação padrão", "Completa": "ação completa", "Movimento": "movimento", "Reação": "reação", "Livre": "livre" };

const HEX = `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 92,27 92,73 50,97 8,73 8,27"/><path d="M50,3 L22,65 L78,65 Z M22,65 L8,27 M78,65 L92,27 M22,65 L50,97 L78,65 M8,73 L22,65 M92,73 L78,65"/></svg>`;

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

// Resumo de uma habilidade para a carta
function tagsHabilidade(h, v) {
    const tipo = C.tipoHabilidade(Object.assign({}, h, { dano: v.dano }));
    return [EXEC[h.execucao || ""], v.dano ? `${tipo === "cura" ? "cura" : "dano"} ${v.dano}` : "", h.cond ? condNome(h.cond) : "", h.alvos === C.VARIOS ? "vários alvos" : ""].filter(Boolean).join(", ");
}

/* ctx: { mestre, meu() -> id da minha carta (ficha), estado(id) -> ficha de quem age, foto(id) -> url,
          pedir(p) -> manda { tipo, de, ... }, abrir(id) -> abre a ficha (mestre) } */
function criar(el, ctx) {
    let v = null, ultima = "", vistos = null, pct = {}, turnoVisto = "", esperando = 0, tempoEspera = null;
    const ui = { alvo: "", ator: "", aba: "ataque", modo: "", mod: 0, multi: null, extras: [] };
    let folha = null, chamada = null, chamadaTipo = "", escolha = "", fila = [], tocando = false;

    const carta = id => v ? v.cartas.find(k => k.id === id) : null;
    const minha = () => ctx.mestre ? null : carta(ctx.meu());
    const nomeDe = id => (carta(id) || { nome: "Alguém" }).nome;
    const turnos = () => !!v && v.fase === "turnos";

    /* ---------- pedidos ---------- */

    function pedir(p) {
        if (esperando) return;
        if (!ctx.mestre) {
            esperando = 1;
            clearTimeout(tempoEspera);
            tempoEspera = setTimeout(() => { if (esperando) { esperando = 0; FRUI.avisar("O painel do mestre não respondeu. Ele precisa estar aberto e conectado."); desenhar(); desenharChamada(true); } }, 9000);
        }
        ctx.pedir(p);
        if (!ctx.mestre) { desenhar(); desenharChamada(true); }
    }
    // chamada quando o painel responde ao pedido (erro vazio = deu certo)
    function resposta(erro) {
        esperando = 0;
        clearTimeout(tempoEspera);
        if (erro) FRUI.avisar(erro);
        desenhar();
        desenharChamada(true);
    }

    /* ---------- cartas ---------- */

    function fotoHtml(k) {
        const f = k.foto ? ctx.foto(k.id) : "";
        return f ? `<img src="${esc(f)}" alt="" draggable="false">` : `<span class="mj-letra">${esc((k.nome[0] || "?").toUpperCase())}</span>`;
    }
    function barra(id, tipo, valor) {
        const chave = id + tipo, antes = pct[chave] === undefined ? valor : pct[chave];
        pct[chave] = valor;
        return `<span class="mj-barra ${tipo}"><i style="width:${antes}%" data-ate="${valor}"></i></span>`;
    }
    function cartaHtml(k) {
        const vez = v.atual === k.id, cls = ["mj-carta", k.lado === "jogador" ? "jogador" : k.inimigo ? "inimigo" : "aliado", vez ? "vez" : "", k.caido ? "caido" : "", k.fora ? "fora" : "", !ctx.mestre && k.id === ctx.meu() ? "minha" : ""].filter(Boolean).join(" ");
        const numeros = k.vidaMax !== undefined ? `<b>${k.vida}<small>/${k.vidaMax}</small></b>` : "";
        const espera = v.fase === "iniciativa" && k.ini === null ? "girando…" : v.fase === "mao" && k.mao && !k.mao.pronto ? "escolhendo…" : k.fora ? "fora do ar" : k.caido ? "caiu" : "";
        return `<button type="button" class="${cls}" data-mj="alvo" data-id="${esc(k.id)}"${k.cor ? ` style="--cor:${esc(k.cor)}"` : ""} aria-label="${esc(k.nome)}, vida ${k.vidaPct}%${vez ? ", é a vez" : ""}">
            <span class="mj-foto">${fotoHtml(k)}${k.ini !== undefined && k.ini !== null ? `<em class="mj-ini" title="Iniciativa">${k.ini}</em>` : ""}${espera ? `<em class="mj-espera">${espera}</em>` : ""}
                ${k.conds.length ? `<span class="mj-conds">${k.conds.map(x => `<i class="${(FR.CONDICOES.find(c => c.id === x.id) || {}).bom ? "bom" : ""}">${esc(condNome(x.id))}${x.rod ? " " + x.rod : ""}</i>`).join("")}</span>` : ""}</span>
            <span class="mj-info"><strong>${esc(k.nome)}</strong><span class="mj-vida">${barra(k.id, "vida", k.vidaPct)}${numeros}</span>${k.energiaMax !== undefined ? barra(k.id, "energia", Math.round(k.energia / Math.max(1, k.energiaMax) * 100)) : ""}</span></button>`;
    }

    function situacao() {
        const eu = minha();
        if (v.fase === "livre") return ctx.mestre ? ["Mesa aberta", "Chame a iniciativa quando o combate começar."] : ["Mesa aberta", "Clique em alguém para testar uma perícia ou ajudar com uma habilidade."];
        if (v.fase === "iniciativa") return ["Iniciativa", "Falta girar: " + v.cartas.filter(k => k.ini === null).map(k => k.nome).join(", ") + "."];
        if (v.fase === "mao") return ["Escolha das cartas", "Falta escolher: " + v.cartas.filter(k => k.mao && !k.mao.pronto).map(k => k.nome).join(", ") + "."];
        const t = carta(v.atual), nome = t ? t.nome : "";
        if (eu && eu.id === v.atual) return ["Sua vez!", eu.acoes ? "Clique em um inimigo ou aliado para agir." : "Sua ação já foi. Encerre o turno quando terminar."];
        return [`Vez de ${nome}`, ctx.mestre ? (t && t.lado === "npc" ? "Clique em um alvo para agir por essa carta." : "Quem joga é a pessoa. Se ela sumir, você pode agir por ela.") : "Espere a sua vez. Dá para usar habilidades de reação."];
    }

    function heroi() {
        const k = minha();
        if (!k) return "";
        const est = ctx.estado(k.id), linha = (rot, tipo, a, m) => `<div class="mj-rec"><span>${rot}</span>${barra("eu" + k.id, tipo, Math.round(a / Math.max(1, m) * 100))}<b>${a}/${m}</b></div>`;
        const cb = est ? FR.combate(est) : null;
        const gastos = turnos() && k.id === v.atual ? `<span class="mj-gastos"><i class="${k.acoes ? "on" : ""}">Ação${k.acoes > 1 ? " ×" + k.acoes : ""}</i><i class="${k.mov ? "on" : ""}">Movimento</i><i class="${k.reacao ? "on" : ""}">Reação</i></span>` : "";
        return `<div class="mj-heroi"><div class="mj-foto grande">${fotoHtml(k)}</div><div class="mj-heroi-info"><strong>${esc(k.nome)}</strong>${linha("Vida", "vida", k.vida, k.vidaMax)}${linha("Energia", "energia", k.energia, k.energiaMax)}
            <span class="mj-heroi-nums">${cb ? `Defesa ${cb.defesa}, ataque ${FR.sinal(cb.ataque)}` : ""}${gastos}</span></div></div>`;
    }

    function maoHtml() {
        const k = minha(), est = k && ctx.estado(k.id);
        if (!est || v.fase === "iniciativa" || v.fase === "mao") return "";
        const nomes = turnos() && k.mao ? k.mao.sorteadas.concat(k.mao.escolhida || []) : null;
        const lista = C.habilidadesValidas(est).filter(x => !nomes || nomes.indexOf(x.h.nome) >= 0);
        if (!lista.length) return "";
        return `<div class="mj-mao"><h3>${nomes ? "Sua mão neste combate" : "Suas habilidades"}</h3><div class="mj-mao-cartas">${lista.map(({ h }) => cartaHab(h, h.nome === (k.mao || {}).escolhida && nomes ? "escolhida" : "")).join("")}</div>
            ${nomes && k.mao.faltam ? `<p class="nota">Você entrou com ${lista.length} ${lista.length === 1 ? "habilidade" : "habilidades"}. O mínimo combinado é ${C.MAO_TOTAL}: complete a sua ficha antes do próximo combate.</p>` : ""}</div>`;
    }
    function cartaHab(h, cls, atributos) {
        const tag = atributos ? "button" : "div", custo = num(h.energia, 0);
        return `<${tag} class="mj-hab ${C.tipoHabilidade(h)} ${cls || ""}"${atributos ? ` type="button" ${atributos}` : ""}><em>${custo || "0"}</em><strong>${esc(h.nome)}</strong><small>${esc(tagsHabilidade(h, h))}</small><p>${esc(String(h.descricao || "").slice(0, 150))}</p></${tag}>`;
    }

    function respostasHtml() {
        const lista = [];
        v.cartas.forEach(k => { if (k.respostas && (ctx.mestre ? k.lado === "npc" || k.fora || !k.dono : k.id === ctx.meu())) k.respostas.forEach(r => lista.push([k, r])); });
        if (!lista.length) return "";
        const ev = id => v.eventos.find(e => e.id === id) || {};
        const texto = { impeto: "Usar ímpeto e rolar de novo", bloquear: "Bloquear (metade do dano se passar)", contra: "Contra-atacar" };
        return `<div class="mj-respostas">${lista.map(([k, r]) => `<button type="button" class="btn-mini${r.tipo === "impeto" ? " neutro" : ""}" data-mj="responder" data-id="${esc(k.id)}" data-r="${r.tipo}" data-ev="${esc(r.evento)}"${esperando ? " disabled" : ""}>${ctx.mestre ? esc(k.nome) + ": " : ""}${texto[r.tipo]}${ev(r.evento).titulo ? ` <small>(${esc(ev(r.evento).titulo)})</small>` : ""}</button>`).join("")}</div>`;
    }

    /* ---------- desenho ---------- */

    function desenhar() {
        if (!v) { el.innerHTML = ""; return; }
        const [titulo, sub] = situacao(), eu = minha(), jog = v.cartas.filter(k => k.lado === "jogador"), npc = v.cartas.filter(k => k.lado !== "jogador");
        const minhaVez = !!eu && turnos() && eu.id === v.atual;
        const ordem = v.fase === "turnos" ? `<ol class="mj-ordem">${v.cartas.map(k => `<li class="${k.lado === "jogador" ? "jogador" : k.inimigo ? "inimigo" : "aliado"}${k.id === v.atual ? " vez" : ""}${k.caido ? " caido" : ""}">${esc(k.nome)}</li>`).join("")}</ol>` : "";
        el.innerHTML = `<div class="mj${minhaVez ? " minha-vez" : ""}">
            <div class="mj-topo">${heroi()}<div class="mj-situacao"><strong>${esc(titulo)}</strong><span>${esc(sub)}</span>${turnos() ? `<small>Rodada ${v.rodada}</small>` : ""}</div>
                <div class="mj-botoes">${minhaVez ? `<button type="button" class="cheio" data-mj="passar"${esperando ? " disabled" : ""}>Encerrar meu turno</button>` : ""}<button type="button" class="neutro btn-mini" data-mj="cheia">${document.body.classList.contains("mesa-cheia") ? "Sair da tela cheia" : "Tela cheia"}</button></div></div>
            ${ordem}${respostasHtml()}
            <div class="mj-mesa"><svg class="mj-fenda" viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden="true"><path d="M22,0 L15,14 L25,30 L14,47 L24,62 L16,80 L21,100"/></svg>
                <section class="mj-lado"><h3>Jogadores</h3><div class="mj-cartas">${jog.map(cartaHtml).join("") || `<p>Ninguém conectado ainda.</p>`}</div></section>
                <section class="mj-lado"><h3>NPCs e inimigos</h3><div class="mj-cartas">${npc.map(cartaHtml).join("") || `<p>Ninguém deste lado por enquanto.</p>`}</div></section>
                <div class="mj-centro" aria-live="polite"></div></div>
            ${maoHtml()}
            ${v.eventos.length ? `<ul class="mj-registro">${v.eventos.slice(0, 6).map(e => `<li class="${e.critico ? "critico" : e.desastre ? "desastre" : ""}">${e.total !== undefined ? `<b>${e.total}</b>` : ""}<span>${esc(e.texto)}</span></li>`).join("")}</ul>` : ""}</div>`;
        // as barras partem do valor antigo e escorrem até o novo
        requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll("[data-ate]").forEach(b => { b.style.width = b.dataset.ate + "%"; })));
        if (tocando) mostrarCentro(tocando, true);
    }

    /* ---------- jogadas na tela ---------- */

    function mostrarCentro(e, pronto) {
        const c = el.querySelector(".mj-centro");
        if (!c) return;
        const grau = e.critico ? "Crítico!" : e.desastre ? "Desastre" : e.sucesso === null || e.cura ? "" : e.tipo === "iniciativa" ? "" : e.sucesso ? (e.tipo === "pericia" || e.tipo === "bloqueio" ? "Passou" : "Acertou") : (e.tipo === "pericia" || e.tipo === "bloqueio" ? "Falhou" : "Errou");
        const dado = e.total !== undefined;
        c.innerHTML = `<div class="mj-jogada${e.critico ? " critico" : e.desastre ? " desastre" : ""}${pronto ? "" : " rolando"}">${dado ? `<div class="dado">${HEX}<b>${pronto ? e.total : "?"}</b></div>` : ""}<strong>${esc(nomeDe(e.de))}: ${esc(e.titulo)}</strong><span>${pronto ? esc([grau, e.d20 !== undefined ? `d20 [${e.dados.join(", ")}]${e.bonus === null ? "" : " " + FR.sinal(e.bonus)}` : "", e.detalhe].filter(Boolean).join(", ")) : "rolando…"}</span></div>`;
    }
    function tocarFila() {
        if (tocando || !fila.length) return;
        const e = fila.shift();
        tocando = e;
        const revelar = () => {
            mostrarCentro(e, true);
            (e.alvos || []).forEach(a => {
                const alvo = [...el.querySelectorAll(".mj-carta")].find(x => x.dataset.id === a.id);
                if (!alvo) return;
                const f = document.createElement("span");
                f.className = "mj-flutua " + (a.dano ? "dano" : a.cura ? "cura" : a.ok ? "efeito" : "erro");
                f.textContent = a.dano ? "−" + a.dano : a.cura ? "+" + a.cura : a.ok ? (a.cond ? condNome(a.cond) : "") : "errou";
                if (f.textContent) alvo.appendChild(f);
                if (a.dano) alvo.classList.add("golpe");
            });
        };
        const rola = !parado() && e.d20 !== undefined;
        if (rola) { mostrarCentro(e, false); setTimeout(revelar, 550); } else revelar();
        setTimeout(() => {
            tocando = false;
            const c = el.querySelector(".mj-centro");
            if (c && !fila.length) c.innerHTML = "";
            tocarFila();
        }, (rola ? 550 : 0) + (fila.length > 2 ? 900 : 2600));
    }

    /* ---------- escolher a ação ---------- */

    function fecharFolha() { if (folha) folha.remove(); folha = null; ui.alvo = ""; ui.multi = null; }
    function abrirFolha(id) {
        const k = carta(id);
        if (!k) return;
        if (v.fase === "iniciativa" || v.fase === "mao") { FRUI.avisar("Espere a ordem do combate ficar pronta."); return; }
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
        if (ator.caido) return "caído";
        if (custo > ator.energia) return "falta energia";
        if (!turnos()) return "";
        if (execucao === "Reação") return ator.reacao ? "" : "reação já usada";
        if (ator.id !== v.atual) return "espere a vez";
        if (execucao === "Livre") return "";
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
            const h = est.habilidades.find(x => x.nome === ui.multi.nome), dano = h && C.tipoHabilidade(h) === "dano";
            corpo = `<p class="nota" style="margin-top:0">${esc(ui.multi.nome)} pega vários alvos. Marque quem mais entra.</p><div class="mj-extras">${v.cartas.filter(k => !(dano && (k.caido || k.id === ator.id))).map(k => `<button type="button" class="mj-extra${ui.extras.indexOf(k.id) >= 0 ? " on" : ""}" data-mj="extra" data-id="${esc(k.id)}" aria-pressed="${ui.extras.indexOf(k.id) >= 0}">${esc(k.nome)}</button>`).join("")}</div>
                <div class="botoes"><button type="button" class="cheio" data-mj="multi-ok"${ui.extras.length && !esperando ? "" : " disabled"}>Rodar em ${ui.extras.length} ${ui.extras.length === 1 ? "alvo" : "alvos"}</button><button type="button" class="neutro" data-mj="multi-nao">Voltar</button></div>`;
        } else if (ui.aba === "ataque") {
            const arma = String(est.campos["arma-nome"] || "").trim() || "Ataque básico";
            corpo = botao("atacar", "", `${esc(arma)} ${FR.sinal(cb.ataque)}`, `Dano ${esc(cb.danoTexto)}. Rola contra a defesa de ${esc(alvo.nome)}.`, !turnos() ? "o mestre precisa chamar a iniciativa" : si ? "escolha outra pessoa" : alvo.caido ? "esse alvo já caiu" : impedido(ator, "Padrão", 0), "ataque");
        } else if (ui.aba === "hab") {
            const mao = turnos() && ator.mao ? ator.mao.sorteadas.concat(ator.mao.escolhida || []) : null;
            const lista = C.habilidadesValidas(est).filter(x => !mao || mao.indexOf(x.h.nome) >= 0);
            corpo = lista.map(({ h }) => {
                const um = (x, apr) => {
                    const custo = Math.max(0, num(x.energia, 0)), tipo = C.tipoHabilidade(Object.assign({}, h, { dano: x.dano })), k = FR.CONDICOES.find(c => c.id === h.cond);
                    const ofensiva = tipo === "dano" || (tipo === "efeito" && k && !k.bom && contra);
                    const nao = ofensiva && !turnos() ? "o mestre precisa chamar a iniciativa" : tipo === "dano" && alvo.caido ? "esse alvo já caiu" : impedido(ator, h.execucao, custo);
                    return botao("hab", `data-n="${esc(h.nome)}"${apr ? ` data-apr="1"` : ""}`, `${esc(h.nome)}${apr ? " (aprimorada)" : ""} <em>${custo} de energia</em>`, esc(tagsHabilidade(h, x)) + (x.descricao ? `<br>${esc(String(x.descricao).slice(0, 180))}` : ""), nao, tipo);
                };
                return um(h, false) + (h.ngc ? um(h.ngc, true) : "");
            }).join("") || `<p class="nota">Sem habilidades por aqui.</p>`;
        } else {
            const nao = impedido(ator, "Padrão", 0);
            corpo = `<p class="nota" style="margin-top:0">${nao ? esc(nao[0].toUpperCase() + nao.slice(1)) + "." : contra ? `${esc(alvo.nome)} resiste ao teste.` : "Teste aberto: o mestre diz o que acontece com o resultado."}</p><div class="mj-pericias">${FR.PERICIAS.map(p => `<button type="button" class="mj-per" data-mj="per" data-p="${p.chave}"${nao || esperando ? " disabled" : ""}>${p.nome}<b>${FR.sinal(FR.bonusPericia(est, p.chave))}</b></button>`).join("")}</div>`;
        }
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
            <div class="mj-folha-topo"><div class="mj-foto">${fotoHtml(alvo)}</div><div><small>${si ? "Em si" : "Alvo"}</small><strong>${esc(alvo.nome)}</strong><span class="mj-barra vida"><i style="width:${alvo.vidaPct}%"></i></span></div><button type="button" class="botao-remover" data-mj="fechar" aria-label="Fechar">×</button></div>
            ${ctx.mestre ? `<div class="mj-quem"><div class="field"><label>Quem age</label><select data-mj-campo="ator">${v.cartas.filter(k => !k.caido || k.id === ator.id).map(k => `<option value="${esc(k.id)}"${k.id === ator.id ? " selected" : ""}>${esc(k.nome)}</option>`).join("")}</select></div><button type="button" class="btn-mini neutro" data-mj="ficha">Abrir ficha do alvo</button></div>` : ""}
            ${ui.multi ? "" : `<div class="mj-abas">${aba("ataque", "Atacar")}${aba("hab", "Habilidades")}${aba("pericia", "Perícias")}</div>`}
            <div class="mj-folha-corpo">${corpo}</div>
            <div class="mj-rolagem">${modo("", "Normal")}${modo("vantagem", "Vantagem")}${modo("desvantagem", "Desvantagem")}<label>Bônus <input type="number" data-mj-campo="mod" value="${ui.mod}" min="-20" max="20"></label></div></div>`;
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
        const k = minha(), tipo = !k ? "" : v.fase === "iniciativa" && k.ini === null ? "ini" : v.fase === "mao" && k.mao && !k.mao.pronto ? "mao" : "";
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
            chamada.innerHTML = `<div class="mj-convite" role="dialog" aria-modal="true" aria-label="Iniciativa"><h2>O combate vai começar</h2><p>O mestre chamou a iniciativa.</p><button type="button" class="mj-d20" data-mj="iniciativa"${esperando ? " disabled" : ""}><span class="dado${esperando ? " girando" : ""}">${HEX}<b>${esperando ? "…" : "20"}</b></span>Girar iniciativa ${FR.sinal(FR.combate(est).iniciativa)}</button></div>`;
            return;
        }
        const sorteadas = k.mao.sorteadas, todas = C.habilidadesValidas(est).map(x => x.h);
        chamada.innerHTML = `<div class="mj-convite larga" role="dialog" aria-modal="true" aria-label="Escolha das cartas"><h2>Sua mão</h2><p>Estas 3 foram sorteadas para você.</p>
            <div class="mj-mao-cartas${forcar ? "" : " virando"}">${sorteadas.map(n => cartaHab(todas.find(h => h.nome === n) || { nome: n }, "")).join("")}</div>
            <h3>Escolha a quarta carta</h3><div class="mj-mao-cartas escolher">${todas.filter(h => sorteadas.indexOf(h.nome) < 0).map(h => cartaHab(h, escolha === h.nome ? "on" : "", `data-mj="carta" data-n="${esc(h.nome)}" aria-pressed="${escolha === h.nome}"`)).join("")}</div>
            <button type="button" class="cheio" data-mj="levar"${escolha && !esperando ? "" : " disabled"}>${esperando ? "Enviando…" : "Levar para o combate"}</button></div>`;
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
        else if (d.mj === "iniciativa") pedir({ tipo: "iniciativa", de: ctx.meu() });
        else if (d.mj === "carta") { escolha = d.n; desenharChamada(true); }
        else if (d.mj === "levar") pedir({ tipo: "carta", de: ctx.meu(), nome: escolha });
        else if (d.mj === "cheia") { document.body.classList.toggle("mesa-cheia"); desenhar(); }
    }
    el.addEventListener("click", clique);
    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (folha) fecharFolha();
        else if (document.body.classList.contains("mesa-cheia")) { document.body.classList.remove("mesa-cheia"); desenhar(); }
    });

    /* ---------- entrada ---------- */

    // Recebe a mesa publicada. Devolve as jogadas novas, para quem quiser guardar no histórico.
    function atualizar(nova) {
        if (nova && !(Array.isArray(nova.cartas) && Array.isArray(nova.eventos))) nova = null;
        if (!nova) { v = null; fecharFolha(); if (chamada) chamada.remove(); chamada = null; chamadaTipo = ""; fila = []; vistos = null; el.innerHTML = ""; return []; }
        // o mesmo estado chega de novo a cada sinal de vida do painel: não precisa redesenhar
        const texto = JSON.stringify(nova);
        if (v && texto === ultima) return [];
        ultima = texto;
        const primeira = vistos === null, ids = new Set(nova.eventos.map(e => e.id)), novas = primeira ? [] : nova.eventos.filter(e => !vistos.has(e.id)).reverse();
        vistos = ids;
        v = nova;
        desenhar();
        if (folha) { if (ui.alvo && carta(ui.alvo) && v.fase !== "iniciativa" && v.fase !== "mao") desenharFolha(); else fecharFolha(); }
        desenharChamada(false);
        fila = fila.concat(novas).slice(-8);
        tocarFila();
        const vez = turnos() && !ctx.mestre && v.atual === ctx.meu() ? v.cid + v.turno : "";
        if (vez && vez !== turnoVisto && !primeira) { FRUI.avisar("É a sua vez!"); if (navigator.vibrate) { try { navigator.vibrate(120); } catch (err) { /* sem problema */ } } }
        turnoVisto = vez;
        return novas;
    }

    return { atualizar, resposta, redesenhar: desenhar, vista: () => v, esperando: () => !!esperando };
}

window.FRMesa = { criar, miniatura };
})();
