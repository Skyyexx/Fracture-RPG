/* FRACTURE — regras do sistema (v6)
   Este arquivo é a única fonte das contas: a ficha (index.html) e o painel (mestre.html) usam os dois a mesma cópia.
   Mudou uma fórmula aqui, mudou nos dois lados. */
(function (raiz) {
"use strict";

const VERSAO = 6;
const ATRIBUTOS = ["fis", "men", "con", "agi", "pre", "von"];
const NOMES_ATRIBUTOS = { fis: "Físico", men: "Mental", con: "Constituição", agi: "Agilidade", pre: "Presença", von: "Vontade" };
const USO_ATRIBUTOS = {
    fis: "acerto e dano de armas",
    men: "energia e investigação",
    con: "vida e resistência",
    agi: "defesa e iniciativa",
    pre: "ímpeto e interação",
    von: "energia e magia"
};

const PERICIAS = [
    { chave: "luta", nome: "Luta", atributo: "fis", uso: "acertar corpo a corpo" },
    { chave: "pontaria", nome: "Pontaria", atributo: "fis", uso: "acertar à distância" },
    { chave: "atletismo", nome: "Atletismo", atributo: "fis", uso: "correr, saltar, escalar, agarrar" },
    { chave: "investigacao", nome: "Investigação", atributo: "men", uso: "achar pistas e ligar fatos" },
    { chave: "inteligencia", nome: "Inteligência", atributo: "men", uso: "conhecimento e tecnologia" },
    { chave: "percepcao", nome: "Percepção", atributo: "men", uso: "notar o que está escondido" },
    { chave: "criminalidade", nome: "Criminalidade", atributo: "men", uso: "fechaduras, furtos, submundo" },
    { chave: "resistencia", nome: "Resistência", atributo: "con", uso: "bloquear, aguentar veneno e dor" },
    { chave: "determinacao", nome: "Determinação", atributo: "con", uso: "continuar de pé, resistir a medo" },
    { chave: "sobrevivencia", nome: "Sobrevivência", atributo: "con", uso: "rastrear, acampar, clima hostil" },
    { chave: "reflexo", nome: "Reflexo", atributo: "agi", uso: "soma na defesa, escapar de áreas" },
    { chave: "iniciativa", nome: "Iniciativa", atributo: "agi", uso: "agir antes no combate" },
    { chave: "furtividade", nome: "Furtividade", atributo: "agi", uso: "esconder-se, seguir, fugir" },
    { chave: "persuasao", nome: "Persuasão", atributo: "pre", uso: "convencer, negociar, seduzir" },
    { chave: "enganacao", nome: "Enganação", atributo: "pre", uso: "mentir, distrair, disfarçar" },
    { chave: "adestramento", nome: "Adestramento", atributo: "pre", uso: "lidar com criaturas e aliados" },
    { chave: "magia", nome: "Magia", atributo: "von", uso: "acertar e controlar magias" },
    { chave: "controle", nome: "Controle", atributo: "von", uso: "manter a calma e o poder estável" },
    { chave: "pressentimento", nome: "Pressentimento", atributo: "von", uso: "sentir perigo e intenções" }
];
// perícias da v5 que foram juntadas: a ficha fica com o maior nível entre as duas e os pontos da outra voltam
const PERICIAS_JUNTADAS = { diplomacia: "persuasao", seducao: "persuasao", distracao: "enganacao", fuga: "furtividade", tranquilidade: "controle" };

const TIERS = ["Treinado", "Especializado", "Mestre"];
const TIERS_BONUS = [2, 4, 6];

const ARMAS_CLASSES = {
    leve: { nome: "Leve", dado: "1d6", acerto: 1 },
    media: { nome: "Média", dado: "1d8", acerto: 0 },
    pesada: { nome: "Pesada", dado: "1d12", acerto: -1 },
    outra: { nome: "Outra", dado: "1d8", acerto: 0 }
};
const ARMAS_TIPOS = { luta: "Corpo a corpo", pontaria: "À distância", magia: "Mágica" };

// Patente: o quanto uma ficha do mestre pesa no combate, sem mexer no nível dela
const PATENTES = {
    normal: { nome: "Rival", vida: 1, dano: 1, acoes: 1, desc: "mesma força de um jogador do nível dele" },
    lacaio: { nome: "Lacaio", vida: 0.3, dano: 0.5, acoes: 1, desc: "cai em 1 ou 2 golpes; use em bando" },
    comum: { nome: "Comum", vida: 0.7, dano: 0.8, acoes: 1, desc: "um por jogador dá uma luta fácil" },
    elite: { nome: "Elite", vida: 1.8, dano: 1.35, acoes: 1, desc: "vale por dois jogadores" },
    chefe: { nome: "Chefe", vida: 3.8, dano: 1.3, acoes: 2, desc: "encara 4 jogadores do mesmo nível; 2 ações por rodada" },
    lendario: { nome: "Lendário", vida: 4, dano: 1.05, acoes: 3, desc: "luta final, pode dar errado; 3 ações por rodada" }
};
const ORDEM_PATENTES = ["lacaio", "comum", "normal", "elite", "chefe", "lendario"];

const USO_PATENTES = {
    lacaio: "Bandos. Cai em 1 ou 2 golpes",
    comum: "Capanga normal. Um por jogador dá uma luta fácil",
    normal: "Duelo. Mesma força de um jogador",
    elite: "Braço direito do vilão. Vale por dois jogadores",
    chefe: "Chefão da sessão. Encara 4 jogadores sozinho",
    lendario: "Luta final. O grupo pode perder"
};

const CONDICOES = [
    { id: "caido", nome: "No chão", atq: -2, def: -2, efeito: "−2 no ataque e na defesa. Levantar gasta o movimento." },
    { id: "atordoado", nome: "Atordoado", atq: 0, def: -2, perdeAcao: true, efeito: "Perde a ação padrão e fica com −2 na defesa. Ninguém perde dois turnos seguidos." },
    { id: "sangrando", nome: "Sangrando", atq: 0, def: 0, efeito: "No começo do turno perde 5% da vida máxima (mínimo 2)." },
    { id: "envenenado", nome: "Envenenado", atq: -2, def: 0, efeito: "−2 em ataques e testes." },
    { id: "cego", nome: "Cego", atq: -4, def: -2, efeito: "−4 no ataque e −2 na defesa." },
    { id: "lento", nome: "Lento", atq: 0, def: -1, efeito: "Metade do deslocamento e −1 na defesa." },
    { id: "preso", nome: "Preso", atq: -2, def: -2, efeito: "Não se move, −2 no ataque e na defesa. Atletismo ou Furtividade para sair." },
    { id: "amedrontado", nome: "Amedrontado", atq: -2, def: 0, efeito: "−2 no ataque e não se aproxima da fonte do medo." },
    { id: "enfraquecido", nome: "Enfraquecido", atq: 0, def: 0, dano: 0.5, efeito: "Causa metade do dano." },
    { id: "protegido", nome: "Protegido", atq: 0, def: 2, bom: true, efeito: "+2 na defesa." },
    { id: "inspirado", nome: "Inspirado", atq: 2, def: 0, bom: true, efeito: "+2 em ataques e testes." },
    { id: "furioso", nome: "Furioso", atq: 1, def: -2, dano: 1.25, bom: true, efeito: "+1 no ataque, +25% de dano, −2 na defesa." }
];

// Teste de perícia contra alguém: a perícia que o alvo usa para resistir. As que não estão aqui resistem com a mesma perícia.
const RESISTE = { enganacao: "pressentimento", persuasao: "controle", furtividade: "percepcao", criminalidade: "percepcao", investigacao: "enganacao", luta: "reflexo", pontaria: "reflexo", magia: "controle" };

const DIFICULDADES = [
    { nome: "Fácil", dt: 8 }, { nome: "Média", dt: 12 }, { nome: "Difícil", dt: 16 }, { nome: "Muito difícil", dt: 20 }, { nome: "Heroica", dt: 25 }
];

/* ---------- utilidades ---------- */
function num(v, padrao) { const n = parseInt(v, 10); return isNaN(n) ? (padrao === undefined ? 0 : padrao) : n; }
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
// Exatamente 0 = nocauteado. Abaixo de 0 = morto.
const VIDA_MINIMA = -9999;
function estadoVida(v) { return v > 0 ? "" : v === 0 ? "Nocauteado" : "Morto"; }
function sinal(n) { return (n < 0 ? "−" : "+") + Math.abs(n); }

/* ---------- progressão ---------- */
function pontosAtributo(nivel) { return 12 + (nivel - 1) * 3; }
function tetoAtributo(nivel) { return 6 + nivel; }
function pontosPericia(nivel) { return 5 + Math.floor((nivel - 1) / 2); }
// +1 a cada 2 pontos até 10; depois disso, +1 a cada 4
function bonusAtributo(v) { return v <= 10 ? Math.floor(v / 2) : 5 + Math.floor((v - 10) / 4); }

function vidaBase(con, lv) { return 20 + con * 3 + lv * 2; }
function energiaBase(von, men) { return 20 + von * 3 + men * 2; }

/* ---------- dados ---------- */
function rolarDado(lados, rng) { return Math.floor((rng || Math.random)() * lados) + 1; }

// Lê expressões como "2d6+4", "1d8 + 1d6 - 2". Devolve null se não for uma expressão de dados.
function lerDados(texto) {
    const t = String(texto === undefined || texto === null ? "" : texto).toLowerCase().replace(/\s+/g, "").replace(/−/g, "-");
    if (!t || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(t)) return null;
    const partes = [];
    (t.match(/[+-]?(\d*d\d+|\d+)/g) || []).forEach(p => {
        const s = p[0] === "-" ? -1 : 1;
        const c = p.replace(/^[+-]/, "");
        if (c.indexOf("d") >= 0) {
            const [q, l] = c.split("d");
            partes.push({ s, qtd: clamp(q === "" ? 1 : num(q, 1), 0, 100), lados: clamp(num(l, 6), 1, 1000) });
        } else partes.push({ s, fixo: num(c, 0) });
    });
    return partes;
}
function mediaDados(texto) {
    const p = lerDados(texto);
    return p ? p.reduce((a, x) => a + x.s * (x.fixo !== undefined ? x.fixo : x.qtd * (x.lados + 1) / 2), 0) : 0;
}
function rolarExpressao(texto, rng) {
    const p = lerDados(texto);
    if (!p) return null;
    let total = 0;
    const det = [];
    p.forEach(x => {
        if (x.fixo !== undefined) { total += x.s * x.fixo; if (x.fixo) det.push((x.s < 0 ? "− " : (det.length ? "+ " : "")) + x.fixo); return; }
        const r = [];
        for (let i = 0; i < x.qtd; i++) r.push(rolarDado(x.lados, rng));
        const soma = r.reduce((a, b) => a + b, 0);
        total += x.s * soma;
        det.push((x.s < 0 ? "− " : (det.length ? "+ " : "")) + `${x.qtd}d${x.lados} [${r.join(", ")}]`);
    });
    return { total, detalhe: det.join(" ") };
}
// Teste de d20. modo: "" normal, "vantagem" (rola 2 e fica com o maior), "desvantagem" (fica com o menor)
function rolarTeste(bonus, modo, dt, rng) {
    const a = rolarDado(20, rng), b = modo ? rolarDado(20, rng) : null;
    const d20 = modo === "vantagem" ? Math.max(a, b) : modo === "desvantagem" ? Math.min(a, b) : a;
    const total = d20 + bonus;
    const critico = d20 === 20, desastre = d20 === 1;
    let sucesso = null;
    if (dt !== null && dt !== undefined && dt !== "") sucesso = critico ? true : desastre ? false : total >= num(dt, 0);
    return { d20, dados: modo ? [a, b] : [a], bonus, total, critico, desastre, sucesso };
}

/* ---------- ficha ---------- */
function nivel(est) { return clamp(num(est.campos.nivel, 1), 1, 300); }
function atributoBruto(est, id) { return Math.max(1, num(est.campos[id], 1)); }
// Ponto acima do teto do level continua guardado na ficha, só não conta até o level alcançar
function atributo(est, id) { return Math.min(atributoBruto(est, id), tetoAtributo(nivel(est))); }
function pontosRestantes(est) { return pontosAtributo(nivel(est)) - (ATRIBUTOS.reduce((s, id) => s + atributoBruto(est, id), 0) - 6); }
function acimaDoTeto(est) { const t = tetoAtributo(nivel(est)); return ATRIBUTOS.filter(id => atributoBruto(est, id) > t); }
function limitarAtributo(est, id, val) {
    val = Math.max(1, num(val, 1));
    const outros = ATRIBUTOS.filter(a => a !== id).reduce((s, a) => s + atributoBruto(est, a), 0);
    const porPontos = Math.max(1, pontosAtributo(nivel(est)) - (outros - 6));
    return Math.min(val, porPontos, tetoAtributo(nivel(est)));
}
function periciasRestantes(est) { return pontosPericia(nivel(est)) - Object.values(est.pericias).reduce((s, i) => s + i + 1, 0); }
function treino(est, chave) {
    const i = est.pericias[chave];
    return i === undefined ? { bonus: 0, tier: "Sem treino" } : { bonus: TIERS_BONUS[i], tier: TIERS[i] };
}
function alternarPericia(est, chave, idx) {
    const atual = est.pericias[chave];
    if (atual === idx) { if (idx === 0) delete est.pericias[chave]; else est.pericias[chave] = idx - 1; return true; }
    const extra = (idx + 1) - (atual === undefined ? 0 : atual + 1);
    if (extra > 0 && extra > periciasRestantes(est)) return false;
    est.pericias[chave] = idx;
    return true;
}
function bonusPericia(est, chave) {
    const p = PERICIAS.find(x => x.chave === chave);
    return bonusAtributo(atributo(est, p.atributo)) + treino(est, chave).bonus;
}
function patente(est) { return PATENTES[est.campos.patente] || PATENTES.normal; }

// Todos os números de combate de uma ficha
function combate(est) {
    const c = est.campos, at = {};
    ATRIBUTOS.forEach(id => { at[id] = atributo(est, id); });
    const pat = patente(est);
    const lv = nivel(est);
    const vidaMax = Math.max(1, Math.round(vidaBase(at.con, lv) * pat.vida));
    const energiaMax = energiaBase(at.von, at.men);

    let tipo = ARMAS_TIPOS[c["arma-tipo"]] ? c["arma-tipo"] : "";
    if (!tipo) tipo = Object.keys(ARMAS_TIPOS).reduce((m, k) => (bonusPericia(est, k) > bonusPericia(est, m) ? k : m), "luta");
    const classeId = ARMAS_CLASSES[c["arma-classe"]] ? c["arma-classe"] : "media";
    const classe = ARMAS_CLASSES[classeId];
    const dado = classeId === "outra" && lerDados(c["arma-dado"]) ? String(c["arma-dado"]).trim() : classe.dado;
    const attr = tipo === "magia" ? at.von : at.fis;
    const bonusArma = num(c["arma-bonus"], 0);
    const fixo = Math.round((Math.floor((attr + lv) / 2) + bonusArma) * pat.dano);
    const dadoMedio = mediaDados(dado) * pat.dano;

    return {
        at, vidaMax, energiaMax, tipo, dado, fixo,
        ataque: bonusPericia(est, tipo) + classe.acerto,
        defesa: 10 + bonusPericia(est, "reflexo") + num(c["def-bonus"], 0),
        iniciativa: bonusPericia(est, "iniciativa"),
        bloqueio: bonusPericia(est, "resistencia"),
        dt: 10 + bonusPericia(est, tipo),
        impetoMax: clamp(1 + Math.floor(at.pre / 4), 1, 6),
        danoFator: pat.dano,
        danoTexto: (pat.dano === 1 ? dado : `${dado} ×${String(pat.dano).replace(".", ",")}`) + (fixo ? ` ${fixo < 0 ? "−" : "+"} ${Math.abs(fixo)}` : ""),
        danoMedio: Math.round((dadoMedio + fixo) * 10) / 10,
        acoes: pat.acoes, patente: pat
    };
}
// Rola o dano do ataque básico. Crítico: +50% no total.
function rolarDano(cb, opts, rng) {
    opts = opts || {};
    const r = rolarExpressao(cb.dado, rng);
    let total = r.total * cb.danoFator + cb.fixo;
    if (opts.critico) total *= 1.5;
    if (opts.fator) total *= opts.fator;
    total = Math.max(1, Math.ceil(total));
    return { total, detalhe: `${r.detalhe}${cb.danoFator !== 1 ? " ×" + String(cb.danoFator).replace(".", ",") : ""}${cb.fixo ? ` ${sinal(cb.fixo)}` : ""}${opts.critico ? " ×1,5 (crítico)" : ""}${opts.fator && opts.fator !== 1 ? ` ×${String(opts.fator).replace(".", ",")} (condição)` : ""}` };
}

/* ---------- compatibilidade com fichas antigas ---------- */
// Aceita ficha de qualquer versão e devolve no formato atual. Pode ser chamada várias vezes sem efeito extra.
function migrarPericias(per) {
    const out = {};
    if (!per || typeof per !== "object" || Array.isArray(per)) return out;
    Object.keys(per).forEach(k => {
        const i = per[k];
        if (i !== 0 && i !== 1 && i !== 2) return;
        const chave = PERICIAS_JUNTADAS[k] || k;
        if (!PERICIAS.some(p => p.chave === chave)) return;
        if (out[chave] === undefined || i > out[chave]) out[chave] = i;
    });
    return out;
}

// Traz uma ficha de versão anterior para as regras atuais. Devolve a lista do que mudou (vazia se já estava em dia).
function migrarEstado(est) {
    const mudancas = [];
    const antiga = num(est.versao, 0) < VERSAO;
    const antes = est.pericias && typeof est.pericias === "object" ? est.pericias : {};
    est.pericias = migrarPericias(antes);
    if (!antiga) return mudancas;
    if (!est.campos || typeof est.campos !== "object" || Array.isArray(est.campos)) est.campos = {};
    const c = est.campos;
    const nomes = { diplomacia: "Diplomacia", seducao: "Sedução", distracao: "Distração", fuga: "Fuga", tranquilidade: "Tranquilidade" };
    Object.keys(PERICIAS_JUNTADAS).forEach(k => {
        if (antes[k] !== undefined && antes[k] !== null) mudancas.push(`${nomes[k]} agora faz parte de ${PERICIAS.find(p => p.chave === PERICIAS_JUNTADAS[k]).nome}`);
    });
    // quem estava com vida ou energia cheia continua cheio com o máximo novo
    const con = atributoBruto(est, "con"), von = atributoBruto(est, "von");
    if (num(c.vidaAtual, -1) >= 20 + con * 5) c.vidaAtual = "";
    if (num(c.energiaAtual, -1) >= 20 + von * 5) c.energiaAtual = "";
    const teto = acimaDoTeto(est);
    if (teto.length) mudancas.push(`${teto.map(a => NOMES_ATRIBUTOS[a]).join(", ")} acima do limite do level (${tetoAtributo(nivel(est))}): redistribua os pontos que sobraram`);
    est.versao = VERSAO;
    return mudancas;
}

// Páginas da aba Regras. mestre: true aparece só no painel.
const tabela = (cab, linhas) => `<table><thead><tr>${cab.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
// Exemplos de como as forças prontas crescem. Iguais aos que a ficha calcula em fracture-combate.js.
const CRESCE = nv => [nv, ...({ 1: [33, "2d8+5", "2d6+3", "2d12+7"], 6: [50, "2d12+9", "2d10+6", "3d12+12"], 12: [72, "3d12+12", "3d12+4", "5d12+13"], 20: [100, "5d12+13", "4d12+8", "7d12+18"], 30: [136, "7d12+16", "5d12+14", "8d12+35"] })[nv]];
const REGRAS = [
{ id: "basico", nome: "O básico", html: `
<section><h3>O teste</h3>
<p class="regra-formula">d20 + bônus do atributo + treino da perícia</p>
<p>O bônus sobe <b>+1 a cada 2 pontos</b> até o atributo 10 e <b>+1 a cada 4</b> depois disso. A ficha já faz essa conta. Treinado soma +2, Especializado +4 e Mestre +6.</p>
${tabela(["Dificuldade", "Número"], DIFICULDADES.map(d => [d.nome, d.dt]))}
<p><b>20 no dado</b> sempre passa e <b>1 no dado</b> sempre falha. Com vantagem, role dois d20 e fique com o maior. Com desvantagem, fique com o menor.</p></section>
<section><h3>Atributos</h3>
${tabela(["Atributo", "Para que serve"], ATRIBUTOS.map(a => [NOMES_ATRIBUTOS[a], USO_ATRIBUTOS[a]]))}
<p>São 12 pontos no level 1 e +3 por level. Nenhum atributo passa de <b>6 + level</b>.</p></section>
<section><h3>Vida, energia e ímpeto</h3>
<ul><li><b>Vida:</b> 20 + Constituição × 3 + level × 2.</li><li><b>Energia:</b> 20 + Vontade × 3 + Mental × 2.</li>
<li><b>Ímpeto:</b> 1 + 1 a cada 4 de Presença, no máximo 6. Gaste 1 para rolar de novo um teste seu e ficar com o melhor.</li>
<li><b>Fim do combate:</b> todo jogador que participou recupera a vida, a energia e o ímpeto inteiros, na hora. Quem foi nocauteado também. Quem morreu, não.</li></ul></section>` },
{ id: "mesa", nome: "A mesa de cartas", html: `
<section><h3>Como a mesa funciona</h3>
<p>Quando você conecta com o código, a mesa aparece na aba <b>Mesa</b>. Jogadores e aliados ficam à esquerda, NPCs e inimigos à direita, e cada um é uma carta com foto, nome e vida.</p>
<ul><li>De você e dos aliados dá para ver os números. Dos inimigos, só a <b>barra de vida</b>.</li>
<li>Quem resolve tudo é o painel do mestre, então ele precisa estar aberto.</li>
<li>Fora do combate, clique em alguém para testar uma perícia ou usar uma habilidade que ajuda. Para atacar, só depois da iniciativa.</li></ul></section>
<section><h3>Do começo ao fim</h3>
<ol><li><b>Iniciativa:</b> o mestre chama e aparece um dado na sua tela. Gire: d20 + Agilidade + Reflexo. Os inimigos giram sozinhos e a ordem se monta do maior para o menor.</li>
<li><b>Mão de cartas:</b> 3 habilidades suas são sorteadas e chegam viradas para baixo: clique para ver cada uma. Depois, clique em uma das que sobraram e ela já vai como quarta carta. Neste combate valem só essas 4, mais o ataque básico e as perícias. Tenha pelo menos <b>4 habilidades</b> na ficha.</li>
<li><b>Turnos:</b> a carta de quem está na vez brilha. Na sua vez, clique em um inimigo ou aliado, escolha a ação e pronto: o dado rola e dano, cura, energia e condições já são aplicados.</li>
<li><b>Fim do turno:</b> usou a ação, o turno passa sozinho depois de uns segundos. Se não quiser agir, clique em <b>Passar a vez</b>. O combate termina quando o mestre encerrar, e aí a vida, a energia e o ímpeto dos jogadores voltam ao máximo.</li></ol></section>
<section><h3>O que dá para fazer com um alvo</h3>
<ul><li><b>Atacar:</b> ataque básico com a sua arma contra a defesa do alvo.</li>
<li><b>Habilidade:</b> uma carta da sua mão. As de vários alvos deixam marcar quem mais entra.</li>
<li><b>Perícia:</b> contra um inimigo, ele resiste. Com um aliado, o teste sai aberto e o mestre diz o que acontece.</li>
<li>Vantagem, desvantagem e bônus ficam embaixo da escolha. Use quando o mestre mandar.</li></ul></section>
<section><h3>Botões que aparecem na hora</h3>
<ul><li><b>Bloquear ou desviar:</b> quando um golpe acerta você.</li><li><b>Contra-atacar:</b> quando erram você por 5 ou mais.</li><li><b>Usar ímpeto:</b> quando o seu teste falha.</li></ul>
<p>Você tem uns 12 segundos para escolher, e a barrinha amarela mostra o tempo. Com <b>Deixar passar</b>, o jogo segue na hora.</p></section>` },
{ id: "combate", nome: "Combate", html: `
<section><h3>O turno</h3>
<ul><li><b>Cada turno:</b> uma ação padrão, um movimento e uma habilidade livre. A ação completa gasta a ação e o movimento.</li>
<li>Ataque básico, teste de perícia e a maioria das habilidades gastam a <b>ação padrão</b>. Quando ela acaba, o turno acaba, então use antes o que for livre ou de movimento.</li>
<li>Cada habilidade diz o que ela gasta do turno. Isso se chama <b>execução</b>, e a explicação de cada uma está em <b>Habilidades</b>.</li>
</ul></section>
<section><h3>Nocauteado e morto</h3>
<ul><li><b>Vida exatamente 0:</b> nocauteado. A vez é pulada, mas uma cura coloca a pessoa de pé com a vida que ela recebeu.</li>
<li><b>Vida abaixo de 0:</b> morto. Cura e habilidade não funcionam mais, e só o mestre pode trazer de volta.</li>
<li>O dano que sobra conta. Com 2 de vida, tomar 2 nocauteia e tomar 3 mata.</li>
<li>Quem já está nocauteado morre com qualquer dano.</li>
<li>Dá para <b>bloquear ou desviar</b> do golpe que derrubaria você, e isso pode salvar a sua vida. Se você já estava em 0 antes dele, não dá.</li>
<li>Vale para todo mundo: jogadores, aliados e inimigos.</li></ul></section>
<section><h3>Ataque e dano</h3>
<ul><li><b>Ataque:</b> d20 + Luta, Pontaria ou Magia contra a <b>defesa</b> do alvo. Igualou, acertou.</li>
<li><b>Defesa:</b> 10 + bônus de Agilidade + Reflexo. É um número fixo, ninguém rola para defender.</li>
<li><b>Dano:</b> dado da arma + metade de (atributo + level). O atributo é Físico, ou Vontade se a arma for mágica.</li>
<li><b>Crítico:</b> 20 no dado acerta sempre e causa 50% a mais de dano.</li></ul></section>
<section><h3>Armas</h3>
<p>O <b>tipo</b> diz qual perícia acerta com a arma e qual atributo aumenta o dano dela. Escolha na ficha, em <b>Arma principal</b>.</p>
${tabela(["Tipo", "Exemplos", "Acerta com", "Dano usa"], [["Corpo a corpo", "espada, soco", "Luta", "Físico"], ["À distância", "arco, pistola", "Pontaria", "Físico"], ["Mágica", "cajado, rajada de ki", "Magia", "Vontade"]])}
<ul><li><b>Automático (a melhor):</b> a ficha usa a perícia com o maior bônus entre Luta, Pontaria e Magia, e muda sozinha se outra passar na frente. Se empatar, vale a primeira nessa ordem. Na dúvida, deixe nesse.</li>
<li>O tipo vale também para as <b>habilidades</b> sem perícia escolhida: elas acertam com a mesma perícia da arma.</li></ul>
<p>A <b>classe</b> é o peso da arma: quanto mais pesada, mais dano e menos acerto.</p>
${tabela(["Classe", "Dano", "Acerto"], [["Leve", "1d6", "+1"], ["Média", "1d8", "0"], ["Pesada", "1d12", "−1"]])}
<ul><li><b>Outra:</b> você escreve o dado da arma. Combine com o mestre.</li>
<li><b>Bônus de dano</b> e <b>bônus de defesa</b> somam direto no resultado. Servem para itens especiais que o mestre der.</li></ul></section>
<section><h3>Reações</h3>
<p>Uma por rodada. Volta no começo do seu turno.</p>
<ul><li><b>Bloquear:</b> d20 + Resistência contra o total do ataque. Passou, leva metade do dano.</li>
<li><b>Desviar:</b> d20 + Reflexo − 5 contra o total do ataque. Passou, não leva nada.</li>
<li><b>Contra-atacar:</b> se o inimigo errar por 5 ou mais, faça um ataque básico nele.</li>
<li><b>Proteger:</b> se estiver ao lado de um aliado, leva o golpe no lugar dele. Avise o mestre, que passa o dano para você.</li></ul></section>` },
{ id: "habilidades", nome: "Habilidades", html: `
<section><h3>Usar uma habilidade</h3>
<ul><li><b>Dano:</b> d20 + o seu ataque sem contar a arma, contra a defesa do alvo. Acertou, rola o dano dela.</li>
<li><b>Com perícia escolhida:</b> Luta, Pontaria e Magia rolam contra a defesa. As outras rolam contra 10 + a perícia com que o inimigo resiste. Uma possessão com Controle, por exemplo, ele resiste com Controle.</li>
<li><b>Perícia em você ou em um aliado:</b> o teste é aberto, e o mestre diz o que acontece. Serve para disfarces e truques.</li>
<li><b>Debuff:</b> entra no inimigo quando você acerta.</li>
<li><b>Cura e buff:</b> em você ou em um aliado, funcionam sempre, sem precisar acertar.</li>
<li>Uma habilidade pode misturar tudo. Em inimigo, ele leva o dano e o debuff, e a cura e o buff ficam com você se acertar.</li>
<li>O mesmo efeito não acumula: vale o mais novo.</li>
<li>A <b>energia</b> sai na hora de usar, acertando ou não.</li>
<li><b>DT:</b> se o mestre pedir para o alvo resistir a algo, ele testa contra a sua DT, que é 10 + o seu ataque sem contar a arma.</li></ul></section>
<section><h3>Montar uma habilidade</h3>
<p>Na aba <b>Poderes</b>, abra a habilidade e preencha. A mesa usa estes campos:</p>
<ul><li><b>O que ela faz:</b> marque Dano, Cura, Buff ou Debuff, um ou mais.</li>
<li><b>Dano e cura:</b> escolha uma das 8 forças prontas ou escreva os seus dados, como 2d8+3.</li>
<li><b>Buff e debuff:</b> marque quantos quiser. Cada um muda ataque, defesa, dano ou perícias no valor que você escolher, ou é uma condição pronta.</li>
<li><b>Vida extra:</b> buff que absorve o dano antes da vida de verdade. <b>Vida por turno</b> cura um pouco no começo de cada turno.</li>
<li><b>Perícia do teste:</b> opcional, para quando a habilidade depende de algo que não é o seu ataque.</li>
<li><b>Quanto tempo dura:</b> em rodadas, contadas nos turnos de quem está com o efeito. "A cena toda" dura até o combate acabar.</li>
<li><b>Alvos:</b> um só ou vários de uma vez.</li>
<li><b>Execução:</b> o que ela gasta do seu turno: padrão, movimento, completa, livre ou reação.</li></ul></section>
<section><h3>As execuções</h3>
<p>No seu turno você tem <b>1 ação padrão</b>, <b>1 movimento</b> e <b>1 livre</b>. Entre um turno seu e o próximo, tem também <b>1 reação</b>. A execução diz qual deles a habilidade gasta.</p>
${tabela(["Execução", "O que gasta", "Quando usar"], [
["Padrão", "A ação padrão, a mesma do ataque básico e do teste de perícia.", "Na sua vez. Depois dela o turno passa sozinho. É a mais comum e a referência do gasto de energia."],
["Movimento", "O movimento. A ação padrão continua livre.", "Na sua vez, antes da ação padrão. Boa para um buff ou um golpe pequeno antes de atacar."],
["Completa", "A ação padrão e o movimento juntos.", "Na sua vez, se ainda não gastou o movimento. É o golpe carregado: gasta um pouco menos de energia, e as forças prontas são 15% maiores."],
["Livre", "Nem a ação nem o movimento, mas só dá para usar uma por turno.", "Na sua vez, antes da ação padrão. Soma com o movimento e com a ação no mesmo turno."],
["Reação", "A sua reação, a mesma de bloquear, desviar e contra-atacar.", "A qualquer momento do combate, até na vez dos outros. Se usar, fica sem defesa até o seu próximo turno."]
])}
<ul><li>Dá para usar uma livre, uma de movimento e a ação padrão <b>no mesmo turno</b>. Deixe a ação padrão por último.</li>
<li><b>Atordoado</b> perde a ação padrão, então também não usa a completa.</li>
<li>A mesa não mede distância. Andar pela cena é combinado com o mestre e não gasta o movimento da carta.</li>
<li>Se a execução ficar em branco, a mesa trata como padrão. Fora do combate, ela não faz diferença.</li></ul></section>
<section><h3>Forças prontas</h3>
<p>Marque <b>Dano</b> ou <b>Cura</b> e aparecem 8 botões, cada um com os dados e o gasto da habilidade inteira se você escolher aquele. Os valores já saem certos para o seu level. "Ataque comum" é o golpe básico de alguém do mesmo level.</p>
${tabela(["Dano", "Cura", "Força", "Quando faz sentido"], [
["Raspão", "Alívio", "0,5", "Quase de graça. Boa junto de um buff ou debuff."],
["Fraco", "Fraca", "0,8", "Um pouco menos que o ataque comum."],
["Médio", "Média", "1,2", "Um pouco mais que o ataque comum, para usar sempre."],
["Sólido", "Boa", "1,5", "Bate mais e ainda é barata."],
["Forte", "Forte", "1,9", "Gasta uns 25% da energia. Umas 4 vezes por combate."],
["Brutal", "Intensa", "2,4", "Uns 40%. Duas vezes por combate."],
["Devastador", "Milagrosa", "3", "Mais da metade. Uma vez por combate."],
["Cataclísmico", "Divina", "3,6", "Quase toda a energia. É o golpe final."]
])}
<ul><li>A cura devolve uns 25% menos que o dano da mesma força, porque curar não precisa acertar.</li>
<li>Com <b>vários alvos</b>, cada um recebe 40% do valor. Em <b>movimento, livre e reação</b>, os dados caem pela metade, porque você ainda age no mesmo turno.</li>
<li>Botão apagado passa da sua energia máxima.</li>
<li>Quer outro valor? Escreva. A ficha diz a qual força ele equivale e avisa se passou do limite.</li>
</ul></section>
<section><h3>A habilidade cresce com você</h3>
<p>Quando o level muda, <b>dano, cura, vida extra, vida por turno, bônus de dano e energia</b> se ajustam sozinhos. Vale para jogadores, aliados e inimigos. A vida também sobe com o level, então a mesma força cura ou tira sempre a mesma parte dela.</p>
${tabela(["Level", "Vida comum", "Dano Forte", "Cura Forte", "Cura Divina"], [1, 6, 12, 20, 30].map(CRESCE))}
<ul><li>A tabela é de execução padrão em um alvo. Forte tira uns 45% da vida ou cura uns 33%, e Divina cura mais de 60%.</li>
<li>Escreveu o seu valor? Ele fica igual no level de agora e cresce na mesma proporção depois.</li>
<li>Bônus de ataque, defesa e perícias não crescem, porque um ponto vale o mesmo em qualquer level.</li>
<li>Para travar os números, desmarque <b>Cresce com o level</b> na habilidade.</li></ul></section>
<section><h3>Quanto custa</h3>
<p>A ficha calcula o gasto sozinha. Ela compara a habilidade com um <b>ataque comum</b> do seu level: quanto mais forte, mais energia. A referência é a energia de um personagem comum do mesmo level, então quem investe em Vontade e Mental usa mais vezes.</p>
${tabela(["Força da habilidade", "Gasto"], [["Meio ataque comum", "uns 5%"], ["1 ataque comum", "8%"], ["1,5", "14%"], ["2", "28%"], ["3", "56%"]])}
<ul><li><b>Livre e reação</b> gastam mais, porque você ainda ataca no mesmo turno.</li>
<li><b>Vários alvos</b> multiplicam a força: por 3 no dano e por 2,5 no resto.</li>
<li><b>Duração</b> conta até 5 rodadas, que é o tamanho de uma luta normal.</li>
<li>Subiu de level? Os dados e o gasto sobem juntos.</li>
<li>Habilidade só de descrição não tem conta: você combina o gasto com o mestre e escreve.</li></ul></section>` },
{ id: "pericias", nome: "Perícias", html: `
<section><h3>Treino</h3><p>São 5 pontos no level 1 e +1 a cada 2 levels. Cada ponto sobe um degrau: Treinado (+2), Especializado (+4), Mestre (+6).</p></section>
<section><h3>Contra alguém</h3><p>Se você testa uma perícia contra um inimigo na mesa, o número a bater é <b>10 + a perícia que ele usa para resistir</b>. As que não estão na lista resistem com a mesma perícia.</p>
${tabela(["Você usa", "Ele resiste com"], Object.entries(RESISTE).map(([a, b]) => [a, b].map(k => PERICIAS.find(p => p.chave === k).nome)))}</section>
<section class="regra-larga"><h3>Lista</h3>${tabela(["Perícia", "Atributo", "Para que serve"], PERICIAS.map(p => [p.nome, NOMES_ATRIBUTOS[p.atributo], p.uso]))}</section>` },
{ id: "condicoes", nome: "Condições", html: `
<section class="regra-larga"><h3>Condições</h3>
${tabela(["Condição", "Efeito"], CONDICOES.map(c => [c.nome, c.efeito]))}
<p>O número ao lado da condição é quantas rodadas faltam. Ele cai no fim do turno de quem está com ela.</p></section>` },
{ id: "mestre", nome: "Para o mestre", mestre: true, html: `
<section><h3>Conduzir a mesa</h3>
<ol><li>Na aba <b>Combate</b>, marque os NPCs e inimigos que estão na cena. Os jogadores conectados entram sozinhos.</li>
<li>Clique em <b>Chamar iniciativa</b>. O dado aparece na tela de cada jogador. Se alguém demorar, use <b>Girar por quem falta</b>.</li>
<li>Cada jogador monta a mão de 4 cartas. Se alguém sumir, use <b>Começar sem esperar</b>.</li>
<li>Na vez de um NPC, clique no alvo e escolha a ação. NPCs podem usar todas as habilidades deles.</li>
<li>Depois da ação, o turno passa sozinho. Para segurar, desligue <b>Passar sozinho</b>. Termine com <b>Encerrar combate</b>: os jogadores recuperam tudo sozinhos, menos quem morreu, e os NPCs ficam como estavam. Para trazer alguém de volta, mude a vida na ficha.</li>
<li><b>Chamar alguém no meio:</b> clique em <b>+ Carta</b> no lado da mesa em que você quer a carta e escolha uma ficha pronta ou crie capangas na hora a partir de um modelo. Quem entra gira a iniciativa e já cai no lugar certo da ordem.</li>
<li><b>Tirar alguém:</b> clique na carta e depois em <b>Tirar da mesa</b>. A ficha continua guardada.</li>
<li><b>Mudar de lado:</b> arraste a carta até o outro lado e solte. Se soltar no mesmo lado, ela volta para o lugar. Também dá para clicar nela e usar <b>Mudar de lado</b>. O lado é só o lugar da carta.</li>
<li><b>Trocar entre inimigo, aliado e jogador:</b> clique na carta e escolha em <b>Esta carta é</b>. Ela fica no mesmo lugar e a cor muda na hora para todo mundo: vermelho é inimigo, verde é jogador e dourado é aliado.</li></ol></section>
<section><h3>Patentes</h3>
<p>A patente deixa uma ficha sua mais fraca ou mais forte <b>sem mudar o level</b>. Só você vê e mexe. Na ficha do jogador ela não existe.</p>
${tabela(["Patente", "Vida", "Dano", "Ações", "Quando usar"], ORDEM_PATENTES.map(p => [PATENTES[p].nome, Math.round(PATENTES[p].vida * 100) + "%", Math.round(PATENTES[p].dano * 100) + "%", PATENTES[p].acoes, USO_PATENTES[p]]))}
<p>Os números comparam com um jogador do mesmo level e com os mesmos atributos. O dano é o do ataque com a arma: as habilidades usam os dados escritos nelas. Ataque, defesa e energia não mudam.</p>
<h3>Exemplos com o grupo no level 5</h3>
<ul><li><b>Emboscada com 6 bandidos:</b> use Lacaio. Eles caem rápido e a luta não se arrasta.</li>
<li><b>Duelo contra um jogador:</b> use Rival, que tem a mesma força.</li>
<li><b>Chefão sozinho contra o grupo:</b> use Chefe. Ele aguenta bem mais e age 2 vezes por rodada.</li></ul>
<h3>Onde mudar</h3>
<ul><li>No campo <b>Patente</b>, ao abrir uma ficha ou criar de um modelo.</li>
<li>Cada modelo já vem com uma patente. Só mude se quiser alguém mais fraco ou mais forte.</li></ul></section>
<section><h3>Ajustes na mão</h3>
<ul><li>Embaixo da mesa dá para mudar vida, iniciativa e condições de qualquer um, e colocar ou tirar gente no meio do combate.</li>
<li>Se um jogador cair da conexão, escolha a carta dele em <b>Quem age</b> e jogue por ele.</li>
<li><b>Proteger</b> é manual: devolva a vida de quem foi protegido e tire de quem protegeu.</li></ul></section>
<section><h3>Cuidados</h3>
<ul><li>O painel precisa ficar aberto: é ele que resolve as jogadas.</li>
<li>Use um painel por vez na mesma mesa. Se abrir outro, vale o último.</li>
<li>Os jogadores não veem a vida, a energia nem o bônus dos inimigos.</li></ul></section>` }
];

const API = {
    VERSAO, ATRIBUTOS, NOMES_ATRIBUTOS, USO_ATRIBUTOS, PERICIAS, PERICIAS_JUNTADAS, TIERS, TIERS_BONUS, ARMAS_CLASSES, ARMAS_TIPOS,
    PATENTES, ORDEM_PATENTES, CONDICOES, DIFICULDADES, REGRAS, RESISTE,
    num, clamp, sinal, estadoVida, VIDA_MINIMA, pontosAtributo, tetoAtributo, pontosPericia, bonusAtributo, vidaBase, energiaBase,
    rolarDado, lerDados, mediaDados, rolarExpressao, rolarTeste,
    nivel, atributo, atributoBruto, pontosRestantes, acimaDoTeto, limitarAtributo, periciasRestantes, treino, alternarPericia, bonusPericia,
    patente, combate, rolarDano, migrarPericias, migrarEstado
};
raiz.FR = API;
if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
