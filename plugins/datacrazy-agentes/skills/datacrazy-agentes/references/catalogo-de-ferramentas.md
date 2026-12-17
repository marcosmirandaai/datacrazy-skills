# Catálogo de ferramentas do agente (dez/2026)

Levantado em 17/12/2026 na conta de testes: definição de cada ferramenta pela API (`GET /tools/internal`, `GET /integrations/tools`), chamadas reais nas execuções e o teste das ferramentas de atividade numa conversa de WhatsApp. O CRM acrescenta ferramentas sem aviso: antes de montar, confira a lista com `agente.mjs ferramentas` (`--grupo leads`, `--grupo businesses`…).

## Como o agente vê as ferramentas

| Família | Onde se liga | Nome que o modelo vê | `toolType` na execução |
|---|---|---|---|
| **Nativas** | Agente › Ferramentas › Nativas (`properties.behaviors`, `properties.capabilities`) | `send_message_to_customer`, `search_web`… | `native` |
| **Base de conhecimento** | Agente › Conhecimento | **uma ferramenta por base**: `search_kb_<nome da base>_<código>`; o modelo decide quando buscar | `knowledge_base` |
| **Internas do CRM** (121) | Ferramentas › Internas (`properties.internalTools`) ou "O que carrega" de uma skill | o nome da ferramenta (`lead_get`) | `mcp` |
| **Automações MCP** da conta | Ferramentas › Internas, grupo Automações | o nome do gatilho MCP Server Tool | `mcp` |
| **Conectores Google** (10) | Agente › Plugins › Conectores | `google_calendar_*`, `gmail_*` | não medido |
| **Servidor MCP externo** | Ferramentas › Externas | o que o servidor declarar | não medido |
| **Skills e sub-agentes** | Plugins › Skills · Sub-agentes | não medido (S1, S2) | — |

O contexto de cada execução traz o **`leadId`** ("Lead Data"), o **`conversationId`** ("Conversation") e a data e hora; **não traz `businessId`** (✅ 17/12/2026). Para agir no negócio do lead, o agente precisa de `lead_list_businesses` antes.

Cada ferramenta ligada entra em **toda** chamada do modelo (80 ferramentas ≈ 7 mil tokens por chamada). Ligue o que o papel do agente usa, não o grupo inteiro.

## O que usar e quando

### As quatro regras

1. **Comece pelo papel.** Agente que fala com cliente (atendente, SDR, suporte) recebe só ferramentas do assunto. Agente que fala só com a equipe (assistente interno) pode ler mais. Ferramenta que altera **agentes, skills, bases, automações** ou o cadastro do CRM (etiquetas, funis, campos, departamentos) é tarefa de gente ou de um agente de construção, nunca de quem atende.
2. **Leitura não é sempre inofensiva.** `lead_list`, `conversation_list`, `conversation_messages_list`, `business_list_by_stage`, `business_list_by_attendant`, `activity_list` e `attendant_list` devolvem dados de **outros** clientes ou da equipe, e o modelo pode repeti-los na conversa. Em agente de atendimento, só com um motivo claro e a proibição no prompt (ex.: na agenda, dizer só "livre" ou "ocupado").
3. **Aprovação "sempre" não é trava.** Na 1ª chamada a ferramenta não executa e pede ao modelo que descreva a ação e peça confirmação a quem está na conversa; com o "sim", a 2ª chamada executa. No atendimento, quem confirma é o **lead** (✅ 17/12/2026, ver abaixo).
4. **Regra de negócio, passos encadeados ou retorno controlado → automação MCP.** A ferramenta interna faz uma operação crua; aviso antes da transferência (P3), texto fixo de retorno (F3), segredo em Parâmetro do sistema ou cálculo (horário livre por closer, data relativa) pedem automação ([ferramentas-mcp.md](ferramentas-mcp.md)).

### Kits por papel (ponto de partida)

IDs fixos (etiquetas, etapas, campos, motivos de perda, atendentes) vão escritos no prompt ou na skill: assim o agente não precisa das ferramentas de listar para descobrir.

