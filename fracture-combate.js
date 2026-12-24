/* FRACTURE — motor do combate na mesa.
   Só o painel do mestre roda isto: os jogadores mandam pedidos ("quero atacar fulano") e o painel rola, aplica e publica o resultado.
   Assim todo mundo vê os mesmos dados e ninguém escreve na ficha de outra pessoa.

   Mundo (m): { achar(id) -> { id, nome, lado: "jogador" | "npc", esquerda (onde a carta fica na mesa), inimigo, estado, vida, vidaMax, energia, energiaMax, impeto } ou null,
                mudar(id, { vida, energia, impetoGasto }) } */
(function (raiz) {
"use strict";
const FR = raiz.FR || (typeof require !== "undefined" ? require("./fracture-regras.js") : null);
const num = FR.num;

const FASES = ["livre", "iniciativa", "mao", "turnos"];
const MAO_SORTEADAS = 3, MAO_TOTAL = 4;
const MAX_EVENTOS = 14;

function novo() { return { sairam: [], fase: "livre", cid: "", rodada: 1, turno: 0, atual: "", itens: [], eventos: [], serie: 0 }; }

function item(c, id) { return c.itens.find(i => i.id === id) || null; }

// Efeitos com número, que cada um monta na habilidade. No combate viram { id: "+defesa", v: 3, rod: 2 }.
const EFEITOS = [
    { id: "ataque", nome: "Ataque", campo: "atq", max: 10 }, { id: "defesa", nome: "Defesa", campo: "def", max: 10 }, { id: "dano", nome: "Dano", campo: "danoMais", max: 50, cresce: true },
    { id: "testes", nome: "Perícias", campo: "testes", max: 10 }, { id: "vida", nome: "Vida extra", campo: "vidaExtra", max: 200, soBuff: true, cresce: true }, { id: "regen", nome: "Vida por turno", campo: "regen", max: 50, soBuff: true, cresce: true }
];
const VIDA_EXTRA = "+vida"; // some antes da vida de verdade
// Nome e números de uma condição ou de um efeito. Nulo se não existe.
function info(x) {
    const id = String((x && x.id) || ""), e = EFEITOS.find(k => k.id === id.slice(1)), sinal = id[0];
    if (!e || (sinal !== "+" && sinal !== "-")) return FR.CONDICOES.find(k => k.id === id) || null;
    const v = FR.clamp(num(x.v, 1), 1, e.max) * (sinal === "+" ? 1 : -1);
    return { id, nome: `${e.nome} ${FR.sinal(v)}`, bom: v > 0, [e.campo]: v, efeito: `${FR.sinal(v)} em ${e.nome.toLowerCase()}.` };
}
function condicoes(it) { return it.conds.map(info).filter(Boolean); }
function somaCond(it, campo) { return condicoes(it).reduce((s, x) => s + (x[campo] || 0), 0); }
function fatorDano(it) { return condicoes(it).reduce((s, x) => s * (x.dano || 1), 1); }
// Só estas duas condições mexem também em perícias
function somaTestes(it) { return somaCond(it, "testes") + condicoes(it).filter(x => x.id === "envenenado" || x.id === "inspirado").reduce((s, x) => s + x.atq, 0); }

/* ---------- habilidades ---------- */

const VARIOS = "Vários alvos";

// Lista de buffs ou debuffs: [{ id, valor }]. O formulário manda em texto JSON. Cada efeito aparece uma vez só.
function listaEfeitos(v, bom) {
    if (typeof v === "string") { try { v = JSON.parse(v || "[]"); } catch (err) { v = []; } }
    const vistos = new Set();
    return (Array.isArray(v) ? v : []).filter(x => {
        const id = x && x.id, vale = EFEITOS.some(e => e.id === id && (bom || !e.soBuff)) || FR.CONDICOES.some(k => k.id === id && !!k.bom === bom);
        return vale && !vistos.has(id) && vistos.add(id);
    }).map(x => Object.assign({ id: x.id, valor: x.valor === undefined || x.valor === null ? "" : String(x.valor) }, x.base ? { base: String(x.base) } : {}));
}

// Deixa a habilidade no formato atual: dano, cura, buffs e debuffs separados. Aceita as de versões anteriores.
function arrumarHabilidade(h) {
    const t = v => v === undefined || v === null ? "" : String(v);
    const n = { nome: t(h.nome), descricao: t(h.descricao), execucao: t(h.execucao), alcance: t(h.alcance), alvos: t(h.alvos), pericia: FR.PERICIAS.some(p => p.chave === h.pericia) ? h.pericia : "", duracao: t(h.duracao), duracaoValor: t(h.duracaoValor), energia: t(h.energia), dano: t(h.dano), cura: t(h.cura), danoForca: t(h.danoForca), curaForca: t(h.curaForca), fixo: h.fixo ? "1" : "", buffs: listaEfeitos(h.buffs, true), debuffs: listaEfeitos(h.debuffs, false), ngc: null };
    // formato anterior: um buff e um debuff só
    if (h.buffs === undefined && h.buff) n.buffs = listaEfeitos([{ id: h.buff, valor: h.buffValor }], true);
    if (h.debuffs === undefined && h.debuff) n.debuffs = listaEfeitos([{ id: h.debuff, valor: h.debuffValor }], false);
    const g = h.ngc && typeof h.ngc === "object" ? h.ngc : null;
    if (g) n.ngc = { descricao: t(g.descricao), energia: t(g.energia), dano: t(g.dano), cura: t(g.cura), danoForca: t(g.danoForca), curaForca: t(g.curaForca) };
    if (h.cura === undefined) {
        // formato anterior: um número só, que podia ser dano ou cura, e uma condição
        const ehCura = h.efeito === "cura" || (!h.efeito && /\b(cura|curar|recupera|regenera|restaura)/i.test(`${n.nome} ${n.descricao}`));
        if (ehCura) { n.cura = n.dano; n.dano = ""; if (n.ngc) { n.ngc.cura = n.ngc.dano; n.ngc.dano = ""; } }
        const c = FR.CONDICOES.find(k => k.id === h.cond);
        if (c) n[c.bom ? "buffs" : "debuffs"] = [{ id: c.id, valor: "" }];
    }
    return n;
}
// O que a habilidade (ou a versão aprimorada dela) faz de verdade no combate
function efeitosDe(h, apr) {
    const v = apr && h.ngc ? h.ngc : h, rod = rodadasDe(h), numero = campo => FR.lerDados(v[campo]) ? v[campo] : FR.lerDados(h[campo]) ? h[campo] : "";
    const conds = (lista, sinal) => (lista || []).map(({ id, valor }) => { const e = EFEITOS.find(x => x.id === id); return e ? { id: sinal + id, v: FR.clamp(num(valor, 2), 1, e.max), rod } : { id, rod }; }).filter(info);
    return { dano: numero("dano"), cura: numero("cura"), buffs: conds(h.buffs, "+"), debuffs: conds(h.debuffs, "-") };
}
function tipoHabilidade(h, apr) { const e = efeitosDe(h, apr); return e.dano ? "dano" : e.cura ? "cura" : e.debuffs.length && !e.buffs.length ? "debuff" : "efeito"; }

// Perícia opcional do teste. As de ataque rolam contra a defesa; as outras, contra a perícia com que o alvo resiste.
const PERICIAS_ATAQUE = ["luta", "pontaria", "magia"];
function periciaDe(h) { return FR.PERICIAS.find(p => p.chave === h.pericia) || null; }
function resisteCom(chave) { return FR.PERICIAS.find(p => p.chave === (FR.RESISTE[chave] || chave)); }

/* ---------- gasto de energia ----------
   Tudo vira uma medida só: quantos ataques comuns daquele level a habilidade vale. Quem usa a ação deixa de dar um ataque, então isso é descontado.
   Os pesos foram acertados com simulações de 4 contra 4 e contra chefe, entre os levels 2 e 25. */
const DESCONTO = { "": 1, "Padrão": 1, "Completa": 1.15, "Movimento": 0.1, "Livre": 0, "Reação": 0 };
const PESO = { ataque: 0.07, defesa: 0.08, testes: 0.03, cura: 1.4, vidaExtra: 1.4, regen: 1.1, atordoado: 3, acerto: 0.65, danoEmVarios: 3, ajudaEmVarios: 2.5 };
const ENERGIA_POR_FORCA = 0.28, RODADAS_DE_UMA_LUTA = 5;
function danoComum(nivel) { return 6.5 + 0.86 * nivel; }
function energiaComum(nivel) { return 32.5 + 2.5 * nivel; }
function vidaComum(nivel) { return 29 + 3.55 * nivel; }

function forcaDoEfeito(x, nivel) {
    const k = info(x), dano = danoComum(nivel), lado = k.bom ? 1 : -1, r = x.rod === 0 ? RODADAS_DE_UMA_LUTA : Math.min(x.rod, RODADAS_DE_UMA_LUTA);
    if (k.id === "atordoado") return PESO.atordoado;
    if (k.id === "sangrando") return vidaComum(nivel) * 0.05 / dano / PESO.acerto * r;
    if (k.vidaExtra) return k.vidaExtra / dano * PESO.vidaExtra;
    // baixar a defesa de alguém ajuda o grupo inteiro, por isso vale o dobro
    const porRodada = (k.atq || 0) * PESO.ataque + (k.def || 0) * PESO.defesa * (k.bom ? 1 : 2) + (k.testes || 0) * PESO.testes + (k.danoMais || 0) / dano + ((k.dano || 1) - 1) + (k.regen || 0) / dano * PESO.regen;
    return Math.max(0.05, porRodada * lado * r);
}
function forcaDe(h, nivel, apr) {
    const e = efeitosDe(h, apr), dano = danoComum(nivel), varios = h.alvos === VARIOS, soma = l => l.reduce((s, x) => s + forcaDoEfeito(x, nivel), 0);
    return Math.max(0, FR.mediaDados(e.dano)) / dano * (varios ? PESO.danoEmVarios : 1) + (Math.max(0, FR.mediaDados(e.cura)) / dano * PESO.cura + soma(e.buffs) + soma(e.debuffs) * PESO.acerto) * (varios ? PESO.ajudaEmVarios : 1);
}
// Só descrição não tem como calcular: vale o número escrito.
function temEfeito(h, apr) { const e = efeitosDe(h, apr); return !!(e.dano || e.cura || e.buffs.length || e.debuffs.length); }
function energiaAutomatica(h, nivel, apr) {
    if (!temEfeito(h, apr)) return null;
    const forca = forcaDe(h, nivel, apr), desconto = DESCONTO[h.execucao || ""] === undefined ? 1 : DESCONTO[h.execucao || ""];
    // a primeira conta é o piso: habilidade mais fraca que um ataque comum ainda gasta um pouco
    return Math.max(1, Math.round(energiaComum(nivel) * Math.max(0.03 + 0.05 * forca, ENERGIA_POR_FORCA * (forca - desconto))));
}
function custoDe(h, nivel, apr) {
    const v = apr && h.ngc ? h.ngc : h, escrito = Math.max(0, num(v.energia, 0)), auto = energiaAutomatica(h, nivel, apr);
    if (auto === null) return escrito;
    // versão aprimorada sem números próprios: o que muda está na descrição, então o gasto escrito pode ser maior
    return v !== h && !FR.lerDados(v.dano) && !FR.lerDados(v.cura) ? Math.max(escrito, auto) : auto;
}
/* ---------- padrões de força ----------
   Dano e cura prontos para cada level. x = quantos ataques comuns a faixa vale em um alvo só, gastando a ação padrão. */
const FAIXAS = [
    { dano: "Raspão", cura: "Alívio", x: 0.5 }, { dano: "Fraco", cura: "Fraca", x: 0.8 }, { dano: "Médio", cura: "Média", x: 1.2 }, { dano: "Sólido", cura: "Boa", x: 1.5 },
    { dano: "Forte", cura: "Forte", x: 1.9 }, { dano: "Brutal", cura: "Intensa", x: 2.4 }, { dano: "Devastador", cura: "Milagrosa", x: 3 }, { dano: "Cataclísmico", cura: "Divina", x: 3.6 }
];
// Quanto vale x = 1 nesta habilidade. Pegar várias pessoas, ou não gastar a ação, pede números menores para a mesma faixa.
function baseDaFaixa(h, nivel, campo) {
    const rapida = h.execucao === "Livre" || h.execucao === "Reação" || h.execucao === "Movimento";
    return danoComum(nivel) * (campo === "cura" ? 0.75 : 1) * (h.alvos === VARIOS ? 0.4 : 1) * (rapida ? 0.5 : h.execucao === "Completa" ? 1.15 : 1);
}
// Escreve uma média como dados: uns 70% em dados e o resto fixo, com no máximo 8 dados
function dadosPara(media) {
    const alvo = Math.max(1, Math.round(media));
    if (alvo < 3) return String(alvo);
    const lados = [12, 10, 8, 6, 4].find(l => alvo * 0.7 >= l + 1) || [8, 6, 4].find(l => (l + 1) / 2 <= alvo) || 4;
    const meio = (lados + 1) / 2, qtd = FR.clamp(Math.round(alvo * 0.7 / meio), 1, 8), fixo = Math.max(0, Math.round(media - qtd * meio));
    return `${qtd}d${lados}${fixo ? "+" + fixo : ""}`;
}
function dadosDasFaixas(h, nivel, campo) {
    const base = baseDaFaixa(h, nivel, campo);
    let antes = 0;
    return FAIXAS.map(f => { const dados = dadosPara(Math.max(base * f.x, antes + 1)); antes = FR.mediaDados(dados); return dados; });
}
const semEspaco = v => String(v || "").replace(/\s+/g, "").toLowerCase();
// As faixas prontas para esta habilidade: [{ nome, dados, custo }]
function faixasDe(h, nivel, campo, apr) {
    const lista = dadosDasFaixas(h, nivel, campo);
    return FAIXAS.map((f, k) => {
        const dados = lista[k], novo = { [campo]: dados };
        return { nome: f[campo], dados, custo: custoDe(Object.assign({}, h, apr ? { ngc: Object.assign({}, h.ngc, novo) } : novo), nivel, !!apr) };
    });
}
// Em que faixa cai um valor escrito à mão: { i, nome, fora: -1 | 0 | 1 }. Nulo se não há dados.
function faixaDe(h, nivel, campo, dados) {
    const media = FR.mediaDados(dados);
    if (!FR.lerDados(dados) || media <= 0) return null;
    const x = media / baseDaFaixa(h, nivel, campo), longe = f => Math.abs(Math.log(x / f.x));
    const igual = dadosDasFaixas(h, nivel, campo).indexOf(semEspaco(dados));
    const i = igual >= 0 ? igual : FAIXAS.reduce((m, f, k) => longe(f) < longe(FAIXAS[m]) ? k : m, 0);
    return { i, nome: FAIXAS[i][campo], fora: igual >= 0 ? 0 : x < FAIXAS[0].x * 0.75 ? -1 : x > FAIXAS[FAIXAS.length - 1].x * 1.2 ? 1 : 0 };
}
// Que parte da vida de alguém comum do mesmo level esses dados valem, em média
function parteDaVida(dados, nivel) { return FR.mediaDados(dados) / vidaComum(nivel); }

/* ---------- a habilidade cresce com o level ----------
   danoForca e curaForca guardam de onde o número veio: o nome de uma faixa ("Forte") ou o valor escrito e o level
   em que foi escrito ("2d8+3@6"). Buff com número guarda o mesmo em base. Vazio = ainda não anotado: vale o de agora. */
function crescer(base, nivel) {
    const [valor, de] = base.split("@"), n = num(de, nivel);
    if (n === nivel) return valor;
    const media = FR.mediaDados(valor) * danoComum(nivel) / danoComum(n);
    return /d/i.test(valor) ? dadosPara(media) : String(Math.max(1, Math.round(media)));
}
// Acerta os números da habilidade para o level. Muda a própria habilidade e a devolve.
function ajustarAoNivel(h, nivel) {
    [h, h.ngc].filter(Boolean).forEach(v => ["dano", "cura"].forEach(campo => {
        const k = campo + "Forca", faixa = FAIXAS.findIndex(f => f[campo] === v[k]);
        if (h.fixo || !FR.lerDados(v[campo])) v[k] = "";
        else if (faixa >= 0) v[campo] = dadosDasFaixas(h, nivel, campo)[faixa];
        else if (/@/.test(v[k])) v[campo] = crescer(v[k], nivel);
        else { const i = dadosDasFaixas(h, nivel, campo).indexOf(semEspaco(v[campo])); v[k] = i >= 0 ? FAIXAS[i][campo] : `${String(v[campo]).trim()}@${nivel}`; }
    }));
    h.buffs.concat(h.debuffs).forEach(b => {
        const e = EFEITOS.find(x => x.id === b.id);
        if (h.fixo || !e || !e.cresce || !(num(b.valor, 0) > 0)) delete b.base;
        else if (b.base) b.valor = String(FR.clamp(num(crescer(b.base, nivel), 1), 1, e.max));
        else b.base = `${b.valor}@${nivel}`;
    });
    return h;
}
function rodadasDe(h) { return h.duracao === "Cena" ? 0 : h.duracao === "X rodadas" ? FR.clamp(num(h.duracaoValor, 1), 1, 99) : 1; }
function habilidadesValidas(est) { return est.habilidades.map((h, i) => ({ h, i })).filter(x => String(x.h.nome || "").trim()); }

const DESVIAR = -5; // desviar evita tudo, então é mais difícil que bloquear
const ESPERA_TURNO = 2600, ESPERA_NPC = 6000, ESPERA_JOGADOR = 12000;

// Índices das habilidades que a pessoa pode usar no combate. NPC usa todas.
function maoDe(c, f) {
    const it = item(c, f.id), todas = habilidadesValidas(f.estado).map(x => x.i);
    if (!it || !it.mao) return todas;
    const nomes = it.mao.sorteadas.concat(it.mao.escolhida ? [it.mao.escolhida] : []);
    return todas.filter(i => nomes.indexOf(f.estado.habilidades[i].nome) >= 0);
}
function sortearMao(f, rng) {
    const nomes = [...new Set(habilidadesValidas(f.estado).map(x => x.h.nome))];
    if (nomes.length <= MAO_SORTEADAS) return { sorteadas: nomes, escolhida: "", pronto: true, faltam: MAO_TOTAL - nomes.length };
    for (let i = nomes.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [nomes[i], nomes[j]] = [nomes[j], nomes[i]]; }
    return { sorteadas: nomes.slice(0, MAO_SORTEADAS), escolhida: "", pronto: false, faltam: 0 };
}

/* ---------- começo do combate ---------- */

function criarItem(id) { return { id, ini: null, conds: [], mao: null, acoes: 1, mov: 1, livre: 1, reacao: true, firme: false }; }

function chamarIniciativa(c, m, ids, rng) {
    Object.assign(c, novo(), { fase: "iniciativa", cid: Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), serie: c.serie, eventos: [] });
    c.itens = ids.filter(id => m.achar(id)).map(criarItem);
    // quem não é jogador conectado não tem tela para girar o dado: rola na hora
    c.itens.forEach(i => { if (!m.achar(i.id).online) girarIniciativa(c, m, i.id, rng); });
    avancarFase(c, m, false, rng);
}

function girarIniciativa(c, m, id, rng) {
    const it = c.fase === "livre" ? null : item(c, id), f = m.achar(id);
    if (!it || !f || it.ini !== null) return { erro: "A iniciativa já foi rolada." };
    const r = FR.rolarTeste(FR.combate(f.estado).iniciativa, "", null, rng);
    it.ini = r.total;
    return { evento: registrar(c, { de: id, tipo: "iniciativa", titulo: "Iniciativa", d20: r.d20, dados: r.dados, bonus: r.bonus, total: r.total, critico: false, desastre: false, sucesso: null, alvos: [], texto: `${f.nome} tirou ${r.total} na iniciativa.` }) };
}

function ordenar(c, m) {
    const ini = i => FR.combate(m.achar(i.id).estado).iniciativa;
    c.itens.sort((a, b) => (b.ini === null ? -99 : b.ini) - (a.ini === null ? -99 : a.ini) || ini(b) - ini(a));
}

// Passa de iniciativa para a escolha das cartas e daí para os turnos. forcar: o mestre não quer esperar quem falta.
function avancarFase(c, m, forcar, rng) {
    if (c.fase === "iniciativa") {
        if (forcar) c.itens.filter(i => i.ini === null).forEach(i => girarIniciativa(c, m, i.id, rng));
        if (c.itens.some(i => i.ini === null)) return;
        ordenar(c, m);
        c.itens.forEach(i => { const f = m.achar(i.id); if (f.online && !i.mao) i.mao = sortearMao(f, rng); });
        c.fase = "mao";
        forcar = false;
    }
    if (c.fase === "mao") {
        if (forcar) c.itens.filter(i => i.mao && !i.mao.pronto).forEach(i => { i.mao.pronto = true; });
        if (c.itens.some(i => i.mao && !i.mao.pronto)) return;
        c.fase = "turnos";
        c.rodada = 1;
        c.turno = 1;
        const primeiro = c.itens.find(i => vivo(m, i)) || c.itens[0];
        c.atual = primeiro ? primeiro.id : "";
        comecarTurno(c, m);
    }
}

function escolherCarta(c, m, id, nome, rng) {
    const it = item(c, id), f = m.achar(id);
    if (!it || !it.mao || it.mao.pronto) return { erro: "A sua mão já está pronta." };
    if (it.mao.sorteadas.indexOf(nome) >= 0 || !habilidadesValidas(f.estado).some(x => x.h.nome === nome)) return { erro: "Escolha uma habilidade que não foi sorteada." };
    it.mao.escolhida = nome;
    it.mao.pronto = true;
    avancarFase(c, m, false, rng);
    return {};
}

function entrar(c, m, id, rng) {
    if (item(c, id) || !m.achar(id)) return;
    const f = m.achar(id), it = criarItem(id);
    c.itens.push(it);
    c.sairam = (c.sairam || []).filter(x => x !== id);
    if (c.fase === "iniciativa" && f.online) return;
    girarIniciativa(c, m, id, rng);
    if (f.online && c.fase !== "iniciativa") it.mao = sortearMao(f, rng);
    ordenar(c, m);
}
function sair(c, m, id) {
    if (c.fase === "turnos" && c.atual === id && c.itens.length > 1) passar(c, m, 1);
    c.itens = c.itens.filter(i => i.id !== id);
    if (c.fase === "turnos") c.sairam = (c.sairam || []).filter(x => x !== id).concat(id); // saiu antes do fim, mas lutou: recupera junto com os outros
    if (c.atual === id) c.atual = c.itens.length ? c.itens[0].id : "";
    if (!c.itens.length) encerrar(c, m); else avancarFase(c, m, false);
}
// Depois da luta, os jogadores recuperam toda a vida, a energia e o ímpeto. Quem morreu fica como está. Combate cancelado antes do primeiro turno não conta.
function encerrar(c, m) {
    if (c.fase === "turnos") {
        const alvos = [], mortos = [];
        c.itens.map(i => i.id).concat(c.sairam || []).forEach(id => {
            const f = m.achar(id);
            if (!f || f.lado !== "jogador") return;
            if (f.vida < 0) { mortos.push(f.nome); return; }
            if (f.vida < f.vidaMax) alvos.push({ id: f.id, ok: true, cura: f.vidaMax - f.vida });
            m.mudar(f.id, { vida: f.vidaMax, energia: f.energiaMax, impetoGasto: 0 });
        });
        registrar(c, { de: "", tipo: "aviso", titulo: "Fim do combate", alvos, texto: "Fim do combate. Os jogadores recuperaram toda a vida, a energia e o ímpeto." + (mortos.length ? ` Menos quem morreu: ${mortos.join(", ")}.` : "") });
    }
    const s = c.serie, ev = c.eventos; Object.assign(c, novo(), { serie: s, eventos: ev });
}

/* ---------- turnos ---------- */

function vivo(m, it) { const f = m.achar(it.id); return !!f && f.vida > 0; }

function comecarTurno(c, m) {
    const it = item(c, c.atual), f = it && m.achar(it.id);
    if (!f) return;
    // ninguém perde dois turnos seguidos por atordoamento
    if (it.firme) it.conds = it.conds.filter(x => !info(x).perdeAcao);
    it.firme = condicoes(it).some(x => x.perdeAcao);
    it.acoes = it.firme ? 0 : FR.combate(f.estado).acoes;
    it.mov = 1;
    it.livre = 1;
    it.reacao = true;
    if (!it.acoes) registrar(c, { de: f.id, tipo: "aviso", titulo: "Atordoado", alvos: [], texto: `${f.nome} está atordoado e perde a ação.` });
    const regen = somaCond(it, "regen"), sobe = Math.min(f.vidaMax - f.vida, regen);
    if (sobe > 0) {
        m.mudar(f.id, { vida: f.vida + sobe });
        f.vida += sobe;
        registrar(c, { de: f.id, tipo: "aviso", titulo: "Vida por turno", alvos: [{ id: f.id, ok: true, cura: sobe }], texto: `${f.nome} recuperou ${sobe} de vida.` });
    }
    if (it.conds.some(x => x.id === "sangrando")) {
        const dano = Math.max(2, Math.ceil(f.vidaMax * 0.05));
        m.mudar(f.id, { vida: f.vida - dano });
        registrar(c, { de: f.id, tipo: "aviso", titulo: "Sangramento", alvos: [{ id: f.id, ok: true, dano }], texto: `${f.nome} perdeu ${dano} de vida por sangramento${queda(f.vida - dano)}.` });
    }
}

function passar(c, m, dir) {
    const n = c.itens.length;
    if (!n || c.fase !== "turnos") return [];
    let k = Math.max(0, c.itens.findIndex(i => i.id === c.atual));
    const fim = [];
    // no fim do turno, as condições de quem agiu perdem 1 rodada (0 = até o mestre tirar)
    if (dir > 0) {
        const it = c.itens[k];
        it.conds = it.conds.filter(x => { if (x.rod === 0 || x.t === c.turno) return true; x.rod--; if (x.rod <= 0) { fim.push(info(x).nome); return false; } return true; });
    }
    for (let p = 0; p < n; p++) {
        k += dir;
        if (k >= n) { k = 0; c.rodada++; }
        if (k < 0) { if (c.rodada <= 1) { k = 0; break; } k = n - 1; c.rodada--; }
        if (vivo(m, c.itens[k])) break;
    }
    c.atual = c.itens[k].id;
    c.turno++;
    comecarTurno(c, m);
    // o sangramento pode derrubar a pessoa no começo do próprio turno
    if (dir > 0 && !vivo(m, item(c, c.atual)) && c.itens.some(i => vivo(m, i))) return fim.concat(passar(c, m, 1));
    return fim;
}

/* ---------- ações ---------- */

function registrar(c, ev) {
    ev.id = (c.cid || "m") + "-" + (++c.serie);
    ev.turno = c.turno;
    c.eventos.unshift(ev);
    c.eventos = c.eventos.slice(0, MAX_EVENTOS);
    return ev;
}

function defesaDe(c, f) { const it = item(c, f.id); return FR.combate(f.estado).defesa + (it ? somaCond(it, "def") : 0); }

// x: { id, rod, v }. O mesmo efeito não acumula: vale o mais novo.
// O que a pessoa ganha no próprio turno só começa a contar no turno seguinte dela.
function porCondicao(c, it, x) { it.conds = it.conds.filter(y => y.id !== x.id).concat([Object.assign({}, x, it.id === c.atual ? { t: c.turno } : {})]); }

// O que a ação gasta do turno. Devolve uma mensagem quando não dá.
function custoDoTurno(c, it, execucao) {
    const vez = c.atual === it.id;
    if (execucao === "Reação") { if (!it.reacao) return "A reação desta rodada já foi usada."; it.reacao = false; return ""; }
    if (!vez) return "Ainda não é a sua vez.";
    if (execucao === "Livre") { if (!it.livre) return "Só dá para usar uma habilidade livre por turno."; it.livre--; return ""; }
    if (execucao === "Movimento") { if (!it.mov) return "O movimento deste turno já foi usado."; it.mov--; return ""; }
    if (!it.acoes) return condicoes(it).some(x => x.perdeAcao) ? "Atordoado perde a ação deste turno." : "A ação deste turno já foi usada.";
    if (execucao === "Completa") { if (!it.mov) return "Ação completa precisa do movimento também."; it.mov--; }
    it.acoes--;
    return "";
}

// O que contar quando a vida chega em 0 (nocauteado) ou passa de 0 (morto)
function queda(vida) { return vida > 0 ? "" : vida === 0 ? " e ficou nocauteado" : " e morreu"; }

// Aplica um golpe (dano) nos alvos que o total alcança. Serve para ataque, habilidade, ímpeto e contra-ataque.
function resolverGolpe(c, m, ev, ids, pegar) {
    const quem = pegar || (id => item(c, id)), it = quem(ev.de);
    ids.forEach(id => {
        const f = m.achar(id), ia = quem(id);
        if (!f || !ia) return;
        const def = ev.testa && PERICIAS_ATAQUE.indexOf(ev.testa) < 0 ? 10 + FR.bonusPericia(f.estado, resisteCom(ev.testa).chave) + somaTestes(ia) : defesaDe(c, f), ok = ev.critico || (!ev.desastre && ev.total >= def);
        const reg = { id, ok, margem: ev.total - def };
        if (ok && ev.golpe) {
            if (!ev.golpe.rolado) {
                const r = ev.golpe.arma ? FR.rolarDano(FR.combate(m.achar(ev.de).estado), {}) : FR.rolarExpressao(ev.golpe.dados);
                ev.golpe.rolado = r.total; ev.golpe.detalhe = r.detalhe;
            }
            reg.dano = Math.max(1, Math.ceil((ev.golpe.rolado + somaCond(it, "danoMais")) * fatorDano(it) * (ev.critico ? 1.5 : 1)));
            reg.antes = f.vida;
            reg.escudo = gastarVidaExtra(ia, reg);
            const vida = f.vida - (reg.dano - reg.escudo); // o que passa de 0 conta: abaixo de 0 é morte
            m.mudar(id, { vida });
            reg.caiu = vida < f.vida ? FR.estadoVida(vida) : "";
        }
        if (ok && ev.conds && !reg.caiu) {
            const pegam = ev.conds.filter(x => !(ia.firme && info(x).perdeAcao));
            pegam.forEach(x => porCondicao(c, ia, x));
            reg.condIds = pegam.map(x => x.id);
            reg.cond = pegam.map(x => info(x).nome).concat(pegam.length < ev.conds.length ? ["resistiu a Atordoado"] : []).join(", ");
        }
        ev.alvos = ev.alvos.filter(x => x.id !== id).concat([reg]);
    });
    ev.sucesso = ev.alvos.some(a => a.ok);
    // habilidade que também cura ou fortalece: acertou o inimigo, quem usou ganha
    if (ev.sucesso && ev.ganho) { ev.alvos.push(ajudar(c, m, ev, ev.de, ev.ganho, item(c, ev.de))); ev.ganho = null; }
}

// A vida extra absorve o golpe primeiro. Devolve quanto absorveu.
function gastarVidaExtra(ia, reg) {
    const x = ia.conds.find(k => k.id === VIDA_EXTRA);
    if (!x) return 0;
    const usa = Math.min(x.v, reg.dano);
    x.v -= usa;
    reg.escudoRod = x.rod;
    if (x.v <= 0) ia.conds = ia.conds.filter(k => k !== x);
    return usa;
}
function devolverVidaExtra(ia, reg, v) {
    const x = ia.conds.find(k => k.id === VIDA_EXTRA);
    if (x) x.v += v; else ia.conds.push({ id: VIDA_EXTRA, v, rod: reg.escudoRod });
}

// Cura e buffs, que não precisam acertar
function ajudar(c, m, ev, id, e, ia) {
    const a = m.achar(id), reg = { id, ok: true };
    if (e.cura) {
        if (!ev.curou) { const r = FR.rolarExpressao(e.cura); ev.curou = r.total; ev.detalheCura = r.detalhe; }
        reg.cura = Math.max(0, Math.min(a.vidaMax, a.vida + ev.curou) - a.vida);
        if (reg.cura) m.mudar(id, { vida: a.vida + reg.cura });
    }
    if (e.buffs.length) { e.buffs.forEach(x => porCondicao(c, ia, x)); reg.cond = e.buffs.map(x => info(x).nome).join(", "); }
    return reg;
}

function contar(c, m, ev) {
    const nome = id => (m.achar(id) || { nome: "?" }).nome;
    const lista = ev.alvos.map(a => {
        const extra = [a.dano ? `${a.dano} de dano${a.escudo ? ` (${a.escudo} na vida extra)` : ""}` : "", a.cura !== undefined ? `+${a.cura} de vida` : "", a.cond || "", a.caiu === "Morto" ? "morreu" : a.caiu ? "ficou nocauteado" : ""].filter(Boolean).join(", ");
        const contraPericia = ev.testa && PERICIAS_ATAQUE.indexOf(ev.testa) < 0 && ev.sucesso !== null;
        if (contraPericia && !a.ok) return `${nome(a.id)} resistiu`;
        if (contraPericia && !extra) return `${nome(a.id)} não resistiu`;
        if (a.ok && !extra && a.id === ev.de) return "";
        return `${nome(a.id)}${a.ok ? (extra ? `: ${extra}` : "") : ": errou"}`;
    }).filter(Boolean).join("; ");
    const testou = ev.testa ? ` com ${FR.PERICIAS.find(p => p.chave === ev.testa).nome}${ev.sucesso === null ? ` e tirou ${ev.total}` : ""}` : "";
    ev.texto = `${nome(ev.de)} usou ${ev.titulo}${testou}${lista ? `. ${lista}` : ""}.`;
}

// p: { tipo: "ataque" | "habilidade" | "pericia", alvos: [ids], hab: índice, aprimorada, pericia: chave, modo, mod }
function agir(c, m, de, p, rng) {
    // fora do combate dá para testar perícias e ajudar; atacar só depois da iniciativa
    const livre = c.fase === "livre", solto = {};
    if (!livre && c.fase !== "turnos") return { erro: "Espere a ordem do combate ficar pronta." };
    const pegar = id => livre ? (solto[id] = solto[id] || criarItem(id)) : item(c, id);
    const gastar = execucao => livre ? "" : custoDoTurno(c, it, execucao);
    const it = pegar(de), f = m.achar(de);
    if (!it || !f) return { erro: "Você não está neste combate." };
    if (f.vida <= 0) return { erro: f.vida < 0 ? "Quem morreu não pode agir." : "Quem está nocauteado não pode agir até receber uma cura." };
    const alvos = [...new Set(p.alvos || [])].filter(id => pegar(id) && m.achar(id));
    if (!alvos.length) return { erro: "Escolha um alvo." };
    const cb = FR.combate(f.estado), modo = p.modo === "vantagem" || p.modo === "desvantagem" ? p.modo : "", mod = FR.clamp(num(p.mod, 0), -20, 20);
    const mortos = ids => ids.some(id => m.achar(id).vida < 0);
    const base = { de, alvos: [], modo, critico: false, desastre: false, sucesso: null };
    const rolar = bonus => { const r = FR.rolarTeste(bonus, modo, null, rng); return { d20: r.d20, dados: r.dados, bonus: r.bonus, total: r.total, critico: r.critico, desastre: r.desastre }; };

    const testar = per => (!per ? cb.dt - 10 + somaCond(it, "atq") : FR.bonusPericia(f.estado, per.chave) + (PERICIAS_ATAQUE.indexOf(per.chave) >= 0 ? somaCond(it, "atq") : somaTestes(it))) + mod;

    if (p.tipo === "ataque") {
        if (livre) return { erro: "Para atacar, o mestre precisa chamar a iniciativa." };
        if (alvos[0] === de) return { erro: "Escolha outra pessoa para atacar." };
        if (mortos(alvos.slice(0, 1))) return { erro: "Esse alvo já morreu." };
        const falta = gastar("Padrão");
        if (falta) return { erro: falta };
        const ev = Object.assign(base, { tipo: "ataque", titulo: String(f.estado.campos["arma-nome"] || "").trim() || "Ataque básico", golpe: { arma: true } }, rolar(cb.ataque + somaCond(it, "atq") + mod));
        resolverGolpe(c, m, ev, alvos.slice(0, 1));
        contar(c, m, ev);
        return { evento: registrar(c, ev) };
    }

    if (p.tipo === "pericia") {
        const per = FR.PERICIAS.find(x => x.chave === p.pericia);
        if (!per) return { erro: "Escolha uma perícia." };
        const falta = gastar("Padrão");
        if (falta) return { erro: falta };
        const alvo = m.achar(alvos[0]), ia = pegar(alvo.id), contra = alvo.inimigo !== f.inimigo;
        const ev = Object.assign(base, { tipo: "pericia", titulo: per.nome, pericia: per.chave }, rolar(FR.bonusPericia(f.estado, per.chave) + somaTestes(it) + mod));
        // contra alguém do outro lado, o alvo resiste; com aliado ou em si, o mestre diz o que acontece
        if (contra) {
            ev.dt = 10 + FR.bonusPericia(alvo.estado, FR.RESISTE[per.chave] || per.chave) + somaTestes(ia);
            ev.sucesso = ev.critico || (!ev.desastre && ev.total >= ev.dt);
        }
        ev.alvos = [{ id: alvo.id, ok: ev.sucesso !== false }];
        ev.texto = `${f.nome} testou ${per.nome}${alvo.id === de ? "" : ` em ${alvo.nome}`} e tirou ${ev.total}${ev.sucesso === null ? "" : ev.sucesso ? ": passou" : ": falhou"}.`;
        return { evento: registrar(c, ev) };
    }

    if (p.tipo === "habilidade") {
        const k = p.habNome !== undefined ? f.estado.habilidades.findIndex(x => x.nome === p.habNome) : num(p.hab, -1), h = f.estado.habilidades[k];
        if (!h || (!livre && maoDe(c, f).indexOf(k) < 0)) return { erro: "Essa habilidade não está na sua mão." };
        if (h.alvos !== VARIOS) alvos.length = 1;
        const apr = !!(p.aprimorada && h.ngc), v = apr ? h.ngc : h, nome = h.nome + (apr ? " (aprimorada)" : ""), e = efeitosDe(h, apr);
        const per = periciaDe(h), fere = !!(e.dano || e.debuffs.length), ajuda = !!(e.cura || e.buffs.length) || !fere;
        // habilidade só de descrição, mas com perícia, também testa contra o inimigo
        const custo = custoDe(h, FR.nivel(f.estado), apr), bate = fere || (!!per && !e.cura && !e.buffs.length);
        // cada alvo recebe a parte que faz sentido: inimigo leva dano e debuff, aliado recebe cura e buff
        const levam = alvos.filter(id => bate && (m.achar(id).inimigo !== f.inimigo || !ajuda)), ganham = alvos.filter(id => levam.indexOf(id) < 0);
        if (custo > f.energia) return { erro: `Falta energia: custa ${custo} e você tem ${f.energia}.` };
        if (livre && fere && levam.length) return { erro: "Para usar isso em alguém, o mestre precisa chamar a iniciativa." };
        if (levam.indexOf(de) >= 0) return { erro: "Escolha outra pessoa como alvo." };
        if (mortos(alvos)) return { erro: "Habilidade não funciona em quem já morreu. Só o mestre pode trazer de volta." };
        const falta = gastar(h.execucao || "Padrão");
        if (falta) return { erro: falta };
        if (custo) m.mudar(de, { energia: f.energia - custo });
        const ev = Object.assign(base, { tipo: "habilidade", titulo: nome, custo, sucesso: true, descricao: String(v.descricao || h.descricao || "").slice(0, 240) });
        if (levam.length) {
            // habilidade não conta o acerto da arma: usa a mesma conta da DT das habilidades, ou a perícia escolhida
            Object.assign(ev, rolar(testar(per)));
            if (per) ev.testa = per.chave;
            if (e.dano) ev.golpe = { dados: e.dano };
            if (e.debuffs.length) ev.conds = e.debuffs;
            if (!ganham.length && (e.cura || e.buffs.length)) ev.ganho = { cura: e.cura, buffs: e.buffs };
            resolverGolpe(c, m, ev, levam, pegar);
        } else if (per) {
            // em si ou em aliado o teste é aberto: o que a habilidade faz vale, e o mestre lê o resultado
            Object.assign(ev, rolar(testar(per)), { testa: per.chave, sucesso: null });
        }
        ganham.forEach(id => ev.alvos.push(ajudar(c, m, ev, id, e, pegar(id))));
        if (!levam.length && !per && ev.curou) { ev.total = ev.curou; ev.cura = ev.curou; }
        contar(c, m, ev);
        return { evento: registrar(c, ev) };
    }
    return { erro: "Ação desconhecida." };
}

/* ---------- respostas depois da rolagem: ímpeto, bloqueio e contra-ataque ---------- */

// O que cada pessoa ainda pode fazer sobre uma jogada. Só vale até o turno passar.
function respostas(c, m, id) {
    const f = m.achar(id), it = item(c, id);
    if (c.fase !== "turnos" || !f || !it) return [];
    const saida = [];
    c.eventos.filter(e => e.turno === c.turno && e.d20 !== undefined && e.tipo !== "iniciativa").forEach(e => {
        if (e.de === id && e.sucesso === false && !e.impeto && (e.naoQuer || []).indexOf(id) < 0 && f.impeto > 0 && f.vida > 0) saida.push({ tipo: "impeto", evento: e.id });
        const a = e.alvos.find(x => x.id === id);
        if (!a || e.de === id || !it.reacao) return;
        if ((e.naoQuer || []).indexOf(id) >= 0) return;
        if (a.ok && a.dano && a.antes > 0 && !a.bloqueio) saida.push({ tipo: "bloquear", evento: e.id }, { tipo: "desviar", evento: e.id });
        if (!a.ok && a.margem <= -5 && f.vida > 0 && (m.achar(e.de) || {}).vida > 0) saida.push({ tipo: "contra", evento: e.id });
    });
    return saida;
}

// A pessoa prefere não responder: a mesa não precisa esperar por ela
function dispensar(c, m, id) {
    respostas(c, m, id).forEach(r => { const e = c.eventos.find(x => x.id === r.evento); e.naoQuer = (e.naoQuer || []).filter(x => x !== id).concat([id]); });
    return {};
}

// Quem está na vez já fez o que podia? Então o turno pode passar sozinho.
// Se alguém ainda puder responder, espera mais, e mais ainda quando quem decide é um jogador.
function passagem(c, m) {
    const it = c.fase === "turnos" ? item(c, c.atual) : null;
    if (!it || it.acoes > 0) return null;
    const esperando = c.itens.filter(i => respostas(c, m, i.id).length), jogador = esperando.some(i => m.achar(i.id).lado === "jogador");
    return { chave: `${c.cid}|${c.turno}|${c.serie}|${esperando.length}`, ms: jogador ? ESPERA_JOGADOR : esperando.length ? ESPERA_NPC : ESPERA_TURNO };
}

function responder(c, m, id, tipo, evId, rng) {
    if (!respostas(c, m, id).some(r => r.tipo === tipo && r.evento === evId)) return { erro: "Não dá mais para responder a essa jogada." };
    const ev = c.eventos.find(e => e.id === evId), f = m.achar(id), it = item(c, id), cb = FR.combate(f.estado);

    if (tipo === "impeto") {
        ev.impeto = true;
        m.mudar(id, { impetoGasto: num(f.estado.campos.impetoGasto, 0) + 1 });
        const r = FR.rolarTeste(ev.bonus, ev.modo, null, rng), melhor = r.total > ev.total || r.critico;
        const n = Object.assign({}, ev, { titulo: ev.titulo.replace(/ \(ímpeto\)$/, "") + " (ímpeto)", d20: r.d20, dados: r.dados, total: Math.max(r.total, ev.total), critico: r.critico, desastre: !melhor && ev.desastre && r.desastre, alvos: [], impeto: true });
        if (ev.tipo === "pericia") {
            n.sucesso = n.critico || (!n.desastre && n.total >= ev.dt);
            n.alvos = ev.alvos.map(a => ({ id: a.id, ok: n.sucesso }));
            n.texto = `${f.nome} usou ímpeto em ${ev.titulo} e tirou ${n.total}: ${n.sucesso ? "passou" : "falhou"}.`;
        } else {
            if (n.golpe) n.golpe = Object.assign({}, n.golpe);
            resolverGolpe(c, m, n, ev.alvos.map(a => a.id).filter(x => (m.achar(x) || {}).vida >= 0));
            contar(c, m, n);
        }
        return { evento: registrar(c, n) };
    }

    it.reacao = false;
    if (tipo === "bloquear" || tipo === "desviar") {
        const foge = tipo === "desviar";
        const a = ev.alvos.find(x => x.id === id);
        a.bloqueio = true;
        const r = FR.rolarTeste((foge ? FR.bonusPericia(f.estado, "reflexo") + DESVIAR : cb.bloqueio) + somaTestes(it), "", ev.total, rng);
        let vida = f.vida;
        const n = { de: id, tipo: "bloqueio", titulo: foge ? "Desvio" : "Bloqueio", d20: r.d20, dados: r.dados, bonus: r.bonus, total: r.total, critico: r.critico, desastre: r.desastre, sucesso: r.sucesso, alvos: [{ id, ok: r.sucesso }] };
        if (r.sucesso) {
            // refaz a conta do golpe com metade do dano (ou nenhum), sem perder o que mudou na vida depois dele
            const escudo = a.escudo || 0, leva = foge ? 0 : Math.ceil(a.dano / 2), noEscudo = Math.min(escudo, leva);
            const volta = (a.dano - escudo) - (leva - noEscudo);
            if (escudo > noEscudo) devolverVidaExtra(it, a, escudo - noEscudo);
            n.alvos[0].cura = volta;
            vida = Math.min(f.vidaMax, f.vida + volta);
            m.mudar(id, { vida });
        }
        if (r.sucesso && foge && a.condIds) it.conds = it.conds.filter(x => a.condIds.indexOf(x.id) < 0);
        n.texto = r.sucesso ? (foge ? `${f.nome} desviou e não levou nada${queda(vida)}.` : `${f.nome} bloqueou e levou só metade do dano${queda(vida)}.`) : `${f.nome} tentou ${tipo} e não conseguiu.`;
        return { evento: registrar(c, n) };
    }
    const r = FR.rolarTeste(cb.ataque + somaCond(it, "atq"), "", null, rng);
    const n = { de: id, tipo: "ataque", titulo: "Contra-ataque", modo: "", d20: r.d20, dados: r.dados, bonus: r.bonus, total: r.total, critico: r.critico, desastre: r.desastre, sucesso: null, alvos: [], golpe: { arma: true }, impeto: true };
    resolverGolpe(c, m, n, [ev.de]);
    contar(c, m, n);
    return { evento: registrar(c, n) };
}

/* ---------- o que os jogadores enxergam ---------- */

// cena: ids na mesa quando não há combate. Inimigo sai sem números: só a barra de vida.
// tudo: a versão do mestre, com os números de todo mundo.
function vista(c, m, cena, tudo) {
    const emCombate = c.fase !== "livre", ids = emCombate ? c.itens.map(i => i.id) : cena;
    const cartas = ids.map(id => {
        const f = m.achar(id), it = item(c, id);
        if (!f) return null;
        const k = { id, dono: f.dono || "", nome: f.nome, sub: f.sub || "", lado: f.lado, esquerda: f.esquerda === undefined ? f.lado === "jogador" : !!f.esquerda, inimigo: f.inimigo, tipo: f.tipo || "", foto: !!f.foto, cor: f.cor || "", vidaPct: f.vida <= 0 ? 0 : Math.max(1, Math.round(f.vida / f.vidaMax * 100)), caido: f.vida <= 0, morto: f.vida < 0, conds: it ? it.conds.map(x => { const k = info(x); return { nome: k.nome, bom: !!k.bom, rod: x.rod }; }) : [], fora: f.lado === "jogador" && !!f.dono && !f.online };
        if (!f.inimigo || tudo) Object.assign(k, { vida: f.vida, vidaMax: f.vidaMax, energia: f.energia, energiaMax: f.energiaMax });
        if (it) {
            k.ini = it.ini;
            if (f.lado === "jogador" || tudo) Object.assign(k, { mao: it.mao, acoes: it.acoes, mov: it.mov, livre: it.livre, reacao: it.reacao, respostas: respostas(c, m, id) });
        }
        return k;
    }).filter(Boolean);
    const segredo = e => !tudo && (m.achar(e.de) || { inimigo: true }).inimigo;
    const eventos = c.eventos.slice(0, 8).map(e => ({
        id: e.id, de: e.de, tipo: e.tipo, titulo: e.titulo, texto: e.texto, d20: e.d20, dados: e.dados, bonus: segredo(e) ? null : e.bonus, total: e.total,
        critico: !!e.critico, desastre: !!e.desastre, sucesso: e.sucesso === undefined ? null : e.sucesso, detalhe: segredo(e) ? "" : e.golpe && e.golpe.detalhe ? e.golpe.detalhe : e.detalheCura || "",
        alvos: e.alvos.map(a => ({ id: a.id, ok: a.ok, dano: a.dano || 0, cura: a.cura || 0, cond: a.cond || "", caiu: a.caiu || "" }))
    }));
    return { fase: c.fase, cid: c.cid, rodada: c.rodada, turno: c.turno, atual: c.fase === "turnos" ? c.atual : "", passa: m.auto === false ? null : passagem(c, m), cartas, eventos };
}

// Deixa um combate salvo (ou de versão anterior) no formato atual
function normalizar(d, ids) {
    const c = novo();
    if (!d || typeof d !== "object" || !Array.isArray(d.itens)) return c;
    c.serie = Math.max(0, num(d.serie, 0)); // nunca volta: o número das jogadas não pode repetir
    c.itens = d.itens.filter(i => i && ids.has(i.id)).map(i => ({
        id: i.id, ini: i.ini === null ? null : num(i.ini, 0), acoes: num(i.acoes, 1), mov: num(i.mov, 1), livre: num(i.livre, 1), reacao: i.reacao !== false, firme: !!i.firme,
        conds: (Array.isArray(i.conds) ? i.conds : []).filter(info).map(x => Object.assign({ id: x.id, rod: FR.clamp(num(x.rod, 1), 0, 99) }, x.v === undefined ? {} : { v: num(x.v, 1) })),
        mao: i.mao && Array.isArray(i.mao.sorteadas) ? { sorteadas: i.mao.sorteadas.map(String), escolhida: String(i.mao.escolhida || ""), pronto: !!i.mao.pronto, faltam: num(i.mao.faltam, 0) } : null
    }));
    if (!c.itens.length) return c;
    c.sairam = (Array.isArray(d.sairam) ? d.sairam : []).filter(id => ids.has(id));
    c.fase = FASES.indexOf(d.fase) > 0 ? d.fase : "turnos";
    c.cid = String(d.cid || Date.now().toString(36));
    c.rodada = Math.max(1, num(d.rodada, 1));
    c.turno = Math.max(0, num(d.turno, 1));
    c.atual = c.itens.some(i => i.id === d.atual) ? d.atual : c.itens[0].id;
    c.eventos = (Array.isArray(d.eventos) ? d.eventos : []).filter(e => e && typeof e === "object" && Array.isArray(e.alvos)).slice(0, MAX_EVENTOS);
    return c;
}

raiz.FRCombate = {
    MAO_TOTAL, VARIOS, EFEITOS, info, arrumarHabilidade, efeitosDe, listaEfeitos, custoDe, energiaAutomatica, forcaDe, FAIXAS, faixasDe, faixaDe, parteDaVida, ajustarAoNivel, temEfeito, periciaDe, resisteCom, PERICIAS_ATAQUE, passagem, dispensar, novo, item, somaCond, tipoHabilidade, habilidadesValidas, maoDe, porCondicao,
    chamarIniciativa, girarIniciativa, avancarFase, escolherCarta, entrar, sair, encerrar, passar, ordenar, agir, respostas, responder, vista, normalizar
};
if (typeof module !== "undefined" && module.exports) module.exports = raiz.FRCombate;
})(typeof window !== "undefined" ? window : globalThis);
