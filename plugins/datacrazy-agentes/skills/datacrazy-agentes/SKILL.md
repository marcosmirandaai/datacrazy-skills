---
name: datacrazy-agentes
description: Montar, configurar, ligar, testar e depurar o Agente de IA do CRM Datacrazy (Agentes de IA) — a parte técnica, não o texto da KB. Use sempre que a conversa envolver criar ou alterar um agente pela tela ou pela API agentic (agentic.g1.datacrazy.io), trocar modelo, prompt ou base de conhecimento, ferramentas do agente (automação com gatilho MCP Server Tool, internalTools, ferramentas internas do CRM, ferramenta sumiu do agente), skills e sub-agentes do agente, conectores Google Calendar e Gmail, servidor MCP externo, colocar o agente na conversa (atendente × Invocar Agente), transferência entre agentes ou para humano, "Somente ouvir", follow-up do agente, "pode reformular?", invalid_output, aviso que não chegou, agente em loop, agente que não lê PDF ou imagem, "Tool not found", console/completions, Teste ao Vivo, custo em crazy tokens, execuções ou qual modelo usar — mesmo que a pessoa diga só "a IA" ou o nome do agente.
---

# Agente de IA do CRM Datacrazy

O que foi **medido** em contas reais (out–dez/2026) sobre o agente de IA do Datacrazy. Quando algo aqui divergir do que o CRM faz hoje, **vale o CRM**: meça, ajuste e atualize a skill.

| Assunto | Skill |
|---|---|
| **O que o agente sabe e como fala**: KB, prompt, persona, bateria de testes | `agente-de-atendimento` |
| **O agente como peça técnica**: configuração, API, ferramentas, entrada na conversa, custo, depuração | **esta** |
| Blocos do fluxo em volta do agente (Invocar Agente, Ações, gatilho MCP), com JSON | `datacrazy-automacoes` (KB-18, KB-10) |
| Cliente HTTP, limites e paginação da API REST | `datacrazy-api` |

## As três formas de o agente trabalhar

Quase todo problema começa por confundir estas formas. Descubra primeiro qual está em uso.

| | **Agente atendente** | **Agente invocado** (bloco Invocar Agente) | **Sub-agente nativo** (dez/2026) |
|---|---|---|---|
| Como entra | Ações → "Iniciar o atendimento" + "Transferir atendente da conversa" | Bloco IA → **Invocar Agente** (`agent-completion-ai`) | Agente › Sub-agentes; o agente principal o chama quando o "quando chamar" bate |
| Quem envia ao contato | O próprio agente | **Ninguém**: a resposta vai para `[Agent-1]text`; precisa de um bloco Mensagem depois | **Nunca ele**: devolve o resultado ao agente principal, que responde |
| Roda quando | **Toda** mensagem recebida, sozinho, até sair da conversa | Só quando o fluxo passa pelo bloco | Só quando o principal o chama |
| `source` nas execuções | `conversation` | `sub-agent` | não medido |
| Ferramenta com sessão Conversa e transferência nativa | Funcionam | Não chegam ao modelo ([C8](references/armadilhas.md)) | não medido ([S1](references/armadilhas.md)) |
| Imagem ou PDF da conversa | Imagem recebida do cliente é lida | Chega só `[attachment]` ([A1](references/armadilhas.md)) | não medido |

O agente deve **assumir** a conversa → atendente. O fluxo precisa de **uma** resposta e segue sozinho → Invocar Agente. Responder agora e assumir o resto: Ações (iniciar + transferir) → Invocar Agente → Mensagem `[<fonte>]text`. Uma tarefa do atendimento precisa de modelo mais forte (cálculo, análise, decisão de etapa) → sub-agente nativo com esse modelo, principal barato (S1).

## As armadilhas que mais acontecem

As 27 regras, com data da medição e marca ✅ confirmado / 🟡 medido uma vez, estão em **[references/armadilhas.md](references/armadilhas.md)**. Os recursos de dez/2026 (skills, sub-agentes, conectores, MCP externo, rótulo de risco, KB editável) estão em **S1, S2, F5, F6 e K1**. As oito que mais aparecem:

