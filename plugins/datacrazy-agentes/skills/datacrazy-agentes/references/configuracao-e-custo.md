# Configuração do agente e custo

Tela de dez/2026 (vista em 15/12/2026): **Agentes de IA › <agente>** (`crm.datacrazy.io/ia/{agentId}`). A central de ajuda está desatualizada: vale a tela.

## Menu do agente e onde cada coisa mora

| Menu | Campos | Na API |
|---|---|---|
| Início | Copiloto ("O que quer entender sobre o agente?") e métricas da semana: conversas, resolvidas sem humano (contenção), custo por conversa, tempo de resposta, erros | `GET /agents/{id}/home` |
| Personalizar | **Nome** (aparece nas transferências para o contato), Descrição (só organiza), avatar | `name`, `description` |
| Agente › Definições › Gerais | Delay de resposta, Mensagens consideradas, Limite de interações, Apenas atendimento atual, Saudação automática, **Modo somente leitura** | `properties.conversation` (`response_delay_ms`, `max_history_messages`, `max_interactions_per_conversation`, `only_current_thread`, `auto_greeting`, `listen_only`, `split_long_messages`) |
| Agente › Definições › Comportamentos | Finalizar conversa; Transferir atendente; Follow-up automático; estilo, emojis, assinatura, dividir mensagens | `properties.behaviors` (`finish_conversation`, `transfer_attendants`, `followup`, `followup_cadences`, `followup_final`), `properties.communication` |
| Agente › Definições › Restrições | Tópicos permitidos e proibidos | `properties.guardrails` |
| Agente › Modelo | Modelo (com rótulo de custo), **máximo de tokens de saída**, **Entender áudios**; os demais parâmetros aparecem conforme o modelo (`supportedParams`) | `model`, `temperature`, `properties.modelConfig` |
| Agente › Ferramentas | **Nativas** (Finalizar conversa, Transferir atendente, Enviar mensagem, Busca na Web, Texto para PDF), **Internas** (CRM + automações MCP ativas, cada uma Leitura / Ação / Destrutiva), **Externas** (servidores MCP) | `properties.internalTools`, `properties.capabilities` (`web_search`, `text_to_pdf`), `tools`; o que cada uma faz: [catalogo-de-ferramentas.md](catalogo-de-ferramentas.md) |
| Agente › Conhecimento | Ligar e desligar bases; abrir o documento e editar o Markdown na tela (salvar reprocessa) | `knowledgeBases` |
| Agente › Plugins | **Conectores** (Google Calendar, Gmail) e **Skills** | `skills`; conectores em `/integrations/…` |
| Agente › Instruções | Prompt (modelo Persona / Objetivo / Tom / Restrições / Exemplos) | `systemPrompt` |
| Sub-agentes | Agentes de bastidor deste agente: nome, "quando chamar", modelo, ferramentas, conhecimento, instruções | `GET /agents/{id}/sub-agents` |
| Teste ao Vivo | Conversa de teste com anexo, chamadas de ferramenta (Parâmetros e Resultado) e o **Raciocínio** do modelo em tempo real | — |
| Análises | Visão geral, Conversas, Ferramentas, Conhecimento, Consumo, Atividade | rotas `/analytics` |

Na lista de agentes (`/ia`) ficam três abas da **empresa**, usadas por vários agentes: **Bases de Conhecimento**, **Servidores MCP** e **Skills**.

- Instruções: até **15 mil caracteres** na tela de out/2026 (não remedido em dez/2026).
- **Fuso horário**: a aba Propriedades de out/2026 sumiu e `properties` não tem chave de fuso (dez/2026). Se o agente errar a data, leia o "Contexto da Execução" no `inputText` da execução antes de mexer.
- **Entender áudios** (`properties.modelConfig.understandAudio`): ligado, Gemini ouve o áudio e GPT e Claude recebem a transcrição; desligado, o agente só sabe que chegou um áudio, sem custo de transcrição. Não há opção de imagem no agente.

O agente recebe em cada execução: System Prompt, Contexto Dinâmico, "Contexto da Execução" (data e hora + o JSON definido) e "Instruções de Integrações" (injetadas pelo CRM quando há conector ativo).

## Skills, sub-agentes, conectores e MCP externo (dez/2026)

### Skill
Instruções de **um assunto** que o agente carrega só quando o assunto aparece. Fica na empresa (`/ia` › Skills), serve a vários agentes e se liga em Agente › Plugins › Skills.

| Campo | Limite | Para que |
|---|---|---|
| Nome | 60 | O agente vê sempre |
| Quando usar | 1.000 na tela; a ferramenta interna `agent_skill_create` diz 300, então escreva até 300 | O agente vê sempre e decide por ele se carrega. Descreva a **situação da conversa**, não o passo a passo |
| Instruções | 20.000 | Só entram quando a skill carrega; "/" cita ferramentas, tags, etapas e campos |
| O que carrega | — | Ferramentas internas e bases que **só entram com a skill**. O que está fixo no agente continua sempre disponível |

