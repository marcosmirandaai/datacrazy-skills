#!/usr/bin/env node
// Agente de IA do Datacrazy pela API agentic: ler, fazer backup e trocar o prompt com segurança.
//
//   node agente.mjs --env <arquivo .env> listar
//   node agente.mjs --env <arquivo .env> ler <agentId>                  # imprime resumo e salva backup
//   node agente.mjs --env <arquivo .env> modelos
//   node agente.mjs --env <arquivo .env> ferramentas [--grupo flows]     # GET /tools/internal: tipo (Leitura/Ação/Destrutiva), risco, aprovação
//   node agente.mjs --env <arquivo .env> skills                          # skills da empresa
//   node agente.mjs --env <arquivo .env> subagentes <agentId>
//   node agente.mjs --env <arquivo .env> conectores [agentId]            # Google Calendar / Gmail: da empresa ou ligados ao agente
//   node agente.mjs --env <arquivo .env> mcp                             # servidores MCP externos e ferramentas externas (sem URL nem cabeçalhos)
//   node agente.mjs --env <arquivo .env> execucoes <agentId> [--dias 1] [--paginas 4]
//   node agente.mjs --env <arquivo .env> execucao <executionId>
//   node agente.mjs --env <arquivo .env> prompt <agentId> <arquivo.md> [--aplicar]
//
// A chave vem SÓ de DATACRAZY_API_KEY dentro do arquivo --env (nunca do ambiente: evita usar a conta errada).
// Nada é escrito no CRM sem --aplicar: mostre o resumo da diferença à pessoa e peça OK antes.
// Backup: em <pasta do arquivo --env>/backups-agentes/ (a pasta do cliente, fora do git), ou em --backup <pasta>.
// O backup tem o prompt do cliente: nunca grave dentro do repositório.

import fs from "node:fs";
import path from "node:path";