1. **P1** — "não responda" no prompt vira `invalid_output` e o contato recebe "Pode reformular…?". Use uma frase fixa e "Nunca deixe a resposta vazia".
2. **P2** — só o texto do **último passo** vai ao contato: "primeiro chame a ferramenta, sem escrever nada; depois envie o aviso".
3. **C5** — nunca invoque de novo um agente que já é o atendente; a entrada encerra se a conversa já tem atendente.
4. **C4** — o agente atendente responde a **tudo**; todo fluxo que o coloca precisa de um caminho que o tire.
5. **A1** — Invocar Agente não entrega PDF nem imagem, e há modelo que **inventa** o documento. Extraia o texto antes.
6. **F1** — republicar a ferramenta com IDs de bloco novos a tira de **todos** os agentes; religue e confira.
7. **F3/F4** — toda saída da ferramenta termina em "Retornar resultado" com texto fixo, e a IA nunca recebe nem repete segredo.
8. **O1** — trocar o agente numa automação ativa vale na hora para clientes reais: trava por tag de teste **antes**.

## API do agente

Base `https://agentic.g1.datacrazy.io/api/agentic`, com a **chave de API da conta** e os cabeçalhos `x-hostname: https://crm.datacrazy.io`, `x-language: pt`, `x-timezone: America/Sao_Paulo`.

| Para | Rota |
|---|---|
| Listar / ler | `GET /agents?skip=0&take=100` · `GET /agents/{id}` |
| Criar (já cria o atendente) | `POST /agents` |
| Alterar | `PUT /agents/{id}` **parcial** (`PATCH` dá 404) |
| Modelos (o ID é o `value`) | `GET /agents/models` |
| Ferramentas do CRM (com rótulo de risco) e automações MCP ativas | `GET /tools/internal`; o que cada uma faz: [catálogo](references/catalogo-de-ferramentas.md) |
| Skills da empresa · sub-agentes do agente | `GET /skills` · `GET /agents/{id}/sub-agents` |
| Servidores MCP externos · conectores | `GET /mcp-connections` · `GET /integrations/connections` |
| Bases de conhecimento | `GET/POST /knowledge-bases` · `POST /knowledge-bases/{id}/documents/upload` · `GET …/documents/{docId}/content` |
| Testar sem conversa | `POST /completions {agentId, messages}` |
| Execuções e custo | `GET /analytics/{agentId}/recent` (15 por página) · `GET /analytics/executions/{id}` |

Corpos, propriedades e o que dá erro: [references/api-agentic.md](references/api-agentic.md). Ferramentas MCP: [references/ferramentas-mcp.md](references/ferramentas-mcp.md). **Qual ferramenta usar e quando** (nativas, 121 internas, conectores, kit por papel de agente): [references/catalogo-de-ferramentas.md](references/catalogo-de-ferramentas.md). Menu da tela, skills, sub-agentes, conectores, modelos e custo: [references/configuracao-e-custo.md](references/configuracao-e-custo.md).

**Script:** `node scripts/agente.mjs --env <arquivo .env> <listar|ler|modelos|ferramentas|skills|subagentes|conectores|mcp|execucoes|execucao|prompt>`. Lê a chave só do arquivo indicado, grava o backup ao lado dele (na pasta do cliente, fora do git), esconde campos sensíveis e só grava com `--aplicar`.

**IDs de atendente não são o ID do agente.** Nas automações (`attendantId`), use o `id` de `GET /api/v1/crm/attendants`; no `change-attendant` da conversa, o de `GET /api/v1/messaging/attendants` (24 caracteres).

## Roteiros

### Alterar um agente
1. Confirme a conta: chave do `.env` **do cliente**, nunca a do ambiente; no navegador, o nome da empresa no topo do CRM.
2. `agente.mjs ler <id>` → resumo e backup.
3. Prompt e KB: escreva com a skill `agente-de-atendimento`. Antes de anexar, cheque P1 a P4.
4. Agente numa automação ativa? Trava por tag de teste **antes** (O1).
5. `agente.mjs prompt <id> <arquivo>` **sem** `--aplicar`: mostre à pessoa as linhas que saem e entram e **peça o OK**. Só então rode com `--aplicar`; o script confere modelo e ferramentas depois.
6. Bases: `PUT {knowledgeBaseIds:[todas, inclusive as que já estavam]}`. Modelo: o `value` de `/agents/models`, com só os `supportedParams` no `modelConfig`. Ferramentas: só Leitura e a Ação do assunto (o kit do papel em [catalogo-de-ferramentas.md](references/catalogo-de-ferramentas.md)), nada Destrutivo nem que altere agentes, skills, bases, automações ou o cadastro do CRM, e leitura de outros clientes só com motivo (F5); as de um assunto só vão no "O que carrega" de uma skill (S2).
7. Teste e só então tire a trava.

