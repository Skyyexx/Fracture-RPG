/* FRACTURE — fichas base da hierarquia da Fratura + gerador de variações.
   São fichas genéricas: só números, sem habilidade nem arquétipo.
   Para criar outra, copie uma linha de MODELOS e troque os valores.
   cat: categoria. O level vem da régua de força do painel. */
(function (raiz) {
"use strict";
const FR = raiz.FR || (typeof require !== "undefined" ? require("./fracture-regras.js") : null);

// Do topo para a base. nivel: level padrão, que o mestre muda na régua de força.
// Organizações e Lendas dividem o mesmo patamar, mas são coisas diferentes e uma pode ser mais forte que a outra. Elementais e Campeões também.
const CATEGORIAS = {
    kenonia: { nome: "Kenonia", patamar: 6, nivel: 60, cor: "#ff6fcf" },
    ancestrais: { nome: "Seres Ancestrais", patamar: 5, nivel: 35, cor: "#b48cff" },
    elementais: { nome: "Elementais", patamar: 4, nivel: 18, cor: "#ffb347" },
    campeoes: { nome: "Campeões", patamar: 4, nivel: 18, cor: "#ffd866" },
    organizacoes: { nome: "Organizações", patamar: 3, nivel: 10, cor: "#ff5d5d" },
    lendas: { nome: "Lendas", patamar: 3, nivel: 10, cor: "#ff8a5c" },
    influenciados: { nome: "Influenciados", patamar: 2, nivel: 5, cor: "#4fe0a0" },
    nativos: { nome: "Nativos", patamar: 1, nivel: 1, cor: "#5cc8ff" }
};

const MODELOS = [
{ id: "kenonia", nome: "Kenonia", cat: "kenonia", patente: "lendario", desc: "O topo da hierarquia. Ficha única, sem variação.", unico: true },
{ id: "ancestral", nome: "Ser Ancestral", cat: "ancestrais", patente: "lendario", desc: "Encara um grupo inteiro." },
{ id: "elemental", nome: "Elemental", cat: "elementais", patente: "elite", desc: "Vale por dois jogadores do mesmo level." },
{ id: "campeao", nome: "Campeão", cat: "campeoes", patente: "elite", desc: "Vale por dois jogadores do mesmo level." },
{ id: "lenda", nome: "Lenda", cat: "lendas", patente: "elite", desc: "Vale por dois jogadores do mesmo level." },
{ id: "lider", nome: "Líder de Organização", cat: "organizacoes", patente: "elite", desc: "Vale por dois jogadores do mesmo level." },
{ id: "membro", nome: "Membro de Organização", cat: "organizacoes", patente: "comum", desc: "Um por jogador dá uma luta fácil." },
{ id: "influenciado-exp", nome: "Influenciado Experiente", cat: "influenciados", patente: "normal", desc: "Tão forte quanto um jogador do mesmo level." },
{ id: "influenciado", nome: "Influenciado", cat: "influenciados", patente: "comum", desc: "Um por jogador dá uma luta fácil." },
{ id: "nativo-exp", nome: "Nativo Experiente", cat: "nativos", patente: "normal", desc: "Tão forte quanto um jogador do mesmo level." },
{ id: "nativo", nome: "Nativo", cat: "nativos", patente: "comum", desc: "Gente comum do lugar." }
];

// Para onde vão os pontos da ficha base. pesos: [Físico, Mental, Constituição, Agilidade, Presença, Vontade]
// pericias: [chave, treino desejado 0 Treinado, 1 Especializado, 2 Mestre], em ordem de prioridade
const FOCOS = {
    equilibrado: { nome: "Equilibrado", pesos: [1.6, 1, 1.4, 1.2, 0.9, 1], arma: "luta", pericias: [["luta", 1], ["reflexo", 1], ["resistencia", 0], ["percepcao", 0]] },
    fis: { nome: "Físico", pesos: [2.8, 0.7, 1.5, 1.1, 0.7, 0.7], arma: "luta", pericias: [["luta", 1], ["atletismo", 1], ["reflexo", 0], ["resistencia", 0]] },
    men: { nome: "Mental (luta pouco)", pesos: [1.6, 2.6, 1.2, 1.1, 0.8, 0.8], arma: "pontaria", pericias: [["pontaria", 1], ["inteligencia", 1], ["percepcao", 0], ["reflexo", 0]] },
    con: { nome: "Constituição", pesos: [1.7, 0.7, 2.8, 0.9, 0.7, 0.7], arma: "luta", pericias: [["luta", 1], ["resistencia", 1], ["determinacao", 0], ["reflexo", 0]] },
    agi: { nome: "Agilidade", pesos: [1.8, 0.8, 1.1, 2.6, 0.7, 0.6], arma: "luta", pericias: [["luta", 1], ["reflexo", 1], ["furtividade", 0], ["iniciativa", 0]] },
    pre: { nome: "Presença (luta pouco)", pesos: [1.6, 0.9, 1.2, 1, 2.6, 0.8], arma: "luta", pericias: [["luta", 1], ["persuasao", 1], ["enganacao", 0], ["reflexo", 0]] },
    von: { nome: "Vontade", pesos: [0.6, 1.1, 1.4, 1.1, 0.7, 2.8], arma: "magia", pericias: [["magia", 1], ["controle", 1], ["reflexo", 0], ["resistencia", 0]] }
};

// Cada variação recebe um traço, que muda os números e dá um jeito próprio de jogar com ela
const TRACOS = [
    { nome: "Veterano", m: [1.1, 1.1, 1, 1.2, 1, 1], txt: "Já viu esse truque: tem vantagem contra a primeira condição do combate." },
    { nome: "Novato", m: [1, 1, 1.1, 1, 1, 0.8], txt: "Fica nervoso. O primeiro ataque do combate sai com desvantagem." },
    { nome: "Feroz", m: [1.5, 0.7, 1, 1, 0.8, 1], txt: "Só recua se mandarem." },
    { nome: "Cauteloso", m: [0.9, 1.2, 1, 1.4, 1, 1], txt: "Procura cobertura antes de atacar." },
    { nome: "Parrudo", m: [1, 0.8, 1.6, 0.8, 1, 1], txt: "Aguenta o que derrubaria outros. Passa uma vez em Resistência sem rolar." },
    { nome: "Ligeiro", m: [1, 1, 0.8, 1.6, 1, 0.9], txt: "Pode se mover depois de atacar." },
    { nome: "Esperto", m: [0.9, 1.7, 0.9, 1, 1, 1], txt: "Percebe quem é o mais perigoso do grupo e avisa os outros." },
    { nome: "Carismático", m: [1, 1, 0.9, 1, 1.8, 1], txt: "Fala antes de lutar. Dá para negociar." },
    { nome: "Fanático", m: [1.1, 0.6, 1, 1, 1, 1.6], txt: "Não se rende. Não sente medo." },
    { nome: "Ferido", m: [1, 1, 0.8, 0.9, 1, 1.2], txt: "Tem um machucado antigo. Um acerto crítico deixa ele Lento." },
    { nome: "Ganancioso", m: [1, 1.2, 1, 1.1, 1.1, 0.8], txt: "Muda de lado pelo preço certo." },
    { nome: "Leal", m: [1, 1, 1.2, 1, 1.1, 1.1], txt: "Protege um aliado específico acima de tudo." },
    { nome: "Traiçoeiro", m: [1, 1.1, 0.9, 1.3, 1.1, 0.8], txt: "Finge estar derrotado." },
    { nome: "Tocado pela Fratura", m: [0.9, 1, 1, 1, 0.7, 1.7], txt: "Pisca entre realidades: uma vez por combate, um ataque contra ele passa direto." },
    { nome: "Covarde", m: [0.9, 1, 1, 1.4, 1, 0.7], txt: "Foge com um quarto da vida e conta o que viu." },
    { nome: "Orgulhoso", m: [1.2, 1, 1, 1, 1.3, 0.9], txt: "Aceita qualquer desafio, mesmo os ruins." },
    { nome: "Silencioso", m: [1, 1.1, 1, 1.3, 0.6, 1.1], txt: "Nunca fala. Os aliados entendem por gestos." },
    { nome: "Amaldiçoado", m: [1, 1, 1.1, 0.9, 0.9, 1.4], txt: "Quem derruba ele fica com azar: desvantagem no próximo teste." }
];

const NOMES = ["Kael", "Mira", "Dorian", "Ayla", "Ravi", "Selene", "Tarek", "Nyx", "Bento", "Iara", "Orfeu", "Lúcia", "Hiro", "Zaya", "Caio", "Freya", "Dante", "Moira", "Igor", "Samira", "Téo", "Vesna", "Noa", "Ulisses", "Kira", "Aquiles", "Jade", "Ciro", "Hana", "Lázaro", "Petra", "Quill", "Rhea", "Sorin", "Talia", "Vito", "Wanda", "Yuri", "Zeno", "Aruna", "Breno", "Cora", "Dimitri", "Elisa", "Fausto", "Greta", "Heitor", "Inês", "Joss", "Lena"];
const SOBRENOMES = ["Vane", "Corvo", "Duarte", "Asher", "Kuro", "Ferraz", "Holt", "Sombra", "Reis", "Valen", "Prado", "Okada", "Brandt", "Moura", "Drake", "Lume", "Cinza", "Navarro", "Thorn", "Bastos", "Quebra-Osso", "Meia-Noite", "do Vale", "Sete Dedos", "Ventura", "Rocha"];
const APARENCIA = {
    gente: [["Cicatriz atravessando a sobrancelha", "Cabelo preso às pressas", "Tatuagem de um universo que não existe mais", "Olhos de cores diferentes", "Sorriso que não chega aos olhos", "Um braço enfaixado", "Postura de quem já serviu", "Cabelo raspado de um lado", "Rosto coberto por um pano", "Rugas de quem ri muito"], ["casaco remendado", "armadura leve gasta", "roupa cara, mas suja", "uniforme sem insígnia", "manto escuro", "jaqueta cheia de bolsos", "luvas de couro", "botas de outra pessoa", "um colar com uma foto dentro", "um relógio parado"]],
    estranho: [["Contornos que tremem", "Rosto que muda quando ninguém olha", "Pele com rachaduras de luz", "Sombra que se move sozinha", "Partes que faltam, mas funcionam", "Voz que chega antes da boca abrir"], ["o ar fica gelado em volta", "cheiro de chuva e metal", "o som some por perto", "relógios param", "quem olha muito esquece o próprio nome", "deixa pegadas no teto"]]
};
const OBJETIVOS = ["Pagar uma dívida antiga", "Encontrar alguém que sumiu em uma fratura", "Provar que merece o posto", "Voltar para o próprio universo", "Proteger um segredo do chefe", "Juntar dinheiro e desaparecer", "Vingar a antiga equipe", "Descobrir quem apagou a memória dele", "Manter a família longe disso", "Roubar um artefato específico", "Ser reconhecido no Rank dos Campeões", "Cumprir a última ordem que recebeu", "Achar uma cura", "Impedir que uma fratura se abra", "Ser deixado em paz", "Testar um poder novo"];

/* ---------- geração ---------- */
function escolher(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

function distribuir(nivel, pesos) {
    const teto = FR.tetoAtributo(nivel);
    const v = pesos.map(() => 1);
    for (let p = FR.pontosAtributo(nivel); p > 0; p--) {
        let m = -1;
        for (let i = 0; i < v.length; i++) if (v[i] < teto && (m < 0 || v[i] / pesos[i] < v[m] / pesos[m])) m = i;
        if (m < 0) break;
        v[m]++;
    }
    const out = {};
    FR.ATRIBUTOS.forEach((id, i) => { out[id] = v[i]; });
    return out;
}
function distribuirPericias(prioridades, orcamento) {
    const out = {};
    let resta = orcamento;
    for (const [k, alvo] of prioridades) { if (resta <= 0) break; const t = Math.min(alvo, resta - 1); out[k] = t; resta -= t + 1; }
    for (const [k] of prioridades) while (resta > 0 && out[k] !== undefined && out[k] < 2) { out[k]++; resta--; }
    // sobrou ponto em nível alto: treina as outras perícias na ordem da lista
    for (const p of FR.PERICIAS) while (resta > 0 && (out[p.chave] === undefined || out[p.chave] < 1)) { out[p.chave] = out[p.chave] === undefined ? 0 : out[p.chave] + 1; resta--; }
    return out;
}
function fichaVazia() {
    const campos = { nome: "", apelido: "", nivel: "1", bounty: "", universo: "", vidaAtual: "", energiaAtual: "", impetoGasto: "0", cor: "", patente: "normal",
        "arma-nome": "", "arma-desc": "", "arma-tipo": "", "arma-classe": "media", "arma-dado": "", "arma-bonus": "0", "def-bonus": "0", aparencia: "", historia: "", notas: "" };
    FR.ATRIBUTOS.forEach(a => { campos[a] = "1"; });
    for (let i = 1; i <= 6; i++) { campos[`inv${i}-nome`] = ""; campos[`inv${i}-desc`] = ""; }
    return { versao: FR.VERSAO, campos, pericias: {}, poderes: [], habilidades: [], objetivos: [], foto: "" };
}

function achar(id) { return MODELOS.find(m => m.id === id) || null; }

// opc: { nivel, patente, foco, nome, variar, rng }. foco "sorteado" escolhe um na hora.
// Sem variar e com foco fixo sai sempre a mesma ficha.
function gerar(modelo, opc) {
    const m = typeof modelo === "string" ? achar(modelo) : modelo;
    if (!m) return null;
    opc = opc || {};
    const rng = opc.rng || Math.random, variar = opc.variar && !m.unico;
    const nivel = FR.clamp(FR.num(opc.nivel, CATEGORIAS[m.cat].nivel), 1, 300);
    const est = fichaVazia(), c = est.campos;
    const foco = FOCOS[opc.foco === "sorteado" ? escolher(Object.keys(FOCOS), rng) : opc.foco] || FOCOS.equilibrado;
    const traco = variar ? escolher(TRACOS, rng) : null;
    const pesos = foco.pesos.map((p, i) => Math.max(0.1, p * (traco ? traco.m[i] * (0.9 + rng() * 0.2) : 1)));

    c.nivel = String(nivel);
    c.patente = FR.PATENTES[opc.patente] ? opc.patente : m.patente;
    const at = distribuir(nivel, pesos);
    FR.ATRIBUTOS.forEach(a => { c[a] = String(at[a]); });
    est.pericias = distribuirPericias(foco.pericias, FR.pontosPericia(nivel));
    c["arma-tipo"] = foco.arma;

    c.nome = opc.nome || m.nome;
    if (variar) {
        const estranho = m.cat === "ancestrais" || m.cat === "elementais";
        const fala = escolher(NOMES, rng) + (estranho ? "" : " " + escolher(SOBRENOMES, rng));
        if (!opc.nome) c.nome = `${fala}, ${m.nome}`; else c.apelido = fala;
        const ap = APARENCIA[estranho ? "estranho" : "gente"];
        c.aparencia = `${escolher(ap[0], rng)}; ${escolher(ap[1], rng)}.`;
        est.objetivos = [{ nome: escolher(OBJETIVOS, rng), descricao: "" }];
        c.historia = `Traço: ${traco.nome}. ${traco.txt}`;
    }
    return est;
}

raiz.FRModelos = { CATEGORIAS, MODELOS, FOCOS, TRACOS, achar, gerar, distribuir, distribuirPericias, fichaVazia };
if (typeof module !== "undefined" && module.exports) module.exports = raiz.FRModelos;
})(typeof window !== "undefined" ? window : globalThis);