Divisão: persona, tom de voz e regras gerais nas **Instruções do agente**; o que só vale para um assunto (agendamento, segunda via, pós-venda, objeção de preço) numa **skill**, com as ferramentas e a base daquele assunto em "O que carrega". O prompt fixo encolhe e as ferramentas do assunto deixam de ir em toda chamada. Regras e o que falta medir: **S2** em [armadilhas.md](armadilhas.md).

### Sub-agente
Agente de bastidor: nome, ativo, "Quando <agente> deve chamar" (até 300 caracteres), modelo próprio, ferramentas, conhecimento e instruções. **Nunca fala com o cliente**: trabalha e devolve o resultado; quem responde é sempre o agente principal. Uso típico: o principal num modelo barato e o sub-agente num modelo mais caro só na tarefa que precisa (cálculo, análise de documento, decisão de etapa). Não confunda com o bloco Invocar Agente: **S1**.

### Conectores
Google Calendar e Gmail (dez/2026), 10 ferramentas: criar, editar, apagar e listar eventos e achar horário livre; enviar, listar, ler e responder e-mail e criar rascunho. A conexão é da empresa (login Google feito na tela) e se liga agente por agente. Com Gmail ligado o agente **envia e-mail sozinho**: **F6**.

### Servidor MCP externo
`/ia` › Servidores MCP › Novo MCP: nome, URL (http ou ws), descrição e cabeçalhos; testar, sincronizar as ferramentas e ligá-las em Agente › Ferramentas › Externas. Quem preenche o cabeçalho de autenticação é a pessoa, na tela: **F6** e **F4**.

## Números de referência

| Item | Valor usado em produção |
|---|---|
| Delay de resposta | ~16 s (junta mensagens picadas do contato) |
| Mensagens consideradas (vendas) | 25–30 |
| Tamanho de mensagem | ~200 caracteres |
| Temperatura para extrair dado | 0,5 |
| Atendentes por conversa | 1 (transferência leva o histórico) |

## Modelos: qual usar

- Catálogo e faixa de custo: `GET /agents/models` (ver [api-agentic.md](api-agentic.md)).
- **Atendimento conversacional**: comece pelo mais barato que passa na bateria de testes (ultra_low/low) e só suba se falhar. Se só uma tarefa exige modelo forte, ponha-a num **sub-agente** com esse modelo e mantenha o principal barato.
- **Extração para JSON** a partir de texto: todos os modelos acertaram com o texto do documento no prompt; o mais barato medido foi o gpt-6-luna (~1,9 mil crazy tokens para 15 mil caracteres), contra ~5 mil do Haiku e ~150 mil do Opus.
- **Nunca use Gemini Flash para "ler" anexo**: quando o anexo não chega, ele inventa o documento inteiro com aparência válida. Haiku e GPT respondem honestamente que não receberam.

## Custo

- O custo cobrado é em **crazy tokens** (`crazyTokens` / `totalTokens` nas análises), não nos tokens reais dos `steps`.
- `gpt-5.6-terra` cobrou de 6,4 a 6,7× os tokens reais. Gemini 3.8 Flash custou cerca de metade por execução.
- Um "oi" com prompt médio ≈ 1.000 tokens. **Cada ferramenta ligada pesa em toda chamada**: 80 ligadas ≈ 7.000 tokens. Ligue só as que o agente usa; as de um assunto vão no "O que carrega" de uma skill (a economia real ainda não foi medida: compare `toolsProvided` e `crazyTokens` antes e depois).
- Prompt gigante pesa do mesmo jeito: o que só vale para um assunto sai do prompt e vai para uma skill.
- **Imagem** enviada ao agente: 300 mil a 1 milhão de tokens por execução.
- O console (`/completions`) conta como produção.

### Ler o consumo

1. `GET /analytics/{agentId}/consumption?startDate&endDate` → `dailyUsage` (tendência).
2. `GET /analytics/{agentId}/executions/tokens-by-model` → quanto cada modelo custou.
3. `GET /analytics/{agentId}/recent` → execuções caras (`crazyTokens` alto, `toolCount` alto, `source`).
4. `GET /analytics/executions/{id}` → por quê: tamanho do `inputText` (histórico, KB), quantos `steps`.
5. Nas automações: `GET /api/v1/crm/flows/{id}/versions/{v}/metrics` traz `avgTokens` por bloco de IA (janela recente). Os `/logs` guardam ~24 h e gravam 2 linhas por execução de bloco.

### Taxa de erro

`status: invalid_output` alto quase sempre é prompt mandando o agente ficar calado (**P1** em [armadilhas.md](armadilhas.md)). Conte o `status` em `/recent` antes e depois de mudar o prompt.