| Papel | Ligar | Não ligar |
|---|---|---|
| **SDR / qualificação** | `lead_get`, `lead_update_info`, `lead_update_contacts`, `lead_set_additional_field`, `lead_add_tag`, `lead_list_businesses`, `business_create`, `business_move_stage`, `business_set_additional_field`; nativas Transferir e Finalizar | Destrutivas, `business_won`, listas amplas, configuração |
| **Agendamento** | `activity_create`, `activity_update`, `activity_complete` (com o `typeId` no prompt) **ou** o conector Calendar (`find_free_slots`, `create_event`, `update_event`) | `activity_delete`, `activity_type_*`, `google_calendar_delete_event`; `activity_list` só com a regra "livre/ocupado" |
| **Vendedor de catálogo** | `product_list` (busca e coleção), `product_get`, `product_collection_list`, `product_collection_get`, `lead_list_businesses`, `business_add_product` | `product_create/update/delete`, `business_update_total` (sobrescreve o total dos produtos) |
| **Atendimento / dúvidas** | Bases de conhecimento, `product_get` se houver catálogo, `lead_get`, `lead_add_tag`, `working_hour_list`; nativas Transferir e Finalizar | Ações de negócio, listas amplas |
| **Pós-venda** | `lead_get`, `lead_list_businesses`, `business_set_additional_field`, `lead_add_tag`, `activity_create` (tarefa para a equipe) | `business_won/lose`, Destrutivas |
| **Assistente interno** (só a equipe) | Leituras amplas (`lead_list`, `business_list_by_*`, `activity_list` com `mine`, `conversation_list`, `conversation_messages_list`, `agent_metrics`) e as ações do dia a dia | Destrutivas sem confirmação humana real |
| **Construtor** (equipe técnica, com trava) | `tag_*`, `list_*`, `pipeline_*`, `additional_field_*`, `department_*`, `product_*`, `knowledge_base_*`, `agent_*`, `flow_*` | Nunca numa conversa com cliente |

## Nativas

| Na tela | Chave | Nome para o modelo | O que faz | Use quando |
|---|---|---|---|---|
| Enviar mensagem | "Somente ouvir" (`conversation.listen_only`) a tira | `send_message_to_customer` | Manda texto ao contato no meio dos passos | Aviso antes de chamar a transferência (P2, P3) |
| Transferir atendente | `behaviors.transfer_attendants` | não medido | Passa a conversa para um humano ou departamento | Pedido de pessoa, fora do escopo. Não chega ao agente invocado (C8) |
| Finalizar conversa | `behaviors.finish_conversation` | não medido | Encerra a conversa | Assunto resolvido. Com follow-up desligado, `resolved` tira o agente (O2) |
| Busca na Web | `capabilities.web_search` | `search_web` (🟡 chamada medida) | Pesquisa na internet | Informação pública fora da base. A resposta pode contrariar a base: diga no prompt qual vale |
| Texto para PDF | `capabilities.text_to_pdf` | não medido | Gera PDF a partir de texto | Proposta, resumo ou comprovante em PDF. Teste antes |
| Follow-up automático | `behaviors.followup` | (não é ferramenta) | Mensagem por tempo de inatividade | Veja **O2** antes de ligar |

## Internas do CRM (121, por grupo)

Tipo: **L** Leitura · **A** Ação · **D** Destrutiva. 🔒 = aprovação "sempre" (confirmação de quem está na conversa). Parâmetro com * é obrigatório.

