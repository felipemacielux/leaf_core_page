const SEGMENTOS = ["Comércio", "Restaurante", "Mini mercado", "Outro"];
const LIMITE_BYTES = 20_000;

// Bindings do wrangler.jsonc (Env, gerado por `wrangler types`) mais os segredos do Resend
export type Ambiente = Env & {
  RESEND_API_KEY?: string;
  CONTACT_TO?: string;
  MAIL_FROM?: string;
};

type Dados = Record<string, unknown>;

export interface Pedido {
  nome: string;
  email: string;
  empresa: string;
  segmento: string;
  mensagem: string;
}

export default {
  async fetch(request: Request, env: Ambiente): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== "/api/orcamento") return env.ASSETS.fetch(request);
    if (request.method !== "POST") {
      return new Response("Método não permitido", { status: 405, headers: { Allow: "POST" } });
    }

    const querJson = (request.headers.get("Accept") || "").includes("application/json");
    const responder = (status: number, erro?: string): Response => {
      if (querJson) return Response.json(erro ? { erro } : { ok: true }, { status });
      // Envio sem JavaScript: redireciona para uma página de resultado
      return Response.redirect(new URL(erro ? "/erro" : "/obrigado", url).href, 303);
    };

    // Bloqueia envios feitos a partir de outros sites
    const origem = request.headers.get("Origin");
    if (origem && origem !== url.origin) return responder(403, "Envio não permitido a partir deste endereço.");

    if (env.LIMITE_ENVIO) {
      const chave = request.headers.get("CF-Connecting-IP") || "local";
      const { success } = await env.LIMITE_ENVIO.limit({ key: chave });
      if (!success) return responder(429, "Muitos envios seguidos. Aguarde um minuto e tente de novo.");
    }

    const dados = await lerCorpo(request);
    if (!dados) return responder(400, "Não foi possível ler o formulário. Recarregue a página e tente de novo.");

    // Campo isca: pessoas não o veem; robôs costumam preencher
    if (dados.site) return responder(200);

    const resultado = validar(dados);
    if ("erro" in resultado) return responder(400, resultado.erro);
    const { pedido } = resultado;

    if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.MAIL_FROM) {
      console.error("Configure RESEND_API_KEY, CONTACT_TO e MAIL_FROM");
      return responder(503, "O formulário está indisponível no momento. Tente de novo mais tarde.");
    }

    try {
      const envio = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.MAIL_FROM,
          to: [env.CONTACT_TO],
          reply_to: pedido.email,
          subject: `Orçamento: ${pedido.nome} (${pedido.segmento})`,
          text: [
            `Nome: ${pedido.nome}`,
            `E-mail: ${pedido.email}`,
            `Negócio: ${pedido.empresa || "não informado"}`,
            `Tipo: ${pedido.segmento}`,
            "",
            pedido.mensagem,
          ].join("\n"),
        }),
      });
      if (!envio.ok) {
        console.error("Resend respondeu", envio.status, await envio.text());
        return responder(502, "O pedido não foi enviado. Tente de novo em alguns minutos.");
      }
    } catch (e) {
      console.error("Falha ao chamar o Resend", e);
      return responder(502, "O pedido não foi enviado. Tente de novo em alguns minutos.");
    }
    return responder(200);
  },
} satisfies ExportedHandler<Ambiente>;

async function lerCorpo(request: Request): Promise<Dados | null> {
  try {
    const texto = await request.text();
    if (texto.length > LIMITE_BYTES) return null;
    const tipo = request.headers.get("Content-Type") || "";
    if (tipo.includes("application/json")) {
      const json = JSON.parse(texto);
      return json && typeof json === "object" ? json : null;
    }
    if (tipo.includes("application/x-www-form-urlencoded")) {
      return Object.fromEntries(new URLSearchParams(texto));
    }
    return null;
  } catch {
    return null;
  }
}

export function validar(dados: Dados): { erro: string } | { pedido: Pedido } {
  const linha = (v: unknown): string => (typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim() : "");
  const pedido = {
    nome: linha(dados.nome),
    email: linha(dados.email),
    empresa: linha(dados.empresa),
    segmento: linha(dados.segmento),
    mensagem: typeof dados.mensagem === "string" ? dados.mensagem.trim() : "",
  };
  if (pedido.nome.length < 2 || pedido.nome.length > 80) return { erro: "Informe seu nome (de 2 a 80 caracteres)." };
  if (pedido.email.length > 160 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(pedido.email)) return { erro: "Informe um e-mail válido." };
  if (pedido.empresa.length > 120) return { erro: "O nome do negócio deve ter até 120 caracteres." };
  if (!SEGMENTOS.includes(pedido.segmento)) return { erro: "Escolha o tipo de negócio." };
  if (pedido.mensagem.length < 10 || pedido.mensagem.length > 3000) return { erro: "Descreva o que precisa (de 10 a 3000 caracteres)." };
  if (dados.consentimento !== "sim") return { erro: "Marque a autorização de uso dos dados." };
  return { pedido };
}
