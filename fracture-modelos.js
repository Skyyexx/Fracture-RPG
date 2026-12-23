/* FRACTURE — modelos prontos de inimigos e aliados + gerador de variações.
   Para criar um modelo novo, copie uma entrada de MODELOS e troque os valores.
   pesos: divisão dos pontos [Físico, Mental, Constituição, Agilidade, Presença, Vontade]
   pericias: [chave, nível desejado 0 Treinado, 1 Especializado, 2 Mestre], em ordem de prioridade
   hab: [nome, execução, alcance, duração, custo 0 a 3, força do dano 0 a 3, texto]
   No texto, {dt} vira a DT da ficha e {cura} vira a cura em dados. */
(function (raiz) {
"use strict";
const FR = raiz.FR || (typeof require !== "undefined" ? require("./fracture-regras.js") : null);

const CATEGORIAS = {
    combate: { nome: "Combate", cor: "#ff5d5d" },
    precisao: { nome: "Precisão", cor: "#ffb347" },
    arcano: { nome: "Místico", cor: "#b48cff" },
    sombra: { nome: "Sombra", cor: "#7f8cff" },
    suporte: { nome: "Suporte", cor: "#4fe0a0" },
    social: { nome: "Civil e social", cor: "#ffd866" },
    fera: { nome: "Feras", cor: "#c5e063" },
    maquina: { nome: "Máquinas", cor: "#5cc8ff" },
    anomalia: { nome: "Anomalias", cor: "#ff6fcf" },
    chefe: { nome: "Chefes", cor: "#ff3b4e" }
};

const L = "Livre", R = "Reação", M = "Movimento", P = "Padrão", C = "Completa";
const PES = "Pessoal", TOQ = "Toque", DIS = "A Distância";

const MODELOS = [
/* ---------- Combate ---------- */
{ id: "soldado", nome: "Soldado", cat: "combate", lado: "ambos", patente: "comum", desc: "Tropa treinada. Luta em linha e obedece ordens.", tatica: "Anda em dupla e foca o mesmo alvo. Recua se perder o líder.",
  pesos: [2.4, 1, 2, 1.6, 0.6, 0.6], pericias: [["luta", 1], ["reflexo", 0], ["resistencia", 0], ["percepcao", 0]], arma: ["Espada curta", "luta", "media"],
  hab: [["Formação", M, PES, "1 rodada", 1, 0, "Se estiver ao lado de um aliado, os dois ganham Protegido (+2 na defesa)."]] },
{ id: "brutamontes", nome: "Brutamontes", cat: "combate", lado: "ambos", patente: "normal", desc: "Muita vida, golpes pesados e pouca esquiva.", tatica: "Vai reto no alvo mais próximo. É fácil de acertar, então canse ele à distância.",
  pesos: [2.8, 0.4, 3, 0.7, 0.6, 0.6], pericias: [["luta", 1], ["resistencia", 1], ["atletismo", 1], ["determinacao", 0]], arma: ["Marreta", "luta", "pesada"],
  hab: [["Esmagar", P, TOQ, "Instantânea", 2, 2, "Um golpe de cima para baixo. O alvo testa Resistência DT {dt} ou fica No chão."], ["Couro grosso", R, PES, "Instantânea", 1, 0, "Reduz o dano de um golpe pela metade."]] },
{ id: "duelista", nome: "Duelista", cat: "combate", lado: "ambos", patente: "normal", desc: "Um contra um é a especialidade.", tatica: "Escolhe um rival e não larga. Perde a graça se for cercado.",
  pesos: [2.4, 0.8, 1.2, 2.6, 1.2, 0.6], pericias: [["luta", 2], ["reflexo", 1], ["iniciativa", 1], ["enganacao", 0]], arma: ["Florete", "luta", "leve"],
  hab: [["Desafio", L, DIS, "Cena", 1, 0, "Escolha um alvo. O duelista tem +2 de ataque contra ele e −2 contra os outros."], ["Resposta", R, TOQ, "Instantânea", 2, 1, "Quando um ataque corpo a corpo erra, devolve um golpe na hora."]] },
{ id: "berserker", nome: "Berserker", cat: "combate", lado: "inimigo", patente: "normal", desc: "Quanto mais apanha, mais perigoso fica.", tatica: "Abaixo de metade da vida, entra em fúria. Acabe com ele rápido.",
  pesos: [3.2, 0.3, 2.2, 1.4, 0.5, 0.8], pericias: [["luta", 1], ["determinacao", 1], ["atletismo", 0], ["iniciativa", 0]], arma: ["Machado duplo", "luta", "pesada"],
  hab: [["Fúria", L, PES, "Cena", 2, 0, "Só com metade da vida ou menos. Fica Furioso: +1 no ataque, +25% de dano e −2 na defesa."], ["Varrida", C, TOQ, "Instantânea", 2, 1, "Atinge até três alvos ao redor. Reflexo DT {dt} corta o dano pela metade."]] },
{ id: "guardiao", nome: "Guardião", cat: "combate", lado: "ambos", patente: "normal", desc: "Escudo na frente, aliados atrás.", tatica: "Fica colado em quem precisa proteger. Tire ele de posição.",
  pesos: [1.6, 0.8, 3, 1.4, 1, 1], pericias: [["resistencia", 2], ["luta", 0], ["reflexo", 1], ["determinacao", 0]], arma: ["Maça e escudo", "luta", "media"], defesa: 1,
  hab: [["Muralha", R, TOQ, "Instantânea", 1, 0, "Recebe no lugar de um aliado próximo e reduz o dano pela metade."], ["Investida de escudo", P, TOQ, "1 rodada", 2, 1, "O alvo testa Atletismo DT {dt} ou é empurrado e fica Lento."]] },
{ id: "lutador", nome: "Lutador de rua", cat: "combate", lado: "ambos", patente: "comum", desc: "Sem técnica bonita, só resultado.", tatica: "Agarra, derruba e bate em quem está no chão.",
  pesos: [2.4, 0.6, 1.8, 2, 0.8, 0.5], pericias: [["luta", 1], ["atletismo", 1], ["criminalidade", 0], ["reflexo", 0]], arma: ["Punhos", "luta", "leve"],
  hab: [["Rasteira", P, TOQ, "1 rodada", 1, 1, "O alvo testa Atletismo DT {dt} ou fica No chão."]] },
/* ---------- Precisão ---------- */
{ id: "atirador", nome: "Atirador de elite", cat: "precisao", lado: "ambos", patente: "normal", desc: "Um tiro, um problema a menos.", tatica: "Começa longe e escondido. Fica fraco quando alguém chega perto.",
  pesos: [2.8, 1.4, 0.9, 1.9, 0.4, 0.8], pericias: [["pontaria", 2], ["furtividade", 1], ["percepcao", 1], ["reflexo", 0]], arma: ["Rifle de precisão", "pontaria", "pesada"],
  hab: [["Mira", M, PES, "1 rodada", 1, 0, "O próximo tiro sai com vantagem."], ["Tiro perfurante", C, DIS, "Instantânea", 3, 3, "Ignora cobertura. Se acertar, o alvo fica Sangrando por 2 rodadas."]] },
{ id: "pistoleiro", nome: "Pistoleiro", cat: "precisao", lado: "ambos", patente: "normal", desc: "Rápido no gatilho e na conversa.", tatica: "Não para no lugar. Atira, muda de cobertura e provoca.",
  pesos: [2.2, 0.7, 1.1, 2.4, 1.6, 0.6], pericias: [["pontaria", 1], ["iniciativa", 1], ["reflexo", 1], ["enganacao", 0]], arma: ["Par de pistolas", "pontaria", "leve"],
  hab: [["Saque rápido", L, PES, "1 rodada", 1, 0, "No primeiro turno do combate, ataca com vantagem."], ["Rajada dupla", P, DIS, "Instantânea", 2, 2, "Dois disparos no mesmo alvo, resolvidos em um único ataque."]] },
{ id: "arqueiro", nome: "Arqueiro", cat: "precisao", lado: "ambos", patente: "comum", desc: "Chuva de flechas de longe.", tatica: "Mantém distância e atrapalha quem tenta avançar.",
  pesos: [2.3, 1.2, 1.1, 2, 0.6, 0.8], pericias: [["pontaria", 1], ["percepcao", 0], ["sobrevivencia", 0], ["reflexo", 0]], arma: ["Arco longo", "pontaria", "media"],
  hab: [["Flecha de corda", P, DIS, "1 rodada", 1, 1, "O alvo testa Reflexo DT {dt} ou fica Preso."]] },
{ id: "bombardeiro", nome: "Bombardeiro", cat: "precisao", lado: "inimigo", patente: "normal", desc: "Explosivos caseiros e nenhum bom senso.", tatica: "Joga onde tem mais gente. Espalhem-se.",
  pesos: [1.9, 2.2, 1.3, 1.5, 0.6, 0.8], pericias: [["pontaria", 1], ["inteligencia", 1], ["reflexo", 0], ["criminalidade", 0]], arma: ["Granadas", "pontaria", "media"],
  hab: [["Carga explosiva", P, DIS, "Instantânea", 2, 1, "Atinge todos em uma área pequena. Reflexo DT {dt} corta o dano pela metade."], ["Fumaça", M, DIS, "1 rodada", 1, 0, "Quem estiver na nuvem fica Cego até sair dela."]] },
/* ---------- Místico ---------- */
{ id: "conjurador", nome: "Conjurador", cat: "arcano", lado: "ambos", patente: "normal", desc: "Energia pura moldada em ataque.", tatica: "Dano alto e pouca vida. Prioridade máxima.",
  pesos: [0.4, 2, 1.2, 1.2, 0.7, 3], pericias: [["magia", 2], ["controle", 1], ["inteligencia", 0], ["reflexo", 0]], arma: ["Foco arcano", "magia", "media"],
  hab: [["Explosão arcana", P, DIS, "Instantânea", 2, 1, "Atinge uma área média. Reflexo DT {dt} corta o dano pela metade."], ["Lança de energia", P, DIS, "Instantânea", 2, 2, "Um raio concentrado em um único alvo."], ["Barreira", R, PES, "1 rodada", 1, 0, "Fica Protegido (+2 na defesa) contra o golpe que acabou de receber."]] },
{ id: "elementalista", nome: "Elementalista", cat: "arcano", lado: "ambos", patente: "normal", desc: "Escolha o elemento: fogo, gelo, raio ou terra.", tatica: "Muda o terreno. Obriga o grupo a se mexer.",
  pesos: [0.4, 1.5, 1.6, 1.2, 0.8, 2.8], pericias: [["magia", 1], ["controle", 1], ["sobrevivencia", 0], ["reflexo", 0]], arma: ["Rajada elemental", "magia", "media"],
  hab: [["Terreno elemental", P, DIS, "Cena", 2, 0, "Uma área vira perigo: quem começa o turno nela testa Resistência DT {dt} ou fica Lento."], ["Impacto do elemento", P, DIS, "1 rodada", 2, 2, "Fogo: Sangrando (queimadura). Gelo: Lento. Raio: Atordoado. Terra: No chão. Resistência DT {dt} evita a condição."]] },
{ id: "ocultista", nome: "Ocultista", cat: "arcano", lado: "inimigo", patente: "normal", desc: "Fez um pacto e está pagando em parcelas.", tatica: "Enfraquece antes de matar. Interromper o ritual muda a luta.",
  pesos: [0.4, 1.8, 1.4, 0.9, 1.2, 2.8], pericias: [["magia", 1], ["pressentimento", 1], ["enganacao", 0], ["controle", 0]], arma: ["Adaga ritual", "magia", "leve"],
  hab: [["Maldição", P, DIS, "X rodadas", 2, 1, "Controle DT {dt} ou o alvo fica Enfraquecido.", 2], ["Dreno vital", P, TOQ, "Instantânea", 2, 1, "Recupera metade do dano causado."]] },
{ id: "ilusionista", nome: "Ilusionista", cat: "arcano", lado: "ambos", patente: "normal", desc: "Você tem certeza de que acertou mesmo?", tatica: "Cria cópias e foge do corpo a corpo.",
  pesos: [0.3, 1.8, 1, 1.9, 1.8, 2.2], pericias: [["enganacao", 1], ["magia", 1], ["reflexo", 0], ["furtividade", 0]], arma: ["Lâmina espectral", "magia", "leve"],
  hab: [["Cópias", M, PES, "Cena", 2, 0, "Surgem 3 cópias. Cada ataque contra ele tem 50% de chance de só desfazer uma delas."], ["Pesadelo", P, DIS, "1 rodada", 2, 1, "Determinação DT {dt} ou o alvo fica Amedrontado."]] },
{ id: "invocador", nome: "Invocador", cat: "arcano", lado: "ambos", patente: "normal", desc: "Nunca luta sozinho.", tatica: "Chama um lacaio por vez. Derrube o invocador e os lacaios somem.",
  pesos: [0.3, 1.6, 1.5, 1, 1.5, 2.6], pericias: [["magia", 1], ["adestramento", 1], ["controle", 0], ["reflexo", 0]], arma: ["Cajado", "magia", "media"],
  hab: [["Invocar criatura", C, DIS, "Cena", 3, 0, "Coloca em jogo 1 Lacaio do mesmo nível. Máximo de 2 ao mesmo tempo."], ["Ordem", L, DIS, "Instantânea", 1, 0, "Uma criatura invocada ataca na hora."]] },
/* ---------- Sombra ---------- */
{ id: "assassino", nome: "Assassino", cat: "sombra", lado: "ambos", patente: "normal", desc: "O perigo é o primeiro golpe.", tatica: "Ataca escondido o alvo mais frágil, depois some.",
  pesos: [2.3, 1, 0.9, 2.8, 0.5, 0.6], pericias: [["luta", 1], ["furtividade", 2], ["reflexo", 1], ["iniciativa", 0]], arma: ["Adaga envenenada", "luta", "leve"],
  hab: [["Golpe nas costas", P, TOQ, "Instantânea", 2, 3, "Só contra quem não viu ele chegando."], ["Sumir", M, PES, "1 rodada", 1, 0, "Testa Furtividade para se esconder, mesmo sendo observado."]] },
{ id: "espiao", nome: "Espião", cat: "sombra", lado: "ambos", patente: "comum", desc: "Sabe mais sobre você do que devia.", tatica: "Prefere fugir com a informação a lutar.",
  pesos: [1.2, 2, 0.9, 2, 2, 0.7], pericias: [["enganacao", 1], ["furtividade", 1], ["investigacao", 0], ["reflexo", 0]], arma: ["Pistola compacta", "pontaria", "leve"],
  hab: [["Ponto fraco", M, DIS, "1 rodada", 1, 0, "Revela uma falha: o próximo aliado que atacar o alvo tem vantagem."]] },
{ id: "ladrao", nome: "Ladrão", cat: "sombra", lado: "ambos", patente: "comum", desc: "Mãos leves e pernas rápidas.", tatica: "Rouba um item e corre. A luta vira perseguição.",
  pesos: [1.6, 1.3, 1, 2.6, 1.1, 0.5], pericias: [["criminalidade", 1], ["furtividade", 1], ["reflexo", 0], ["luta", 0]], arma: ["Canivete", "luta", "leve"],
  hab: [["Mão leve", P, TOQ, "Instantânea", 1, 0, "Criminalidade contra a defesa do alvo: tira um item pequeno que esteja à vista."]] },
{ id: "cacador", nome: "Caçador de recompensas", cat: "sombra", lado: "ambos", patente: "elite", desc: "Veio pelo bounty. Nada pessoal.", tatica: "Prende o alvo mais procurado e tenta levar vivo.",
  pesos: [2.3, 1.3, 1.7, 1.9, 0.7, 0.7], pericias: [["pontaria", 1], ["investigacao", 1], ["reflexo", 1], ["sobrevivencia", 0]], arma: ["Escopeta curta", "pontaria", "media"],
  hab: [["Rede", P, DIS, "X rodadas", 1, 0, "Reflexo DT {dt} ou o alvo fica Preso.", 2], ["Conta paga", P, DIS, "Instantânea", 2, 2, "Contra alvos com condição negativa, o ataque tem vantagem."]] },
/* ---------- Suporte ---------- */
{ id: "medico", nome: "Médico de campo", cat: "suporte", lado: "ambos", patente: "comum", desc: "Mantém todo mundo respirando.", tatica: "Fica atrás e cura quem está pior. Proteja ele, ou acerte ele primeiro.",
  pesos: [0.9, 2.6, 1.6, 1.4, 1, 1.4], pericias: [["inteligencia", 1], ["percepcao", 0], ["reflexo", 0], ["pontaria", 0]], arma: ["Pistola", "pontaria", "leve"],
  hab: [["Primeiros socorros", P, TOQ, "Instantânea", 2, 0, "Um aliado recupera {cura} de vida."], ["Estimulante", M, TOQ, "1 rodada", 1, 0, "Remove uma condição de um aliado."]] },
{ id: "comandante", nome: "Comandante", cat: "suporte", lado: "ambos", patente: "elite", desc: "Faz qualquer bando virar um exército.", tatica: "Não briga na frente. Sem ele, a tropa perde o rumo.",
  pesos: [1.6, 1.4, 1.6, 1.2, 2.4, 0.9], pericias: [["persuasao", 1], ["luta", 1], ["determinacao", 1], ["percepcao", 0]], arma: ["Sabre", "luta", "media"],
  hab: [["Avancem!", P, DIS, "1 rodada", 2, 0, "Até 3 aliados ficam Inspirados (+2 em ataques e testes)."], ["Foco nele", L, DIS, "1 rodada", 1, 0, "Aliados causam +2 de dano no alvo escolhido."]] },
{ id: "bardo", nome: "Artista", cat: "suporte", lado: "aliado", patente: "normal", desc: "Música, dança ou discurso. O efeito é o mesmo.", tatica: "Levanta o grupo e distrai o inimigo.",
  pesos: [0.7, 1.3, 1.2, 1.7, 2.8, 1.8], pericias: [["persuasao", 1], ["enganacao", 1], ["magia", 0], ["reflexo", 0]], arma: ["Nota cortante", "magia", "leve"],
  hab: [["Ritmo", P, DIS, "1 rodada", 2, 0, "Até 2 aliados ficam Inspirados."], ["Chamar atenção", M, DIS, "1 rodada", 1, 0, "Controle DT {dt} ou o alvo precisa mirar no artista."]] },
{ id: "protetor", nome: "Protetor místico", cat: "suporte", lado: "ambos", patente: "normal", desc: "Escudos de energia e muita paciência.", tatica: "Segura a linha com barreiras. Forçar ele a gastar energia é o caminho.",
  pesos: [0.4, 1.4, 2.2, 1.2, 1, 2.4], pericias: [["controle", 1], ["magia", 1], ["resistencia", 0], ["reflexo", 0]], arma: ["Pulso de luz", "magia", "media"],
  hab: [["Escudo", P, DIS, "X rodadas", 2, 0, "Um aliado fica Protegido (+2 na defesa).", 2], ["Luz que cura", P, DIS, "Instantânea", 2, 0, "Um aliado recupera {cura} de vida."]] },
{ id: "engenheiro", nome: "Engenheiro", cat: "suporte", lado: "ambos", patente: "normal", desc: "Conserta, sabota e monta torretas.", tatica: "Precisa de um turno para se armar. Não deixe.",
  pesos: [1.6, 2.8, 1.4, 1.3, 0.7, 0.9], pericias: [["inteligencia", 2], ["pontaria", 1], ["criminalidade", 0], ["reflexo", 0]], arma: ["Pistola de rebites", "pontaria", "media"],
  hab: [["Torreta", C, DIS, "Cena", 3, 1, "Monta uma torreta que atira uma vez por rodada com o ataque do engenheiro. Ela cai com 1 acerto."], ["Sabotar", P, DIS, "1 rodada", 1, 0, "Desliga um equipamento ou deixa uma máquina Atordoada (Resistência DT {dt})."]] },
/* ---------- Civil e social ---------- */
{ id: "civil", nome: "Civil", cat: "social", lado: "aliado", patente: "lacaio", desc: "Gente comum no lugar errado.", tatica: "Foge, se esconde ou pede ajuda. Bom para criar escolhas.",
  pesos: [1, 1.2, 1.2, 1, 1.2, 1], pericias: [["percepcao", 0], ["persuasao", 0], ["furtividade", 0], ["sobrevivencia", 0]], arma: ["Improvisada", "luta", "leve"],
  hab: [["Eu conheço um caminho", L, PES, "Instantânea", 0, 0, "Uma vez por cena, dá uma informação útil sobre o lugar."]] },
{ id: "mercador", nome: "Mercador", cat: "social", lado: "aliado", patente: "comum", desc: "Tem de tudo, por um preço.", tatica: "Negocia até com o inimigo. Tem um segurança por perto.",
  pesos: [0.7, 2, 1.1, 1, 2.8, 0.8], pericias: [["persuasao", 1], ["enganacao", 1], ["percepcao", 0], ["investigacao", 0]], arma: ["Derringer", "pontaria", "leve"],
  hab: [["Item certo na hora certa", P, TOQ, "Instantânea", 1, 0, "Entrega um item comum que ajude na situação."]] },
{ id: "nobre", nome: "Nobre influente", cat: "social", lado: "ambos", patente: "comum", desc: "O perigo é quem ele conhece.", tatica: "Usa ameaças e contatos. Vencer na briga pode custar caro depois.",
  pesos: [0.8, 1.7, 0.9, 1, 3, 1.1], pericias: [["persuasao", 2], ["enganacao", 0], ["pressentimento", 0], ["luta", 0]], arma: ["Bengala com lâmina", "luta", "leve"],
  hab: [["Você sabe quem eu sou?", P, DIS, "1 rodada", 1, 0, "Determinação DT {dt} ou o alvo não consegue atacar o nobre."], ["Guarda-costas", R, PES, "Instantânea", 1, 0, "Um aliado próximo recebe o golpe no lugar dele."]] },
{ id: "mentor", nome: "Mentor", cat: "social", lado: "aliado", patente: "elite", desc: "Já passou por tudo isso antes.", tatica: "Deixa o grupo resolver e só entra quando a coisa fica feia.",
  pesos: [1.4, 1.8, 1.4, 1.4, 1.6, 1.8], pericias: [["luta", 1], ["controle", 1], ["reflexo", 1], ["persuasao", 0]], arma: ["Bastão", "luta", "media"],
  hab: [["Lição rápida", L, DIS, "Instantânea", 1, 0, "Um aliado rola de novo um teste que falhou."], ["Técnica antiga", P, TOQ, "Instantânea", 2, 2, "Um golpe simples, no lugar exato."]] },
/* ---------- Feras ---------- */
{ id: "lobo", nome: "Fera de matilha", cat: "fera", lado: "ambos", patente: "lacaio", desc: "Uma é fácil. O problema é que nunca vem uma.", tatica: "Cerca e derruba. Sem a matilha, foge.",
  pesos: [2.2, 0.6, 1.6, 2.6, 0.5, 0.7], pericias: [["luta", 0], ["percepcao", 1], ["reflexo", 0], ["sobrevivencia", 0]], arma: ["Mordida", "luta", "leve"],
  hab: [["Tática de matilha", L, PES, "1 rodada", 0, 0, "+2 no ataque se outra fera estiver ao lado do alvo."]] },
{ id: "colosso", nome: "Fera colossal", cat: "fera", lado: "ambos", patente: "chefe", desc: "Do tamanho de uma casa e com fome.", tatica: "Lenta, mas cada golpe dói. Usem o cenário.",
  pesos: [2.6, 0.3, 3, 0.8, 0.5, 0.8], pericias: [["luta", 1], ["resistencia", 1], ["atletismo", 1], ["percepcao", 0]], arma: ["Garras", "luta", "pesada"],
  hab: [["Pisão", P, TOQ, "Instantânea", 2, 1, "Todos por perto testam Reflexo DT {dt} ou ficam No chão."], ["Rugido", M, DIS, "1 rodada", 1, 0, "Determinação DT {dt} ou fica Amedrontado."]] },
{ id: "peconhenta", nome: "Fera peçonhenta", cat: "fera", lado: "inimigo", patente: "comum", desc: "O veneno faz o trabalho sozinho.", tatica: "Pica e espera. Tenham antídoto ou Resistência.",
  pesos: [2, 0.7, 1.3, 2.4, 0.4, 1.2], pericias: [["luta", 1], ["furtividade", 1], ["reflexo", 0], ["percepcao", 0]], arma: ["Ferrão", "luta", "leve"],
  hab: [["Veneno", P, TOQ, "X rodadas", 1, 1, "Resistência DT {dt} ou o alvo fica Envenenado.", 3]] },
{ id: "alada", nome: "Predador alado", cat: "fera", lado: "ambos", patente: "normal", desc: "Ataca de cima e some nas nuvens.", tatica: "Só desce para atacar. Ataques à distância resolvem.",
  pesos: [2.1, 0.7, 1.3, 2.9, 0.4, 0.8], pericias: [["luta", 1], ["reflexo", 1], ["percepcao", 0], ["iniciativa", 0]], arma: ["Bico e garras", "luta", "media"],
  hab: [["Mergulho", C, TOQ, "Instantânea", 2, 2, "Precisa começar o turno no ar."], ["Levantar presa", P, TOQ, "1 rodada", 2, 1, "Atletismo DT {dt} ou o alvo é erguido e fica Preso."]] },
/* ---------- Máquinas ---------- */
{ id: "drone", nome: "Drone de patrulha", cat: "maquina", lado: "ambos", patente: "lacaio", desc: "Pequeno, barulhento e chama reforço.", tatica: "Dispara o alarme. Desliguem antes que isso aconteça.",
  pesos: [2, 1.8, 1, 2.6, 0.2, 0.5], pericias: [["pontaria", 0], ["percepcao", 1], ["reflexo", 0], ["iniciativa", 0]], arma: ["Laser leve", "pontaria", "leve"],
  hab: [["Alarme", M, DIS, "Instantânea", 0, 0, "Se não for destruído até o próximo turno, chegam 2 Lacaios."]] },
{ id: "automato", nome: "Autômato de guerra", cat: "maquina", lado: "ambos", patente: "elite", desc: "Blindagem pesada, sem medo e sem dó.", tatica: "Anda devagar e não para. Tem um núcleo exposto nas costas.",
  pesos: [2.5, 1, 2.8, 0.9, 0.2, 0.6], pericias: [["luta", 1], ["resistencia", 1], ["percepcao", 0], ["reflexo", 0]], arma: ["Punho hidráulico", "luta", "pesada"], defesa: 1,
  hab: [["Sobrecarga", P, TOQ, "1 rodada", 2, 2, "Depois do golpe, o autômato fica Lento por 1 rodada."], ["Autorreparo", C, PES, "Instantânea", 2, 0, "Recupera {cura} de vida. Só uma vez por combate."]] },
{ id: "sentinela", nome: "Sentinela", cat: "maquina", lado: "inimigo", patente: "normal", desc: "Torre viva. Guarda um lugar e só isso.", tatica: "Não sai do posto. Dá para contornar ou desligar.",
  pesos: [2.7, 1.5, 2.2, 0.9, 0.2, 0.9], pericias: [["pontaria", 1], ["percepcao", 2], ["resistencia", 0], ["iniciativa", 0]], arma: ["Canhão fixo", "pontaria", "pesada"],
  hab: [["Fogo de supressão", C, DIS, "1 rodada", 2, 1, "Quem se mover na área testa Reflexo DT {dt} ou leva o dano e fica Lento."]] },
/* ---------- Anomalias ---------- */
{ id: "eco", nome: "Eco de outro universo", cat: "anomalia", lado: "ambos", patente: "normal", desc: "Uma versão que não devia estar aqui.", tatica: "Copia o que vê. Pode virar aliado se alguém conseguir falar com ele.",
  pesos: [1.5, 1.4, 1.5, 1.8, 1, 2], pericias: [["luta", 0], ["magia", 1], ["reflexo", 1], ["pressentimento", 0]], arma: ["Reflexo da sua arma", "magia", "media"],
  hab: [["Copiar", R, DIS, "1 rodada", 2, 0, "Depois de ver uma habilidade, pode usar a mesma no próximo turno com metade do dano."], ["Fora de fase", R, PES, "Instantânea", 2, 0, "Um ataque que acertaria passa direto. Uma vez por combate."]] },
{ id: "devorador", nome: "Devorador da Fratura", cat: "anomalia", lado: "inimigo", patente: "elite", desc: "Saiu de uma rachadura e está com fome.", tatica: "Come energia. Quem depende de habilidades sofre mais.",
  pesos: [2, 0.6, 2.4, 1.5, 0.4, 1.9], pericias: [["luta", 1], ["pressentimento", 1], ["resistencia", 0], ["reflexo", 0]], arma: ["Mandíbula", "luta", "pesada"],
  hab: [["Comer energia", P, TOQ, "Instantânea", 0, 1, "O alvo também perde energia igual a metade do dano."], ["Passo na rachadura", M, PES, "Instantânea", 1, 0, "Some e reaparece em qualquer ponto que consiga ver."]] },
{ id: "enxame", nome: "Enxame", cat: "anomalia", lado: "inimigo", patente: "comum", desc: "Centenas de coisas pequenas agindo como uma.", tatica: "Golpes únicos fazem pouco. Ataques em área causam o dobro.",
  pesos: [1.8, 0.4, 2, 2.6, 0.3, 1], pericias: [["luta", 0], ["reflexo", 1], ["percepcao", 0], ["furtividade", 0]], arma: ["Mil mordidas", "luta", "leve"],
  hab: [["Cobrir", P, TOQ, "1 rodada", 1, 1, "O alvo fica Cego até se afastar do enxame."]] },
{ id: "corrompido", nome: "Corrompido", cat: "anomalia", lado: "inimigo", patente: "lacaio", desc: "Já foi alguém. Talvez ainda dê para salvar.", tatica: "Ataca sem pensar. Conter vale mais do que matar.",
  pesos: [2.2, 0.4, 2, 1.4, 0.4, 1.2], pericias: [["luta", 0], ["resistencia", 0], ["determinacao", 0], ["atletismo", 0]], arma: ["Unhas", "luta", "media"],
  hab: [["Contágio", R, TOQ, "1 rodada", 0, 0, "Quem derruba o corrompido de perto testa Controle DT {dt} ou fica Envenenado."]] },
/* ---------- Chefes ---------- */
{ id: "senhor", nome: "Senhor da guerra", cat: "chefe", lado: "ambos", patente: "chefe", desc: "Força e estratégia no mesmo corpo.", tatica: "Primeira metade: comanda. Segunda metade: larga a tropa e luta sozinho.",
  pesos: [2.4, 1, 2, 1.4, 1.7, 0.8], pericias: [["luta", 2], ["determinacao", 1], ["persuasao", 1], ["reflexo", 1]], arma: ["Espada colossal", "luta", "pesada"],
  hab: [["Execução", C, TOQ, "Instantânea", 3, 3, "Contra alvos com menos de metade da vida, ataca com vantagem."], ["Grito de guerra", M, DIS, "1 rodada", 1, 0, "Todos os aliados ficam Inspirados."], ["Segunda fase", L, PES, "Cena", 0, 0, "Ao chegar em metade da vida, remove as próprias condições e fica Furioso."]] },
{ id: "arquimago", nome: "Arquimago", cat: "chefe", lado: "ambos", patente: "chefe", desc: "Estuda a Fratura há tempo demais.", tatica: "Controla a área e nunca fica parado. Silenciem ou cheguem perto.",
  pesos: [0.4, 1.9, 1.6, 1.4, 0.8, 3], pericias: [["magia", 2], ["controle", 2], ["reflexo", 1], ["inteligencia", 0]], arma: ["Cetro", "magia", "media"],
  hab: [["Tempestade", C, DIS, "Instantânea", 3, 2, "Área grande. Reflexo DT {dt} corta o dano pela metade."], ["Prisão mental", P, DIS, "1 rodada", 2, 0, "Controle DT {dt} ou o alvo fica Atordoado."], ["Passo curto", R, PES, "Instantânea", 1, 0, "Teleporta para longe depois de ser atacado."]] },
{ id: "tirano", nome: "Tirano sombrio", cat: "chefe", lado: "inimigo", patente: "chefe", desc: "Carisma, crueldade e um plano.", tatica: "Usa reféns, mentiras e medo. Foge se estiver perdendo e volta depois.",
  pesos: [1, 1.4, 1.5, 1.6, 2.2, 2.2], pericias: [["magia", 1], ["enganacao", 2], ["reflexo", 1], ["persuasao", 0]], arma: ["Toque sombrio", "magia", "media"],
  hab: [["Ajoelhe", P, DIS, "1 rodada", 2, 0, "Determinação DT {dt} ou o alvo fica No chão e Amedrontado."], ["Corrente de sombras", P, DIS, "1 rodada", 2, 2, "O alvo também fica Preso se falhar em Atletismo DT {dt}."], ["Plano B", R, PES, "Instantânea", 3, 0, "Uma vez por campanha, escapa de um golpe que o derrubaria."]] },
{ id: "ancestral", nome: "Avatar ancestral", cat: "chefe", lado: "ambos", patente: "lendario", desc: "Um pedaço de algo muito maior.", tatica: "Não precisa ser vencido na força. Dê ao grupo um selo, uma fraqueza ou uma saída.",
  pesos: [1.4, 1.5, 2.2, 1.5, 1.4, 2.4], pericias: [["magia", 2], ["resistencia", 1], ["reflexo", 1], ["pressentimento", 1]], arma: ["Vontade manifesta", "magia", "pesada"],
  hab: [["Reescrever", C, DIS, "Instantânea", 3, 2, "Muda uma regra do lugar por 1 rodada (gravidade, som, luz) e causa dano em quem falhar em Controle DT {dt}."], ["Presença absoluta", L, DIS, "Cena", 0, 0, "Quem começa o turno perto testa Determinação DT {dt} ou fica Amedrontado."], ["Fragmentar", R, PES, "Instantânea", 2, 0, "Reduz um golpe pela metade e divide o resto entre quem estiver ao redor."]] },
{ id: "titan", nome: "Titã mecânico", cat: "chefe", lado: "inimigo", patente: "lendario", desc: "Uma fortaleza que anda.", tatica: "Tem partes: pernas, canhão e núcleo. Destruir uma parte tira uma ação dele.",
  pesos: [2.4, 1.2, 2.8, 0.8, 0.3, 0.8], pericias: [["pontaria", 1], ["resistencia", 2], ["percepcao", 1], ["reflexo", 0]], arma: ["Bateria de canhões", "pontaria", "pesada"],
  hab: [["Canhão principal", C, DIS, "Instantânea", 3, 3, "Avisa um turno antes. Quem sair da linha de tiro não é atingido."], ["Vapor", M, TOQ, "1 rodada", 1, 1, "Todos colados nele testam Resistência DT {dt} ou ficam Cegos."]] }
];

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
const APELIDOS_FERA = ["Rasga-Céu", "Dente Torto", "Pelo Cinzento", "Olho Branco", "Trovão", "Casca Velha", "Sussurro", "Presa Longa", "Cicatriz", "Rabo Partido", "Garra Negra", "Fome", "Musgo", "Brasa"];
const CODIGOS = ["KX", "RV", "TR", "ZN", "MK", "AR", "VX", "ON", "HL", "GT"];
const APARENCIA = {
    gente: [["Cicatriz atravessando a sobrancelha", "Cabelo preso às pressas", "Tatuagem de um universo que não existe mais", "Olhos de cores diferentes", "Sorriso que não chega aos olhos", "Um braço enfaixado", "Postura de quem já serviu", "Cabelo raspado de um lado", "Rosto coberto por um pano", "Rugas de quem ri muito"], ["casaco remendado", "armadura leve gasta", "roupa cara, mas suja", "uniforme sem insígnia", "manto escuro", "jaqueta cheia de bolsos", "luvas de couro", "botas de outra pessoa", "um colar com uma foto dentro", "um relógio parado"]],
    fera: [["Pelo falhado", "Escamas opacas", "Olhos que brilham no escuro", "Uma pata mais lenta", "Presas à mostra", "Marcas de coleira", "Rachaduras luminosas na pele", "Costelas aparecendo"], ["cheiro de ferrugem", "respiração pesada", "rosna antes de atacar", "marcas de caçadores antigos", "deixa rastro de cinzas", "nunca pisca"]],
    maquina: [["Pintura descascada", "Uma lente trincada", "Luz vermelha piscando", "Peças de três modelos diferentes", "Número de série riscado", "Vapor saindo das juntas"], ["voz com estática", "um adesivo infantil na lateral", "rangido a cada passo", "marcas de tiro antigas", "fios expostos no pescoço", "símbolo de uma empresa extinta"]],
    estranho: [["Contornos que tremem", "Rosto que muda quando ninguém olha", "Pele com rachaduras de luz", "Sombra que se move sozinha", "Partes que faltam, mas funcionam", "Voz que chega antes da boca abrir"], ["o ar fica gelado em volta", "cheiro de chuva e metal", "o som some por perto", "relógios param", "quem olha muito esquece o próprio nome", "deixa pegadas no teto"]]
};
const OBJETIVOS = ["Pagar uma dívida antiga", "Encontrar alguém que sumiu em uma fratura", "Provar que merece o posto", "Voltar para o próprio universo", "Proteger um segredo do chefe", "Juntar dinheiro e desaparecer", "Vingar a antiga equipe", "Descobrir quem apagou a memória dele", "Manter a família longe disso", "Roubar um artefato específico", "Ser reconhecido no Rank dos Campeões", "Cumprir a última ordem que recebeu", "Achar uma cura", "Impedir que uma fratura se abra", "Ser deixado em paz", "Testar um novo tipo de Influência"];
const OBJETIVOS_FERA = ["Defender o ninho", "Comer", "Fugir de algo maior", "Seguir o cheiro de energia", "Proteger o território", "Encontrar a matilha"];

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
// Expressão de dados com média perto do valor pedido, sem virar um punhado de dados impossível de rolar
function dadosPara(media) {
    const fixo = Math.floor(media * 0.4), resto = Math.max(2.5, media - fixo);
    const lados = [4, 6, 8, 10, 12, 20].find(l => resto / ((l + 1) / 2) <= 6) || 20;
    const qtd = Math.max(1, Math.round(resto / ((lados + 1) / 2)));
    return `${qtd}d${lados}${fixo ? "+" + fixo : ""}`;
}
const FORCA = [0, 1.35, 1.7, 2.3], CUSTO = [0, 0.1, 0.2, 0.35];

function fichaVazia() {
    const campos = { nome: "", apelido: "", nivel: "1", bounty: "", universo: "", vidaAtual: "", energiaAtual: "", impetoGasto: "0", cor: "", patente: "normal",
        "arma-nome": "", "arma-desc": "", "arma-tipo": "", "arma-classe": "media", "arma-dado": "", "arma-bonus": "0", "def-bonus": "0", aparencia: "", historia: "", notas: "" };
    FR.ATRIBUTOS.forEach(a => { campos[a] = "1"; });
    for (let i = 1; i <= 6; i++) { campos[`inv${i}-nome`] = ""; campos[`inv${i}-desc`] = ""; }
    return { versao: FR.VERSAO, campos, pericias: {}, poderes: [], habilidades: [], objetivos: [], foto: "" };
}

function achar(id) { return MODELOS.find(m => m.id === id) || null; }

// opc: { nivel, patente, nome, variar, rng }. Com variar: false sai sempre a mesma ficha base.
function gerar(modelo, opc) {
    const m = typeof modelo === "string" ? achar(modelo) : modelo;
    if (!m) return null;
    opc = opc || {};
    const rng = opc.rng || Math.random;
    const nivel = FR.clamp(FR.num(opc.nivel, 1), 1, 300);
    const est = fichaVazia(), c = est.campos;
    const traco = opc.variar ? escolher(TRACOS, rng) : null;
    const pesos = m.pesos.map((p, i) => Math.max(0.1, p * (traco ? traco.m[i] * (0.9 + rng() * 0.2) : 1)));

    c.nivel = String(nivel);
    c.patente = FR.PATENTES[opc.patente] ? opc.patente : m.patente;
    const at = distribuir(nivel, pesos);
    FR.ATRIBUTOS.forEach(a => { c[a] = String(at[a]); });
    est.pericias = distribuirPericias(m.pericias, FR.pontosPericia(nivel));
    c["arma-nome"] = m.arma[0]; c["arma-tipo"] = m.arma[1]; c["arma-classe"] = m.arma[2];
    c["def-bonus"] = String(m.defesa || 0);

    const cb = FR.combate(est);
    const cura = dadosPara(Math.max(4, cb.danoMedio / cb.danoFator * 1.5));
    est.habilidades = m.hab.map(h => ({
        nome: h[0], execucao: h[1], alcance: h[2], duracao: h[3], duracaoValor: h[7] ? String(h[7]) : "",
        energia: String(Math.round(cb.energiaMax * CUSTO[h[4]])),
        dano: h[5] ? dadosPara(cb.danoMedio * FORCA[h[5]]) : (h[6].indexOf("{cura}") >= 0 ? cura : ""),
        descricao: h[6].replace(/\{dt\}/g, cb.dt).replace(/\{cura\}/g, cura), ngc: null
    }));

    const tipo = m.cat === "fera" || m.id === "enxame" ? "fera" : m.cat === "maquina" || m.id === "titan" ? "maquina" : m.cat === "anomalia" || m.id === "ancestral" ? "estranho" : "gente";
    c.nome = opc.nome || m.nome;
    const linhas = [m.desc, "Como jogar: " + m.tatica];
    if (opc.variar) {
        const fala = tipo === "fera" ? escolher(APELIDOS_FERA, rng) : tipo === "maquina" ? `${escolher(CODIGOS, rng)}-${10 + Math.floor(rng() * 90)}` : `${escolher(NOMES, rng)} ${escolher(SOBRENOMES, rng)}`;
        if (!opc.nome) c.nome = `${fala}, ${m.nome}`; else c.apelido = fala;
        const ap = APARENCIA[tipo];
        c.aparencia = `${escolher(ap[0], rng)}; ${escolher(ap[1], rng)}.`;
        est.objetivos = [{ nome: escolher(tipo === "fera" ? OBJETIVOS_FERA : OBJETIVOS, rng), descricao: "" }];
        linhas.push(`Traço: ${traco.nome}. ${traco.txt}`);
    }
    c.historia = linhas.join("\n");
    return est;
}

raiz.FRModelos = { CATEGORIAS, MODELOS, TRACOS, achar, gerar, distribuir, distribuirPericias, fichaVazia, dadosPara };
if (typeof module !== "undefined" && module.exports) module.exports = raiz.FRModelos;
})(typeof window !== "undefined" ? window : globalThis);