### Leads (19)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `lead_get` (id*) | L | Lê o lead: contatos, endereço, métricas, tags | Antes de atualizar. O `leadId` já vem no contexto |
| `lead_list` (search, tags, stages, datas, attendantUserId) | L | Busca leads por nome, telefone, e-mail ou CPF/CNPJ (≥ 4 caracteres) e filtros | Dados de outros clientes: só assistente interno |
| `lead_list_businesses` (id*) | L | Negócios do lead | O caminho para achar o negócio da conversa |
| `lead_create` (name*, email, phone, tags) | A | Cria lead | O lead da conversa já existe; serve para indicação ou agente interno |
| `lead_update_info` (id*, name, company, taxId) | A | Nome, empresa, CPF/CNPJ | Qualificação |
| `lead_update_contacts` (id*, email, phone) | A | E-mail e telefone principais | Telefone com DDI (+55…) |
| `lead_update_address` (id*, zip, address…) | A | Endereço | Entrega, visita |
| `lead_update_notes` (id*, notes*) | A | **Substitui** as anotações | Apaga o que havia: prefira campo adicional |
| `lead_set_additional_field` (id*, additionalFieldId ou additionalFieldName, value*) | A | Grava campo adicional do lead | Respostas de qualificação. Nome inexistente dá erro |
| `lead_add_tag` / `lead_remove_tag` (id*, tagIds*) | A | Põe ou tira etiquetas sem mexer nas outras | IDs no prompt |
| `lead_add_list` / `lead_remove_list` (id*, listIds*) | A | Põe ou tira de listas | — |
| `lead_update_attendant` (id*, userId*) | A | Responsável do lead (`""` tira) | **Não** transfere a conversa |
| `lead_add_contact_point` (id*, platform*, value*) | A | Acrescenta contato (WhatsApp, e-mail, Instagram, Telegram…); o 1º da plataforma vira principal | Segundo telefone ou e-mail |
| `lead_update_contact_point` (id*, contactPointId*, value*) | A | Corrige um contato | ID do contato em `lead_get` |
| `lead_set_primary_contact_point` (id*, contactPointId*) | A | Define o principal; ele vira o telefone/e-mail do lead | Muda para onde vão os envios |
| `lead_remove_contact_point` (id*, contactPointId*) | D 🔒 | Remove contato (identificadores fixos não saem) | Equipe |
| `lead_delete` (id*) | D 🔒 | Apaga o lead para sempre | Nunca em agente |

### Negócios (12)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `business_create` (leadId*, stageId ou pipelineId) | A | Cria negócio; com `pipelineId`, na 1ª etapa | Veja antes `lead_list_businesses`: negócio duplicado dispara régua em dobro |
| `business_move_stage` (id*, destinationStageId*) | A | Muda de etapa | IDs das etapas no prompt |
| `business_set_additional_field` (id*, campo, value*) | A | Grava campo do **negócio** | Para campo do lead use `lead_set_additional_field` |
| `business_add_product` (id*, productId*, quantity, price) | A | Põe produto (soma quantidade se já existe; preço opcional) | Pedido montado na conversa |
| `business_remove_product` (id*, productId*) | A | Tira produto | — |
| `business_update_total` (id*, total*) | A | **Sobrescreve** o valor calculado pelos produtos | Só sem produtos no negócio |
| `business_update_attendant` (id*, userId*) | A | Responsável do negócio (`""` tira) | — |
| `business_won` (id*) | A | Marca ganho | Em geral decisão humana ou de automação |
| `business_lose` (id*, lossReasonId*, justification) | A | Marca perdido com motivo | Motivo pelo ID (`loss_reason_list`); justificativa se o motivo exigir |
| `business_list_by_stage` (stageId*) / `business_list_by_attendant` (userId*) | L | Negócios de uma etapa ou de um vendedor | Assistente interno |
| `business_delete` (id*) | D 🔒 | Apaga o negócio | Nunca: use `business_lose` |

### Conversas (5)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `conversation_get_by_lead` (leadId*) | L | Conversas do lead | — |
| `conversation_messages_list` (id*) | L | Últimas mensagens de uma conversa | O atendente já recebe o histórico; serve para o assistente interno resumir |
| `conversation_list` (status, conexão, atendente, depto, datas, busca) | L | Busca conversas | Assistente interno |
| `conversation_send_message` (id*, body*) | A | Manda texto a **qualquer** conversa pelo ID | No atendimento a fala do agente já chega ao contato; esta ferramenta escreve em outra conversa |
| `conversation_find_or_create_by_phone` (phone*, instanceId*) | A | Acha ou abre conversa de WhatsApp por telefone | Abordagem ativa: abre conversa com qualquer número |

### Atividades (11) — ✅ testadas em 17/12/2026
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `activity_create` (leadId*, title*, startDate*, endDate*, typeId, attendantId, businessId, priority) | A | Agenda tarefa, ligação ou reunião | Fuso -03:00 respeitado. Tipo com Google Meet gera o Meet e sincroniza a agenda, **mas o link não volta** ao agente: entregue por automação |
| `activity_update` (id*, …) | A | Remarca, renomeia, troca tipo ou responsável | O Meet continua o mesmo |
| `activity_complete` (id*) | A | Conclui | — |
| `activity_get` (id*) / `activity_list` (mine, período, isCompleted, leadId, businessId) | L | Lê / lista atividades | A lista traz **todos** os atendentes e o nome dos leads; não vê compromissos pessoais do Google |
| `activity_delete` (id*) | D 🔒 | Apaga | O "sim" do lead apaga |
| `activity_type_list` / `activity_type_get` | L | Tipos (nome, cor, se gera Meet) | Ponha o `typeId` no prompt |
| `activity_type_create` / `activity_type_update` | A | Cria ou altera tipo | Não liga o Meet nem escolhe cor |
| `activity_type_delete` | D 🔒 | Apaga tipo (falha se tiver atividades) | Equipe |

