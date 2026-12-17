# API do agente de IA (agentic)

Medido de out a dez/2026 em contas reais. Base:

```
https://agentic.g1.datacrazy.io/api/agentic
Authorization: Bearer <chave de API da conta>
x-hostname: https://crm.datacrazy.io
x-language: pt
x-timezone: America/Sao_Paulo
```

A chave de API basta: não é preciso capturar cabeçalhos da sessão do navegador (era assim até out/2026). A exceção é o chat do Teste ao Vivo (`/crm-chat/…`), que exige usuário logado.

"Rota da tela, não medida" = vista no código da tela em dez/2026 e não testada com a chave: meça na conta de testes antes de depender dela.

## Agentes

### Listar e ler
- `GET /agents?skip=0&take=100`. Com `?page=&linesPerPage=` dá 500.
- `GET /agents/{id}` traz `name`, `description`, `systemPrompt`, `model`, `temperature`, `status`, `type`, `properties`, `knowledgeBases`, `tools` (ferramentas externas), `skills`, `parentAgentId` e `whenToUse` (esses dois só têm valor num sub-agente).
- `GET /agents/{id}/sub-agents`: os sub-agentes do agente (dez/2026).
- `GET /agents/{id}/home`: o que a tela Início mostra (`metrics[]` com `conversations`, `containment`…, `highlights`, `insufficientData`), na última semana.

### Duplicar
A tela usa `POST /agents/{id}/clone` (dez/2026, não medido: confira se cria atendente e se copia skills, sub-agentes e bases). Uso: cópia para testar mudança grande sem mexer no agente em produção.

### Criar
`POST /agents` (201):

```json
{
  "name": "…", "description": "…", "systemPrompt": "…",
  "model": "<id do catálogo>", "temperature": 0.5,
  "type": "…", "graphEngine": "…",
  "properties": { "behaviors": {}, "guardrails": {}, "modelConfig": {}, "conversation": {}, "communication": {}, "internalTools": [] },
  "knowledgeBaseIds": []
}
```

Copie `type`, `graphEngine` e a forma de `properties` de um agente que já existe na conta (`GET /agents/{id}`) em vez de inventar. Criar o agente já cria o **atendente** correspondente em `/crm/attendants` (sem sync).

### Alterar
`PUT /agents/{id}` com **só os campos que mudam**: o PUT parcial preserva o resto (conferido: nome, modelo, temperatura, status, bases, ferramentas e propriedades ficaram iguais depois de um PUT só com `systemPrompt`). `PATCH` dá 404.

| Mudança | Corpo |
|---|---|
| Prompt | `{ "systemPrompt": "…" }` |
| Modelo | `{ "model": "<value do catálogo>", "properties": { …todas as propriedades…, "modelConfig": {…} } }` — só os parâmetros de `supportedParams` (Claude: só `maxOutputTokens`) |
| Bases de conhecimento | `{ "knowledgeBaseIds": ["…"] }` — mande **também** as que já estavam ligadas |
| Ferramentas internas | `{ "properties": { …, "internalTools": ["nome_da_tool", …] } }` |

⚠️ `properties` é substituído como um bloco: para mudar uma chave dentro dele, leia o objeto, altere a chave e mande `properties` inteiro.

⚠️ Se mandar de volta o objeto lido inteiro, tire `whenToUse` e `parentAgentId`: o PUT recusa com "Only a sub-agent has a when-to-use".

Sempre: backup do GET antes, GET depois, comparar.

## Modelos

`GET /agents/models` responde `{ models: [{ value, label, provider, costTier, supportedParams, … }] }`. O ID que vai em `model` é o **`value`**, não o `label`: os Gemini têm prefixo (`vertex_ai/gemini-3.8-flash`). O catálogo muda (entre out e dez/2026 saíram `gpt-5.6-luna` e `gemini-3.1-pro-preview`): consulte antes de escrever um ID. Em 02/12/2026 (igual em 15/12/2026):

| costTier | Modelos (`value`) |
|---|---|
| ultra_low | claude-haiku-5-5, gpt-6-luna |
| low | vertex_ai/gemini-3.5-flash-lite |
| middle | vertex_ai/gemini-3.8-flash, gpt-6.1-terra |
| high | claude-sonnet-5-5, gpt-5.6-terra, gpt-6.1-sol, vertex_ai/gemini-4-argon |
| ultra_high | claude-opus-5-5, claude-fable-5-1, gpt-5.6-sol |