const BASE = "https://agentic.g1.datacrazy.io/api/agentic";
const args = process.argv.slice(2);
const opt = (nome, padrao) => { const i = args.indexOf(nome); if (i < 0) return padrao; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (nome) => { const i = args.indexOf(nome); if (i < 0) return false; args.splice(i, 1); return true; };

const envPath = opt("--env");
const pastaBackup = opt("--backup");
const dias = Number(opt("--dias", "1"));
const paginas = Number(opt("--paginas", "4"));
const grupo = opt("--grupo");
const aplicar = flag("--aplicar");
const [cmd, a1, a2] = args;

if (!envPath || !cmd) { console.error("Uso: node agente.mjs --env <arquivo .env> [--backup <pasta>] <listar|ler|modelos|ferramentas|skills|subagentes|conectores|mcp|execucoes|execucao|prompt> …"); process.exit(1); }

function lerChave(arquivo) {
  const linha = fs.readFileSync(arquivo, "utf8").split(/\r?\n/).find(l => /^\s*DATACRAZY_API_KEY\s*=/.test(l));
  const v = linha?.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  if (!v) { console.error(`DATACRAZY_API_KEY não encontrada em ${arquivo}.`); process.exit(1); }
  return v;
}
const KEY = lerChave(envPath);

async function api(metodo, rota, corpo) {
  const r = await fetch(BASE + rota, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${KEY}`, "Content-Type": "application/json",
      "x-hostname": "https://crm.datacrazy.io", "x-language": "pt", "x-timezone": "America/Sao_Paulo",
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const txt = await r.text();
  let json; try { json = JSON.parse(txt); } catch { json = txt; }
  if (!r.ok) throw new Error(`${metodo} ${rota} → ${r.status}: ${String(txt).slice(0, 300)}`);
  return json;
}
const lista = (x) => Array.isArray(x) ? x : (x?.data ?? x?.items ?? x?.models ?? []);
const data = (d) => d.toISOString().slice(0, 10);

// Resultado de ferramenta pode trazer dados internos da sessão: nunca imprima esses campos.
const SENSIVEL = /additional|secret|secreto|token|senha|password|apikey|api_key|authorization|bearer|credential/i;
function mascarar(x) {
  if (Array.isArray(x)) return x.map(mascarar);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, SENSIVEL.test(k) ? "‹oculto›" : mascarar(v)]));
  if (typeof x === "string" && /^\s*[{[]/.test(x)) { try { return JSON.stringify(mascarar(JSON.parse(x))); } catch { /* texto comum */ } }
  return x;
}

function backup(agente) {
  const dir = path.resolve(pastaBackup ?? path.join(path.dirname(path.resolve(envPath)), "backups-agentes"));
  fs.mkdirSync(dir, { recursive: true });
  const arq = path.join(dir, `${agente.id}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(arq, JSON.stringify(agente, null, 2));
  return arq;
}

// Linhas que saem e que entram (comparação por linha, sem ordem): o bastante para a pessoa aprovar.
function diferenca(antes, depois) {
  const conta = (t) => t.split(/\r?\n/).map(l => l.trim()).filter(Boolean).reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map());
  const a = conta(antes), b = conta(depois), sai = [], entra = [];
  for (const [l, n] of a) for (let i = 0; i < n - (b.get(l) ?? 0); i++) sai.push(l);
  for (const [l, n] of b) for (let i = 0; i < n - (a.get(l) ?? 0); i++) entra.push(l);
  return { sai, entra };
}

function resumo(ag) {
  const p = ag.properties ?? {};
  return {
    id: ag.id, nome: ag.name, status: ag.status, modelo: ag.model, temperatura: ag.temperature,
    promptCaracteres: (ag.systemPrompt ?? "").length,
    bases: (ag.knowledgeBases ?? []).map(b => b.name ?? b.id),
    ferramentasInternas: p.internalTools ?? [],
    ferramentasExternas: (ag.tools ?? []).map(nomeDe),
    skills: (ag.skills ?? []).map(nomeDe),
    agentePai: ag.parentAgentId ?? undefined, quandoChamar: ag.whenToUse ?? undefined,
    entenderAudios: p.modelConfig?.understandAudio,
    somenteOuvir: p.conversation?.listen_only, delayMs: p.conversation?.response_delay_ms,
    historico: p.conversation?.max_history_messages,
    followup: p.behaviors?.followup, transferencia: p.behaviors?.transfer_attendants?.enabled,
  };
}
const nomeDe = (x) => (typeof x === "string" ? x : x?.name ?? x?.title ?? x?.id);
const TIPO = { ReadOnly: "Leitura", Actionable: "Ação", Destructive: "Destrutiva" };
const curto = (s, n) => { const t = String(s ?? "").replace(/\s+/g, " "); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
// Só o host: a URL de um servidor MCP pode trazer credencial no caminho ou na query.
const hostDe = (u) => { try { return new URL(u).host; } catch { return u ? "‹url›" : undefined; } };

async function principal() {
  if (cmd === "listar") {
    const r = lista(await api("GET", "/agents?skip=0&take=100"));
    console.table(r.map(a => ({ id: a.id, nome: a.name, status: a.status, modelo: a.model })));
  } else if (cmd === "ler") {
    const ag = await api("GET", `/agents/${a1}`);
    console.log(JSON.stringify(resumo(ag), null, 2));
    console.log("backup:", backup(ag));
  } else if (cmd === "modelos") {
    const r = lista(await api("GET", "/agents/models"));
    console.table(r.map(m => ({ id: m.value ?? m.id, nome: m.label, provedor: m.provider, custo: m.costTier, parametros: (m.supportedParams ?? []).join(" ") })));
  } else if (cmd === "ferramentas") {
    const todas = lista(await api("GET", "/tools/internal"));
    const r = grupo ? todas.filter(t => t.metadata?.group === grupo) : todas;
    console.table(r.map(t => ({
      nome: t.name, grupo: t.metadata?.group, tipo: TIPO[t.metadata?.category] ?? t.metadata?.category,
      risco: t.metadata?.riskLevel, aprovacao: t.metadata?.require_approval, descricao: curto(t.description, 50),
    })));
    const conta = todas.reduce((m, t) => (m[TIPO[t.metadata?.category] ?? "?"] = (m[TIPO[t.metadata?.category] ?? "?"] ?? 0) + 1, m), {});
    console.log(`total ${todas.length}:`, conta, "· agente de atendimento: só Leitura e a Ação do assunto (F5).");
  } else if (cmd === "skills") {
    const r = lista(await api("GET", "/skills?skip=0&take=100"));
    if (!r.length) console.log("Nenhuma skill na empresa.");
    else console.table(r.map(s => ({ id: s.id, nome: s.name, quandoUsar: curto(s.whenToUse ?? s.description, 70), instrucoes: String(s.instructions ?? "").length || undefined })));
  } else if (cmd === "subagentes") {
    const r = lista(await api("GET", `/agents/${a1}/sub-agents`));
    if (!r.length) console.log("O agente não tem sub-agentes.");
    else console.table(r.map(s => ({ id: s.id, nome: s.name, status: s.status, modelo: s.model, quandoChamar: curto(s.whenToUse, 70) })));
  } else if (cmd === "conectores") {
    const conexoes = lista(await api("GET", a1 ? `/integrations/agents/${a1}/connections` : "/integrations/connections"));
    console.log(a1 ? "Conectores ligados ao agente:" : "Conectores da empresa:");
    if (!conexoes.length) console.log("  nenhum");
    else console.table(conexoes.map(c => ({ conector: c.provider ?? c.connection?.provider, status: c.status ?? c.connection?.status })));
    const tools = lista(await api("GET", "/integrations/tools"));
    console.table(tools.map(t => ({ conector: t.provider, ferramenta: t.name, descricao: curto(t.description, 60) })));
  } else if (cmd === "mcp") {
    const servidores = lista(await api("GET", "/mcp-connections?skip=0&take=50"));
    console.log("Servidores MCP externos:");
    if (!servidores.length) console.log("  nenhum");
    else console.table(servidores.map(s => ({ id: s.id, nome: s.name, host: hostDe(s.url ?? s.serverUrl), status: s.status })));
    const externas = lista(await api("GET", "/tools"));
    if (externas.length) console.table(externas.map(t => ({ id: t.id, nome: t.name, descricao: curto(t.description, 60) })));
    else console.log("Nenhuma ferramenta externa.");
  } else if (cmd === "execucoes") {
    const fim = new Date(Date.now() + 864e5), ini = new Date(Date.now() - dias * 864e5);
    const itens = [];
    for (let p = 0; p < paginas; p++) {
      const r = await api("GET", `/analytics/${a1}/recent?startDate=${data(ini)}&endDate=${data(fim)}&skip=${p * 15}&take=15`);
      itens.push(...lista(r));
      if (!r?.hasMore) break;
    }
    console.table(itens.map(e => ({
      id: e.id, quando: e.createdAt ?? e.startedAt, status: e.status, origem: e.source,
      resolucao: e.resolutionStatus || "", transferiu: e.handoff ? "sim" : "",
      conversa: e.conversationId, crazy: e.crazyTokens, passos: e.stepCount, chamadas: e.toolCount,
      ferramentas: Array.isArray(e.toolsProvided) ? e.toolsProvided.length : e.toolsProvided,
    })));
    const porStatus = itens.reduce((acc, e) => (acc[e.status] = (acc[e.status] ?? 0) + 1, acc), {});
    console.log("por status:", porStatus);
  } else if (cmd === "execucao") {
    const e = await api("GET", `/analytics/executions/${a1}`);
    console.log("entrada:", String(e.inputText ?? "").slice(-1500));
    console.log("\nsaída:", e.outputText);
    console.log("\nferramentas:", JSON.stringify(mascarar(e.toolCalls ?? []), null, 2).slice(0, 4000));
    console.log("\npassos:", (e.steps ?? []).map((s, i) => `${i + 1}: tokensIn=${s.tokensIn} texto=${JSON.stringify(String(s.text ?? "").slice(0, 120))}`).join("\n"));
  } else if (cmd === "prompt") {
    const novo = fs.readFileSync(a2, "utf8");
    const ag = await api("GET", `/agents/${a1}`);
    const atual = ag.systemPrompt ?? "";
    console.log(`agente: ${ag.name} · prompt atual ${atual.length} caracteres → novo ${novo.length}`);
    if (novo.length > 15000) console.log("⚠️ acima de 15 mil caracteres (limite da tela).");
    if (/n[ãa]o (responda|envie (nenhuma )?mensagem)|pare de responder/i.test(novo)) console.log("⚠️ o prompt manda o agente ficar calado: isso vira invalid_output (resposta vazia).");
    if (novo === atual) { console.log("Igual ao atual. Nada a fazer."); return; }
    const { sai, entra } = diferenca(atual, novo);
    const mostra = (l) => l.length > 140 ? l.slice(0, 137) + "…" : l;
    console.log(`\nlinhas que saem (${sai.length}):`); sai.slice(0, 20).forEach(l => console.log("  - " + mostra(l)));
    console.log(`linhas que entram (${entra.length}):`); entra.slice(0, 20).forEach(l => console.log("  + " + mostra(l)));
    if (sai.length > 20 || entra.length > 20) console.log("  (mostrando até 20 de cada)");
    if (!aplicar) { console.log("\nSimulação. Mostre esta diferença à pessoa e, com o OK dela, rode de novo com --aplicar."); return; }
    console.log("backup:", backup(ag));
    await api("PUT", `/agents/${a1}`, { systemPrompt: novo });
    const depois = await api("GET", `/agents/${a1}`);
    const ok = depois.systemPrompt === novo && depois.model === ag.model
      && JSON.stringify(depois.properties?.internalTools ?? []) === JSON.stringify(ag.properties?.internalTools ?? []);
    console.log(ok ? "✔ prompt gravado; modelo e ferramentas iguais ao backup." : "✖ conferência falhou: compare com o backup.");
    if (!ok) process.exitCode = 2;
  } else {
    console.error(`Comando desconhecido: ${cmd}`); process.exitCode = 1;
  }
}

await principal().catch(e => { console.error(e.message); process.exitCode = 1; });