### Etiquetas (5), listas (5) e motivos de perda (5)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `tag_list` · `tag_get` | L | Etiquetas (nome, cor, descrição) | Melhor: IDs no prompt |
| `tag_create` · `tag_update` · `tag_delete` 🔒 | A · A · D | Cadastro de etiquetas | Construtor |
| `list_list` · `list_get` | L | Listas de contatos | — |
| `list_create` · `list_update` · `list_delete` 🔒 | A · A · D | Cadastro de listas | Construtor |
| `loss_reason_list` · `loss_reason_get` | L | Motivos de perda e se exigem justificativa | Junto com `business_lose`, se os IDs não estão no prompt |
| `loss_reason_create` · `loss_reason_update` · `loss_reason_delete` 🔒 | A · A · D | Cadastro de motivos | Construtor |

### Campos adicionais (7)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `additional_field_lead_list` · `_business_list` · `_company_list` · `additional_field_get` | L | Campos de lead, negócio ou empresa | As ferramentas de gravar aceitam o nome: a lista é opcional |
| `additional_field_create` (name*, type*, entity*, options…) | A | Cria campo (texto, número, moeda, data, opções; lead, negócio ou empresa) | Construtor |
| `additional_field_update` | A | Altera a definição do campo | Construtor |
| `additional_field_delete` | D 🔒 | Apaga o campo para sempre | Construtor |

### Produtos e coleções (10)
O catálogo de produtos é a "base de conhecimento" de produtos: nome, preço, SKU, imagens, vídeos e **perguntas frequentes de cada produto**, sem subir arquivo.

| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `product_list` (search, collectionId) · `product_get` | L | Produtos com preço, SKU, mídia e perguntas frequentes | Preço e dúvida de produto direto do cadastro |
| `product_collection_list` · `product_collection_get` | L | Coleções e seus produtos | Separar o catálogo por linha ou campanha |
| `product_create` · `product_update` | A | Cadastra ou altera produto | Construtor |
| `product_collection_create` (color*) · `product_collection_update` | A | Cria ou altera coleção | Construtor |
| `product_delete` · `product_collection_delete` | D 🔒 | Apaga (produto ligado a negócio não sai) | Construtor |

### Funis (7)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `pipeline_list` · `pipeline_stage_list` · `pipeline_group_list` | L | Funis, etapas e grupos | Melhor: IDs de etapa no prompt |
| `pipeline_create` · `pipeline_update` | A | Cria funil (com etapas) ou altera nome e grupo | Construtor |
| `pipeline_stages_save` (id*, stages*) | A, aprovação "em alto risco" | **Substitui todas** as etapas; a que não for enviada é apagada (se não tiver negócio) | Construtor, mandando as etapas que ficam |
| `pipeline_delete` | D 🔒 | Apaga funil e etapas (falha com negócio) | Construtor |

### Equipe, departamentos, horários e conexões (11)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `attendant_list` · `attendant_get` | L | Usuários (userId, nome, e-mail, telefone) | `userId` para atribuir. Não exponha contato da equipe ao cliente |
| `department_list` · `department_get` | L | Departamentos e horário | — |
| `department_create` · `department_update` · `department_delete` 🔒 | A · A · D | Cadastro de departamentos | Construtor |
| `working_hour_list` · `working_hour_get` | L | Horários de atendimento (fuso e dias) | Responder "estão abertos?" e limitar horários de agenda |
| `instance_list` · `instance_get` | L | Conexões (WhatsApp, Instagram…) e estado | `instanceId` para `conversation_find_or_create_by_phone` |

