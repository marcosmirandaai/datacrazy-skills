# Ferramentas do agente (automações MCP Server Tool)

Uma ferramenta própria do agente é uma **automação** cujo gatilho é **MCP Server Tool**. O agente vê o nome, a descrição e os parâmetros do gatilho; a automação roda e devolve o que estiver no bloco **"Retornar resultado da tool"**. O JSON dos blocos está na skill `datacrazy-automacoes` (KB-10 gatilhos, KB-16 API, KB-19 JavaScript).

## Montar

1. Gatilho MCP Server Tool: nome curto e sem espaço (`snake_case` ou `kebab-case`; é por ele que o agente e `internalTools` acham a ferramenta), descrição que diga **quando** usar e **o que** devolve, e um parâmetro por dado. Na descrição de cada parâmetro, o formato exato com exemplo ("data no formato AAAA-MM-DD, ex.: 2026-12-03") — é o que o modelo lê na hora da chamada.
2. **Parâmetro de sessão** (Conversa → `conversationId`, Lead → `leadId`, Negócio → `businessId`): ligue só se a ferramenta precisa da conversa/lead/negócio. Com ele, a ferramenta **não existe** fora de conversa real (console e Invocar Agente dão `Tool '<nome>' not found`). Depois de importar uma automação, confira: o parâmetro de sessão costuma vir desligado.
3. Corpo: blocos nativos (API + Condições) sempre que der; JavaScript só quando precisar (lista na raiz, cálculo, PDF).
4. **Toda saída termina em "Retornar resultado da tool" com um texto fixo**, inclusive a de erro de cada bloco API e JavaScript e o "nenhuma" das condições. O retorno nunca inclui campos da empresa, e segredo (token, chave) vai em Parâmetro do sistema do tipo **Secreto**. Teste a saída de erro antes de ligar a ferramenta a um agente.
5. Ative a automação: só ativa ela aparece em `GET /tools/internal` e no `tools/list` do MCP.
6. Ligue no agente (tela: Agente › Ferramentas › Internas, grupo Automações; ou `properties.internalTools`) e confira com `GET /agents/{id}`. Ferramenta de um assunto só pode ir, em vez disso, no "O que carrega" de uma skill (**S2**).
7. No prompt, a seção "Como preencher as ferramentas" com chamada certa e errada.

## Interpolação (o erro mais comum)

| Onde | Sintaxe que funciona |
|---|---|
| Campos **JSON**: corpo do bloco API e "Retornar resultado da tool" | `${caminho}` ou `${Rótulo\|caminho}` — com `{Rótulo\|caminho}` (sem `$`) o texto vai **literal** |
| Campos de **texto**: URL, query, mensagem, valor de Mapeamento, telefone | `{Rótulo\|caminho}`, o que o editor grava |

- `${[fonte]data}` insere objeto como JSON; campo vazio vira `""`.
- `${[fonte][0]}` funciona e chega como objeto. `${[fonte]}` sem caminho **quebra** ("Parameter service for parameter [fonte] was not implemented"). `${[fonte][*]}` traz só o **primeiro** item (JSONPath da biblioteca `jsonpath`, sem operador de pai).
- API que responde **lista na raiz**: JavaScript mínimo `return { itens: await session.datasources["fonte"] }` e, no retorno, `${[fonte-js]itens}`.
- O servidor MCP **não aplica** o `required` dos parâmetros: parâmetro omitido não entra no `tool-input`. Trate o vazio na automação.

## Erros de API dentro da ferramenta

- Resposta 4xx do bloco API vai para a **saída de erro**. `lastErrorMessage` vem genérico ("Http request error").
- O corpo do erro fica na fonte **como texto**: navegar nele (`${[fonte]error.message}`) quebra a sessão ("obj needs to be an object"). Devolva o texto inteiro ou uma frase fixa.
- `retryCount` 1 com intervalo 3 s sobe a chamada de ~0,5 s para ~3,7 s.
- Dado opcional em bloco próprio, com erro → próximo bloco: um erro no meio não pode derrubar os campos que já vieram.

## Testar por fora do CRM

O servidor MCP da conta é `POST https://mcp.g1.datacrazy.io/api/mcp` (JSON-RPC por HTTP, não SSE), com a mesma chave em `Authorization: Bearer`. `initialize` → `tools/list` (automações ativas + ~70 ferramentas nativas, se ativadas na conta) → `tools/call {name, arguments}`. Responde em ~4 s com `content[0].text` = `{"execution_status":"completed","hasErrors":false,"data":<retorno>}`.

Para ver a execução: `GET /api/v1/crm/flows/{id}/versions/{v}/logs` (erro com `statusCode`, `url`, `errorData`) e a inspeção da sessão na tela. Filtre só os campos de que precisa; nunca imprima o objeto inteiro.

⚠️ **A IA não pode ter acesso a segredo.** Se um resultado de ferramenta, log ou detalhe de sessão trouxer valor de campo da empresa: não repita, não grave, não use. Pare, avise a pessoa e corrija a ferramenta (saída sem "Retornar resultado" ou retorno que inclui campos da sessão).

Ver o que o agente mandou: Teste ao Vivo › aba Ferramentas › "Chamada N" (Parâmetros e Resultado), ou `GET /analytics/executions/{id}` → `toolCalls`.

## Publicar uma mudança na ferramenta

- Republicar com IDs de bloco novos tira a ferramenta dos agentes: veja **F1** em [armadilhas.md](armadilhas.md). Geradores que fazem `randomUUID` em todo bloco caem nisso; mantenha os IDs.
- Depois de publicar, espere ~60 s antes de testar o gatilho.

## Ferramentas que mexem na conversa

Transferir ou tirar o agente, transferir para outro agente e a transferência nativa têm regras próprias: **P3**, **C6** e **C8** em [armadilhas.md](armadilhas.md).

## Antes de montar uma automação, veja se já existe (dez/2026)

| Precisa de | Já existe |
|---|---|
| Consultar ou alterar lead, negócio, tag, atividade, produto do CRM | Ferramenta interna do CRM (`GET /tools/internal`); escolha só Leitura e a Ação do assunto (**F5**) |
| Consultar o catálogo de produtos | `product_list` / `product_get` e coleções (`product_collection_*`), sem subir arquivo na base |
| Agenda Google ou e-mail | Conector Google Calendar / Gmail (**F6**) |
| Sistema externo com servidor MCP próprio | Servidor MCP externo ligado ao agente (**F6**) |
| Pesquisar na internet · gerar PDF a partir de texto | Nativas Busca na Web · Texto para PDF |

O que cada ferramenta interna, nativa e de conector faz, e o kit por papel de agente: [catalogo-de-ferramentas.md](catalogo-de-ferramentas.md).

Automação MCP continua sendo o caminho quando a ação precisa de regra própria, de vários passos, de mensagem antes da transferência (P3), de segredo guardado em Parâmetro do sistema ou de retorno controlado (F3).