`supportedParams` diz o que o `modelConfig` aceita: Claude e `gpt-6.1-sol` só `maxOutputTokens`; GPT `temperature topP maxOutputTokens`; Gemini também `topK` e `reasoningEffort`. Agente com modelo que saiu do catálogo continua com o ID antigo gravado (vistos `vertex_ai/gemini-3.6-flash` e `gemini-3-flash-preview` em dez/2026): confira os agentes da conta quando o catálogo mudar.

## Ferramentas

### Internas (CRM e automações MCP)
- `GET /tools/internal`: as ferramentas do CRM (121 em dez/2026) **mais as automações com gatilho MCP Server Tool ativas**, pelo nome. A automação só aparece **ativa**.
- Cada item traz `metadata`: `category` (`ReadOnly` / `Actionable` / `Destructive` = Leitura / Ação / Destrutiva na tela), `riskLevel` (`low` / `medium` / `high`), `require_approval` (`never` / `always` / `on_high_risk`) e `group` (leads, products, flows, agents…). Antes de ligar, leia: **F5** em [armadilhas.md](armadilhas.md).
- A ferramenta entra no agente pelo nome em `properties.internalTools` (tela: Agente › Ferramentas › Internas; a automação aparece no grupo Automações) ou no "O que carrega" de uma skill.
- Nativas: `properties.behaviors` (transferir, finalizar, follow-up) e `properties.capabilities` (`web_search`, `text_to_pdf`). Em `toolCalls` da execução, `toolType` diz a família: `native` (`search_web`, `send_message_to_customer`), `mcp` (internas e automações) e `knowledge_base` (uma ferramenta por base ligada, `search_kb_<nome da base>_<código>`).
- O que cada uma das 121 faz, o kit por papel de agente e o efeito da aprovação: [catalogo-de-ferramentas.md](catalogo-de-ferramentas.md).

Como montar a automação da ferramenta: [ferramentas-mcp.md](ferramentas-mcp.md).

### Externas (servidores MCP)
| Para | Rota |
|---|---|
| Servidores da empresa | `GET /mcp-connections?skip=0&take=50` (200 em dez/2026; dava 500 em nov) · `GET /mcp-connections/{id}` |
| Ferramentas de um servidor | `GET /mcp-connections/{id}/tools` |
| Testar · sincronizar | `POST /mcp-connections/{id}/test` · `POST /mcp-connections/{id}/sync-tools` |
| Ferramentas externas | `GET /tools` · ligar no agente: `POST /tools/{id}/attach/{agentId}` (rota da tela, não medida) |

Nunca imprima a configuração do servidor (URL completa e cabeçalhos): pode conter credencial (F4).

### Conectores (Google Calendar, Gmail)
| Para | Rota |
|---|---|
| Conexões da empresa | `GET /integrations/connections` → `provider`, `status` |
| Ferramentas dos conectores | `GET /integrations/tools` → `name`, `description`, `provider` |
| Ligados a um agente | `GET /integrations/agents/{agentId}/connections` |

A conexão nasce na tela (login Google); ligar e desligar por agente é `POST` / `DELETE /integrations/agents/{agentId}/connections/{conexão}`, e a configuração da conexão no agente (`google_calendar_find_free_slots` procura "dentro do horário de trabalho configurado") vai em `PATCH …/connections/{conexão}/configs {configs}` (rotas da tela, não medidas). Os provedores aparecem como `google_calendar` e `google_mail`.

## Skills

| Para | Rota |
|---|---|
| Listar | `GET /skills?take=100` |
| Criar · alterar · apagar | `POST /skills` · `PUT /skills/{id}` · `DELETE /skills/{id}` (rotas da tela; corpo não medido: crie uma na tela, leia e copie a forma) |
| Skills de um agente | `GET /agents/{id}` → `skills` |

A ferramenta interna `agent_skill_create` pede `agentId`, `name`, `description` ("quando usar", até 300) e `instructions`. Campos e uso: [configuracao-e-custo.md](configuracao-e-custo.md).

## Bases de conhecimento

| Para | Rota |
|---|---|
| Listar | `GET /knowledge-bases?take=100` |
| Criar | `POST /knowledge-bases {name, description}` (201) |
| Documentos | `GET /knowledge-bases/{id}/documents` → `name`, `type`, `status`, `chunkCount`, `tokenCount`, `errorMessage` |
| Ler o texto de um documento | `GET /knowledge-bases/{id}/documents/{docId}/content` → `{content}` (dez/2026) |
| Enviar | `POST /knowledge-bases/{id}/documents/upload`, multipart, campo `file`. Aceita `.md` e `.txt` (a tela aceita também `.pdf`, `.csv`, `.docx`, `.html`, `.json`); chega `pending` e fica `completed` em segundos. `POST …/documents` dava 404 em nov/2026; a tela de dez/2026 chama essa rota: remeça antes de usar |
| Trocar o arquivo de um documento | `…/documents/{docId}/file`, multipart (rota da tela, não medida) |
| Apagar documento | `DELETE /knowledge-bases/{id}/documents/{docId}` |
| Ligar ao agente | `PUT /agents/{id} {knowledgeBaseIds:[…]}` (a tela usa também `POST /knowledge-bases/{id}/agents`) |
| Buscar na base | `POST /knowledge-bases/{id}/search {query}` (rota da tela, não medida): serve para ver que trecho o agente recupera |

