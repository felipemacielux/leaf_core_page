// @ts-check
/** @typedef {[qtd: number, nome: string, preco: number]} Item */
/** @typedef {{ titulo: string, variavel: string, local: string, status: string, itens: Item[] }} Tela */
/** @typedef {[classe: string, texto: string]} Token */

// Exemplos da tela ilustrativa. Valores em centavos.
/** @type {Record<string, Tela>} */
const telas = {
  comercio: { titulo: "Venda no balcão", variavel: "venda", local: "Balcão", status: "Estoque atualizado ao finalizar a venda",
    itens: [[2, "Camiseta básica", 3990], [1, "Boné", 2990]] },
  restaurante: { titulo: "Mesa 7", variavel: "pedido", local: "Mesa 7", status: "Pedido enviado para a cozinha",
    itens: [[2, "Prato do dia", 2800], [2, "Suco natural", 900]] },
  mercado: { titulo: "Caixa 1", variavel: "venda", local: "Caixa 1", status: "Produtos lidos pelo código de barras",
    itens: [[1, "Arroz 5 kg", 2790], [2, "Feijão 1 kg", 850], [6, "Leite 1 L", 499]] },
};

/** @param {number} c centavos */
const real = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** @param {string} id */
const el = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const abas = [...document.querySelectorAll('[role="tab"]')].map((a) => /** @type {HTMLButtonElement} */ (a));

/** @param {string} t @returns {Token} */
const pont = (t) => ["tok-pont", t];
/** @param {string} t @returns {Token} */
const chave = (t) => ["tok-chave", t];
/** @param {string} t @returns {Token} */
const texto = (t) => ["tok-texto", `"${t}"`];

// Linhas de código da tela, já separadas em trechos coloridos
/** @param {Tela} tela @returns {Token[][]} */
const linhasCodigo = (tela) => [
  [["tok-palavra", "const"], ["", ` ${tela.variavel} `], pont("= {")],
  [["", "  "], chave("local"), pont(": "), texto(tela.local), pont(",")],
  [["", "  "], chave("itens"), pont(": [")],
  ...tela.itens.map(([qtd, nome]) => /** @type {Token[]} */ ([
    ["", "    "], pont("{ "), chave("qtd"), pont(": "), ["tok-num", String(qtd)], pont(", "),
    chave("nome"), pont(": "), texto(nome), pont(" },"),
  ])),
  [["", "  "], pont("],")],
  [pont("};")],
  [["tok-coment", `// ✓ ${tela.status}`]],
];

/** @param {HTMLButtonElement} aba */
function mostrar(aba) {
  const tela = telas[aba.dataset.seg ?? ""];
  abas.forEach((a) => { a.setAttribute("aria-selected", String(a === aba)); a.tabIndex = a === aba ? 0 : -1; });
  el("tela").setAttribute("aria-labelledby", aba.id);
  el("tela-codigo").replaceChildren(...linhasCodigo(tela).map((linha) => {
    const span = document.createElement("span");
    span.append(...linha.map(([classe, t]) => {
      if (!classe) return t;
      const token = document.createElement("span");
      token.className = classe;
      token.textContent = t;
      return token;
    }));
    return span;
  }));
  const itens = tela.itens.map(([qtd, nome]) => `${qtd} × ${nome}`).join(", ");
  el("tela-resumo").textContent = `${tela.titulo}: ${itens}. ${tela.status}.`;
  el("tela-total").textContent = real(tela.itens.reduce((s, [q, , p]) => s + q * p, 0));
}

abas.forEach((aba, i) => {
  aba.addEventListener("click", () => mostrar(aba));
  aba.addEventListener("keydown", (e) => {
    const passo = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const proxima = abas[(i + passo + abas.length) % abas.length];
    proxima.focus();
    mostrar(proxima);
  });
});

// Blocos marcados com data-revelar aparecem ao entrar na tela (uma vez só).
// data-revelar="grupo" revela os filhos em sequência.
if ("IntersectionObserver" in window) {
  const blocos = /** @type {HTMLElement[]} */ ([...document.querySelectorAll("[data-revelar]")]);
  const alvos = blocos.flatMap((bloco) => {
    if (bloco.dataset.revelar !== "grupo") return [bloco];
    const filhos = /** @type {HTMLElement[]} */ ([...bloco.children]);
    filhos.forEach((filho, i) => filho.style.setProperty("--atraso", `${Math.min(i, 4) * 100}ms`));
    return filhos;
  });
  const observador = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      entrada.target.classList.add("visivel");
      observador.unobserve(entrada.target);
    }
  }, { rootMargin: "0px 0px -10% 0px" });
  for (const alvo of alvos) {
    alvo.classList.add("revelar");
    observador.observe(alvo);
  }
}

// Rolagem suave própria para links internos (#secao). Feita em JS para funcionar mesmo
// quando o sistema ou o navegador desligam a rolagem suave.
const DURACAO_ROLAGEM = 800;
/** @param {number} t de 0 a 1 */
const suavizar = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
let rolagemAtual = 0;

/** @param {HTMLElement} destino */
function rolarAte(destino) {
  const folga = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const inicio = window.scrollY;
  const fim = Math.max(0, inicio + destino.getBoundingClientRect().top - folga);
  const id = ++rolagemAtual;
  const comeco = performance.now();
  /** @param {number} agora */
  const passo = (agora) => {
    if (id !== rolagemAtual) return; // outra rolagem começou ou o usuário interrompeu
    const t = Math.min(1, (agora - comeco) / DURACAO_ROLAGEM);
    window.scrollTo({ top: inicio + (fim - inicio) * suavizar(t), behavior: "instant" });
    if (t < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// Se a pessoa rolar por conta própria, a animação para
for (const evento of ["wheel", "touchstart", "keydown"]) {
  window.addEventListener(evento, () => { rolagemAtual++; }, { passive: true });
}

document.addEventListener("click", (e) => {
  const link = /** @type {HTMLElement} */ (e.target).closest?.('a[href^="#"]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const hash = link.getAttribute("href") ?? "";
  const destino = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  if (!destino) return;
  e.preventDefault();
  history.pushState(null, "", hash);
  rolarAte(destino);
  // Leva o foco do teclado junto, sem pular a tela
  if (!destino.hasAttribute("tabindex")) destino.setAttribute("tabindex", "-1");
  destino.focus({ preventScroll: true });
});

const form = /** @type {HTMLFormElement} */ (el("form-orcamento"));
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const botao = /** @type {HTMLButtonElement} */ (form.querySelector('button[type="submit"]'));
  const aviso = el("form-aviso");
  /** @param {string} texto @param {boolean} ok */
  const avisar = (texto, ok) => {
    aviso.textContent = texto;
    aviso.dataset.estado = ok ? "ok" : "erro";
  };
  botao.disabled = true;
  botao.textContent = "Enviando…";
  aviso.textContent = "";
  delete aviso.dataset.estado;
  try {
    const resposta = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    // Uma página de erro da Cloudflare não vem em JSON; nesse caso usa a mensagem genérica
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) return avisar(dados.erro ?? "O pedido não foi enviado. Tente de novo em alguns minutos.", false);
    form.reset();
    avisar("Pedido enviado. A resposta chega no e-mail que você informou.", true);
  } catch {
    avisar("O pedido não foi enviado. Confira sua conexão e tente de novo.", false);
  } finally {
    botao.disabled = false;
    botao.textContent = "Pedir orçamento";
  }
});
