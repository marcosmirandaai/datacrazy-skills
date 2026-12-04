# Configuração do agente e custo

Tela de out/2026: **Chat ao Vivo (Multiatendimento) › Agente de IA**. A central de ajuda (artigo de "Ferramentas Internas"/"Interações") está desatualizada: vale a tela.

## Abas e onde cada coisa mora

| Aba | Campos | Em `GET /agents/{id}` |
|---|---|---|
| Início | Copiloto que revisa o agente; métricas: conversas, % sem humano, custo por conversa, erros | — (análises) |
| Editar agente | **Nome** (aparece nas transferências para o contato); Descrição (só organiza) | `name`, `description` |
| Configurações › Contexto | Delay de resposta, Mensagens consideradas, Limite de interação, Apenas atendimento atual, Saudação automática, **Modo somente leitura** | `properties.conversation` (`response_delay_ms`, `max_history_messages`, `listen_only`…) |
| Configurações › Restrições | Tópicos permitidos e proibidos | `properties.guardrails` |
| Comportamentos | Finalizar conversa; Transferir atendente (aleatorizar / executar via tool / interpretar via prompt); Follow-up com cadência; estilo, emojis, assinatura, dividir mensagens | `properties.behaviors` (`transfer_attendants`, `followup`, `followup_cadences` em minutos, `followup_final`), `properties.communication` |
| Modelos | Modelo (Gemini, GPT, Claude, com rótulo de custo), temperatura (padrão 0,7), top P, máx. tokens (2048) | `model`, `temperature`, `properties.modelConfig` (`understandAudio`; Claude só `maxOutputTokens`) |
| Ferramentas | ~80 nativas + automações MCP ativas | `properties.internalTools` |
| Integrações | Google Agenda | — |
| Base de conhecimento | Várias bases, nome + descrição ("use quando") | `knowledgeBases` |
| Instruções | Prompt (modelo Persona / Objetivo / Tom / Restrições / Exemplos), até **15 mil caracteres** | `systemPrompt` |
| Propriedades | **Fuso horário**: a data e a hora do agente entram no contexto por ele | — |
| Analytics | Ferramentas, atividades com erro, tokens | rotas `/analytics` |

O agente recebe em cada execução: System Prompt, Contexto Dinâmico, "Contexto da Execução" (data e hora no fuso do agente + o JSON definido) e "Instruções de Integrações" (injetadas pelo CRM quando há integração ativa). Não há opção de imagem no agente: só `understandAudio`.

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
- **Atendimento conversacional**: comece pelo mais barato que passa na bateria de testes (ultra_low/low) e só suba se falhar.
- **Extração para JSON** a partir de texto: todos os modelos acertaram com o texto do documento no prompt; o mais barato medido foi o gpt-6-luna (~1,9 mil crazy tokens para 15 mil caracteres), contra ~5 mil do Haiku e ~150 mil do Opus.
- **Nunca use Gemini Flash para "ler" anexo**: quando o anexo não chega, ele inventa o documento inteiro com aparência válida. Haiku e GPT respondem honestamente que não receberam.

## Custo

- O custo cobrado é em **crazy tokens** (`crazyTokens` / `totalTokens` nas análises), não nos tokens reais dos `steps`.
- `gpt-5.6-terra` cobrou de 6,4 a 6,7× os tokens reais. Gemini 3.8 Flash custou cerca de metade por execução.
- Um "oi" com prompt médio ≈ 1.000 tokens. **Cada ferramenta ligada pesa em toda chamada**: 80 ligadas ≈ 7.000 tokens. Ligue só as que o agente usa.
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