### Testar
- **Console** (`/completions`): rápido para modelo e prompt, mas sem conversa (C8). `consumedTokens` vem em tokens reais; o cobrado aparece nas execuções, e o console conta como produção.
- **Teste ao Vivo** (tela): aceita anexo, mostra **Parâmetros e Resultado** de cada chamada de ferramenta e, desde dez/2026, o **Raciocínio** do modelo (por que chamou ou não uma ferramenta, skill ou sub-agente). Pela API exige usuário logado.
- **Conversa real com lead de teste** (WhatsApp de teste + tag de teste): o único que prova atendente, transferência, "Somente ouvir" e anexo.
- Depois: `agente.mjs execucoes <id>` → `status`, `origem`, `resolucao`, `transferiu`, `ferramentas` oferecidas e `crazy` tokens. `invalid_output` → `agente.mjs execucao <execId>` e veja o texto do último passo. O script já filtra os campos: não imprima a execução inteira (F4).

### "O agente fez X"
| Sintoma | Veja |
|---|---|
| "Pode reformular / compartilhar mais detalhes?" sem motivo | P1 |
| Aviso de transferência não chegou | P2, P3 |
| Resposta duplicada ou agentes se passando a conversa | C5, C6 |
| Lead sem resposta depois do Invocar Agente | Falta o bloco Mensagem `[<fonte>]text` |
| `Tool '<nome>' not found` | C8 |
| Ferramenta sumiu do agente | F1, F2 |
| Agente "leu" um documento que não existe | A1 |
| Agente não reagiu a uma foto | C3, A2 |
| Mensagem de madrugada ou follow-up depois de conversa encerrada | O2: `execucoes`, origem `followup` logo após `resolucao` `resolved` |
| Cliente real atendido pela IA durante teste | O1, C4 |
| Data errada ("hoje é…") | A aba Propriedades (fuso) sumiu em dez/2026: veja a data no "Contexto da Execução" (`inputText` da execução) antes de mexer |
| Agente apagou ou alterou cadastro sem pedirem | F5: a aprovação "sempre" pede o "sim" de quem está na conversa, o lead |
| Agente mandou e-mail ou mexeu na agenda Google | F6 |
| Correção feita na base pela tela sumiu | K1 |
| Sub-agente não foi chamado / skill não carregou | S1, S2: "quando chamar" ou "quando usar" descrevendo a situação |
| Valor de campo da empresa num resultado ou log | F4: pare e avise |

## Custo, em uma linha

Pesa o modelo (o `gpt-5.6-terra` cobrou ~6,5× os tokens reais), as ferramentas ligadas (80 ≈ 7 mil tokens por chamada), o tamanho do prompt, o histórico considerado e a **imagem** (300 mil a 1 milhão de tokens). Assunto específico com suas ferramentas vai para uma skill (S2); tarefa que pede modelo caro, para um sub-agente (S1). Detalhes em [references/configuracao-e-custo.md](references/configuracao-e-custo.md).

## Atualizar esta skill

Fato novo sobre o agente entra em `references/armadilhas.md` e vira caso em `evals/evals.json` (o caso cita o código da regra; caso "pendente" espera a medição), com código, data e marca, como regra geral: sem nome de cliente, pessoa, ID, telefone ou valor, e sem descrever como obter dado sensível (só a proteção). O KB-18 da `datacrazy-automacoes` fica só com o bloco e aponta para cá. Depois de mudar, rode `node scripts/espelhar-skills.js` na raiz do repositório para atualizar `.agents/skills/` (o pre-commit recusa espelho diferente) e, antes do PR, o Eval A/B dos casos (`eval/agentes.js` da pasta de manutenção do repositório: main × pasta de trabalho, nos 3 modelos); só entra sem REGRESSÃO.