Desde dez/2026 o texto do documento volta pela rota `…/content` e a tela edita o Markdown (salvar reprocessa). A fonte continua no repositório: correção feita na tela precisa voltar para ela, senão o próximo envio a apaga (**K1** em [armadilhas.md](armadilhas.md)). A `description` da base funciona como "use quando…" para o modelo. Um documento por artigo da KB funciona melhor que um arquivão (ver `agente-de-atendimento`, KB-06).

## Console (sem conversa)

`POST /completions {agentId, messages:[{role:"user", content:"…"}]}`.

- `content` tem que ser **string**: conteúdo em partes dá `messages.0.content must be a string`; `attachments` e link no texto não são abertos.
- Responde `consumedTokens` em tokens **reais**; o cobrado aparece nas análises. Conta como produção no consumo da conta.
- Ferramenta com parâmetro de sessão Conversa (`includeConversationId: true`) dá `Tool '<nome>' not found` aqui.

## Teste ao Vivo (tela)

`POST /crm-chat/threads {scope:"agent", agentId}` → `POST /crm-chat/threads/{id}/attachments` (multipart `file`) → `POST /crm-chat/threads/{id}/messages {content, attachments}`; a resposta chega por websocket. Com a chave de API dá 500 (`userId` missing): só serve no navegador.

## Análises (execuções, custo, ferramentas)

Todas com `?startDate=AAAA-MM-DD&endDate=AAAA-MM-DD` (ISO aceito):

| Rota | Traz |
|---|---|
| `/analytics/{agentId}/overview` | Resumo |
| `/analytics/{agentId}/executions` | Totais, `avgTokensPerExecution`, tendência |
| `/analytics/{agentId}/consumption` | `dailyUsage` (tokens e execuções por dia) |
| `/analytics/{agentId}/executions/tokens-by-model` | Custo cobrado por modelo |
| `/analytics/{agentId}/tools` | Chamadas por ferramenta |
| `/analytics/{agentId}/conversations` | Conversas atendidas |
| `/analytics/{agentId}/recent?skip=&take=15` | Cada execução: `status`, `source` (`conversation`, `followup`, `sub-agent` = bloco Invocar Agente; o do sub-agente nativo não foi medido), `conversationId`, `crazyTokens`, `totalTokens`, `promptTokens`, `completionTokens`, `cachedTokens`, `reasoningTokens`, `stepCount`, `toolCount`, `toolsProvided`, `handoff`, `subAgentTokens`, `subAgentCrazyTokens` e, só em parte das execuções, `resolutionStatus` (`resolved`; 🟡 dez/2026, não vem no detalhe); `hasMore`. **`take` fixo em 15** (outro valor ou `limit` quebra) |
| `/analytics/executions/{executionId}` | `inputText`, `outputText`, `toolCalls`, `steps[]` (`text`, `tokensIn`) |

`/analytics/agents/{id}/…` dá 404. A tela Análises só mostra dados com a empresa certa selecionada no navegador; pela API o risco não existe.

Para achar a execução de uma conversa: pagine `/recent` no intervalo e filtre por `conversationId`.

## Conversa e atendentes (API REST, não agentic)

Base `https://api.g1.datacrazy.io/api/v1`.

| Para | Rota |
|---|---|
| Pôr ou trocar atendente | `POST /messaging/conversations/{id}/change-attendant {attendantId}` com o ID de `GET /messaging/attendants` (ObjectId de 24 caracteres). O ID de `/crm/attendants` dá 500 BSONError |
| Tirar o atendente | o mesmo, com `attendantId: null` |
| Ver quem atende | `GET /messaging/conversations/{id}` → `attendants[].userId` (aparece o ID do **agente**) |
| ID do agente nas automações | `GET /crm/attendants` → `id` (não é o ID do agente) |

`{attendantIds:[…]}` no change-attendant **esvazia** a lista; `PUT /messaging/conversations/{id}` dá 404. Uma conversa tem um atendente só.