### Bases de conhecimento (5)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `knowledge_base_list` · `knowledge_base_get` | L | Bases, estado e contagem de documentos | — |
| `knowledge_base_create` · `knowledge_base_update` | A | Cria base **vazia** ou muda nome e descrição | Não sobe documento: o conteúdo vai pela tela ou pela API (K1) |
| `knowledge_base_delete` | D 🔒 | Apaga a base e os documentos | Construtor |

### Agentes e skills (13)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `agent_list` · `agent_get` · `agent_knowledge_bases_list` · `agent_sub_agents_list` | L | Agentes (sem sub-agentes na lista), configuração, bases e sub-agentes | — |
| `agent_metrics` · `agent_executions_list` (agentId*, datas) | L | Métricas e execuções; **sem data, só as de hoje** | Assistente interno |
| `agent_skills_list` · `agent_skill_get` | L | Skills do agente | — |
| `agent_create` | A | Cria agente | Construtor |
| `agent_update` | A 🔒 | Altera agente; `knowledgeBaseIds` e `skillIds` **substituem** a lista | Construtor, mandando todas as que ficam |
| `agent_skill_create` (agentId*, name*, description*, instructions*) · `agent_skill_update` | A | Cria skill ligada ao agente ou altera | "Quando usar" até 300 caracteres (S2) |
| `agent_delete` | D 🔒 | Apaga agente | Construtor |

### Automações (6 do CRM; as automações MCP da conta entram no mesmo grupo)
| Ferramenta | Tipo | O que faz | Uso e cuidado |
|---|---|---|---|
| `flow_list` · `flow_get` | L | Automações e blocos (`outline` em uma linha por bloco) | — |
| `flow_block_catalog` · `flow_block_details` | L | Blocos disponíveis e como configurar cada um | Chamar antes de criar ou alterar |
| `flow_create` | A 🔒 | Cria automação **sempre inativa** (valida antes) | Construtor |
| `flow_update` | A 🔒 | **Substitui** os blocos; com a automação ligada, **vale na hora** | Construtor, só com OK e trava (O1) |

## Conectores Google (10)

A conexão nasce na tela (login Google) e se liga por agente. A conta Google é **da empresa**: o que o agente lê ou envia sai dela.

| Ferramenta | O que faz | Uso e cuidado |
|---|---|---|
| `google_calendar_find_free_slots` | Horários livres de um dia **dentro do horário configurado** na conexão | Chamar antes de oferecer horário (a própria descrição exige) |
| `google_calendar_create_event` · `update_event` | Cria ou altera evento | Agendamento sem atividade no CRM |
| `google_calendar_list_events` | Eventos de um dia ou período | Mostra os compromissos da agenda: regra "livre/ocupado" |
| `google_calendar_delete_event` | Cancela evento | Não dar a agente de atendimento |
| `gmail_create_draft` | Rascunho sem enviar | O mais seguro: a equipe revisa |
| `gmail_send_email` · `gmail_reply_to_email` | Envia ou responde e-mail | Sai do e-mail da empresa para qualquer endereço (F6) |
| `gmail_list_emails` · `gmail_get_email` | Lê a caixa de entrada | Nunca em agente que fala com cliente: expõe e-mails de terceiros |

## Servidor MCP externo e automações MCP

- **Automação MCP da conta**: a ferramenta sob medida (regra, passos, retorno fixo, segredo guardado). Como montar: [ferramentas-mcp.md](ferramentas-mcp.md).
- **Servidor MCP externo**: o sistema do cliente já tem servidor MCP (ERP, agenda, loja). Ligue só as ferramentas que o agente usa e teste com trava (F6). Credencial preenchida pela pessoa na tela (F4).

## Aprovação: o que "sempre" faz (✅ 17/12/2026)

`require_approval` em `GET /tools/internal`: `never` (102), `always` (18: as 15 Destrutivas, `flow_create`, `flow_update`, `agent_update`) e `on_high_risk` (1: `pipeline_stages_save`, critério não medido).

Com `always`, a 1ª chamada devolve ao modelo: *"This action requires customer confirmation before execution… describe to the customer exactly what this action will do, then ask for explicit confirmation. Once confirmed, you may call this tool again."* A 2ª chamada executa. Medido no console e numa conversa: o "sim" do contato apagou a atividade. A aprovação protege contra o modelo agir sozinho, **não** contra o cliente pedir: quem não deve apagar não recebe a ferramenta.
