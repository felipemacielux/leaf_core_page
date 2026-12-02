import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import worker, { SEGMENTOS, type Ambiente } from "../src/worker.ts";

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });

// Nos testes o ambiente é parcial: sem ASSETS e, quase sempre, sem limite de envio
const enviar = (req: Request, ambiente: object = env) => worker.fetch(req, ambiente as Ambiente);
const env = { RESEND_API_KEY: "chave-de-teste", CONTACT_TO: "destino@example.com", MAIL_FROM: "LeafCore <site@example.com>" };
const valido = { nome: "Maria", email: "maria@example.com", segmento: "Restaurante", mensagem: "Preciso controlar as mesas.", consentimento: "sim" };
const URL_API = "https://site.example/api/orcamento";
const post = (corpo: object | string, headers: Record<string, string> = {}) => new Request(URL_API, {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
  body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
});
type Chamada = { url: string; init: RequestInit & { body: string } };
function simular(status = 200): Chamada[] {
  const chamadas: Chamada[] = [];
  globalThis.fetch = (async (url: string, init: Chamada["init"]) => { chamadas.push({ url, init }); return new Response("{}", { status }); }) as typeof fetch;
  return chamadas;
}

test("envia o pedido ao Resend com resposta para o cliente", async () => {
  const c = simular();
  const r = await enviar(post(valido));
  assert.equal(r.status, 200);
  assert.equal(c[0].url, "https://api.resend.com/emails");
  const corpo = JSON.parse(c[0].init.body);
  assert.equal(corpo.reply_to, "maria@example.com");
  assert.deepEqual(corpo.to, ["destino@example.com"]);
});
test("remove quebras de linha do assunto", async () => {
  const c = simular();
  await enviar(post({ ...valido, nome: "Maria\r\nBcc: x@example.com" }));
  assert.doesNotMatch(JSON.parse(c[0].init.body).subject, /[\r\n]/);
});
const invalidos: [string, object][] = [["e-mail inválido", { email: "x" }], ["segmento desconhecido", { segmento: "?" }], ["sem consentimento", { consentimento: "" }], ["mensagem curta", { mensagem: "oi" }], ["tipo errado", { nome: 5 }]];
for (const [nome, mudanca] of invalidos) {
  test(`recusa ${nome}`, async () => {
    const c = simular();
    assert.equal((await enviar(post({ ...valido, ...mudanca }))).status, 400);
    assert.equal(c.length, 0);
  });
}
test("campo isca não envia e-mail", async () => {
  const c = simular();
  assert.equal((await enviar(post({ ...valido, site: "spam" }))).status, 200);
  assert.equal(c.length, 0);
});
test("recusa JSON inválido e corpo grande", async () => {
  assert.equal((await enviar(post("{"))).status, 400);
  assert.equal((await enviar(post("x".repeat(30000)))).status, 400);
});
test("recusa outra origem e outros métodos", async () => {
  assert.equal((await enviar(post(valido, { Origin: "https://outro.example" }))).status, 403);
  assert.equal((await enviar(new Request(URL_API))).status, 405);
});
test("respeita o limite de envios", async () => {
  const r = await enviar(post(valido), { ...env, LIMITE_ENVIO: { limit: async () => ({ success: false }) } });
  assert.equal(r.status, 429);
});
test("avisa quando falta configuração ou o Resend falha", async () => {
  assert.equal((await enviar(post(valido), {})).status, 503);
  simular(500);
  assert.equal((await enviar(post(valido))).status, 502);
});
test("sem JavaScript redireciona para a confirmação", async () => {
  simular();
  const r = await enviar(post(new URLSearchParams(valido).toString(), { "Content-Type": "application/x-www-form-urlencoded", Accept: "*/*" }));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("Location"), "https://site.example/obrigado");
});

// O formulário (HTML) e o Worker validam as mesmas regras. Este teste avisa se um lado mudar sem o outro.
const html = readFileSync(join(import.meta.dirname, "../public/index.html"), "utf8");
test("as opções do formulário são as aceitas pelo Worker", () => {
  const select = html.match(/name="segmento"[\s\S]*?<\/select>/)![0];
  const opcoes = [...select.matchAll(/<option>([^<]+)<\/option>/g)].map((m) => m[1]);
  assert.deepEqual(opcoes, SEGMENTOS);
});
const limite = (campo: string) => Number(html.match(new RegExp(`name="${campo}"[^>]*maxlength="(\\d+)"`))![1]);
const comTamanho: [string, (n: number) => string][] = [
  ["nome", (n) => "a".repeat(n)],
  ["email", (n) => "a".repeat(n - 12) + "@example.com"],
  ["empresa", (n) => "a".repeat(n)],
  ["mensagem", (n) => "a".repeat(n)],
];
for (const [campo, gerar] of comTamanho) {
  test(`o limite de ${campo} do formulário é o do Worker`, async () => {
    const n = limite(campo);
    simular();
    assert.equal((await enviar(post({ ...valido, [campo]: gerar(n) }))).status, 200);
    assert.equal((await enviar(post({ ...valido, [campo]: gerar(n + 1) }))).status, 400);
  });
}
