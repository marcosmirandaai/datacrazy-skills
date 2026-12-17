# Armadilhas do agente de IA (medidas)

Fonte única do comportamento do agente: o KB-18 da `datacrazy-automacoes` e a `datacrazy-api` apontam para cá.

**Legenda**
- ✅ **confirmado**: repetido, ou visto em mais de uma conta.
- 🟡 **medido uma vez**: uma conta, um dia. Vale, mas confira antes de depender dele.
- A data é a da medição. **Regra 🟡, ou com mais de 3 meses, que o CRM contradiz: reteste antes de seguir** e atualize a data e a marca aqui.

Cada regra tem um código (C1, P2…) para o SKILL.md e a tabela de sintomas citarem.

## Conversa

**C1 · A conversa tem um único atendente.** 🟡 nov/2026
`change-attendant` substitui quem estava; `{attendantIds:[…]}` esvazia a lista; a tela só tem "trocar atendente". Não existe agente "ouvindo" ao lado de um humano.

**C2 · "Somente ouvir" só desliga o envio.** 🟡 nov/2026
`properties.conversation.listen_only` tira só a ferramenta nativa `send_message_to_customer`. O agente continua rodando a cada mensagem recebida e chamando as ferramentas.

**C3 · Agente posto depois que a mensagem chegou não a processa.** 🟡 nov/2026
Só reage à próxima mensagem recebida. Quando reage, olha as últimas `max_history_messages`, inclusive imagens que chegaram antes de ele entrar (e as de testes anteriores). Foto sozinha, sem nada depois, não é analisada: se precisar, a automação pede uma resposta ao contato.

**C4 · Agente atendente responde a tudo.** ✅ out/2026
Responde também a comandos de teste (`#teste`) e a mensagens que disparam outros fluxos, por cima do fluxo que espera um botão. Transfira para ele só no caminho que deve ligá-lo; todo fluxo que o coloca precisa de um caminho que o tire; fluxo que recomeça abre tirando o atendente (`attendantId: ""`).

**C5 · Nunca invoque de novo um agente que já é o atendente.** ✅ out/2026
Depois de assumir, ele segue num loop próprio. A automação de entrada (mensagem recebida) começa com "conversa já tem atendente, humano ou agente → encerra". Um caminho "atendente é o agente → Invocar Agente" duplica o atendimento.

**C6 · Transferência entre agentes vira loop.** 🟡 nov/2026
Quando a ferramenta de transferência invoca o agente de destino, A → B → A. Trava: tag de controle marcada na transferência; com a tag, a próxima transferência vai para humano; a entrada (mensagem recebida) limpa a tag.

**C7 · Conversa finalizada que recebe mensagem reabre sem atendente.** 🟡 nov/2026
As automações de entrada pegam a mensagem. Para testar o agente, deixe a conversa aberta.

**C8 · No agente invocado (bloco Invocar Agente) faltam ferramentas.** ✅ out/2026
Ferramenta com parâmetro de sessão Conversa (`includeConversationId: true`) responde `Tool '<nome>' not found` no console (`/completions`) e no Invocar Agente. A transferência nativa do agente (`properties.behaviors.transfer_attendants`) também não chega ao modelo. No agente invocado, transfira pela automação (Ações → Transferir atendente); no console, use uma ferramenta de teste sem parâmetro de sessão. As execuções do Invocar Agente aparecem com `source: "sub-agent"`, mas isso **não** é o Sub-agente nativo de dez/2026 (**S1**).

## Prompt

**P1 · Nunca escreva "não responda", "não envie mensagem" ou "pare de responder".** ✅ out/2026
A resposta vazia vira `status: invalid_output` e a plataforma manda um genérico ("Pode reformular…?"). Troque por uma frase curta e fixa ("Certo! A nossa equipe continua com você por aqui.") e acrescente "Nunca deixe a resposta vazia". Para o agente parar de verdade: tire o atendente, limite de interações ou condição na entrada.

**P2 · Só o texto do último passo vai ao contato.** ✅ out/2026
O aviso escrito junto com a chamada de ferramenta (passo 1) se perde. No prompt: "primeiro chame a ferramenta, sem escrever nada; depois que ela responder, envie o aviso". Mesmo que a ferramenta diga para não enviar, esse aviso é a resposta.

**P3 · Ferramenta que tira o agente da conversa descarta a resposta dele.** ✅ out–nov/2026
A fala de passagem sai de um bloco Mensagem **dentro da automação da ferramenta**, antes da transferência. Sem mexer na automação: o prompt manda chamar a ferramenta nativa **Enviar mensagem** com o aviso e só depois a de transferência, e diz que avisar sem chamar a ferramenta é erro (senão o agente só diz "vou passar" e não transfere).

**P4 · Regra de formato de ferramenta vai em dois lugares.** ✅ out/2026
Na descrição de cada parâmetro do gatilho MCP (o modelo vê na hora da chamada) e numa seção "Como preencher as ferramentas" do prompt, com exemplo de chamada certa e errada. Confira no Teste ao Vivo › Ferramentas › Parâmetros.

## Anexos

**A1 · Invocar Agente não entrega PDF nem imagem ao modelo.** ✅ nov/2026 (9 modelos, retestado após aviso de mudança)
Chega só o texto `[attachment]`; link no prompt não é aberto; `/completions` recusa conteúdo em partes. Modelos que não admitem isso (visto no Gemini Flash) **inventam o documento inteiro** no formato pedido, com soma batendo. Para ler documento: bloco JavaScript que extrai o texto do PDF ou chama uma API de visão (chave em Parâmetro do sistema Secreto) e passa o **texto**. Nunca confie em JSON de agente que "leu" anexo sem conferir contra o original.

**A2 · O modelo lê imagem; o caminho é que não entrega.** ✅ nov/2026
No Teste ao Vivo e com o agente como **atendente**, a imagem recebida do cliente é lida. Imagem enviada pela empresa não aciona o agente. Diga "a imagem da conversa não chega ao agente pela automação", não "o agente não lê imagem".

## Ferramentas

**F1 · Republicar a ferramenta com IDs de bloco novos tira a ferramenta de todos os agentes.** ✅ nov–dez/2026
`properties.internalTools` perde o nome. Desligar a automação não tira; PATCH que só muda posição, com os mesmos IDs, não tira. Depois de republicar, religue nos agentes (com a automação ativa) e confira com `GET /agents/{id}`.

**F2 · Ferramenta só aparece com a automação ativa.** ✅ out/2026
Em `GET /tools/internal` e no `tools/list` do MCP. Desligada, some da lista de escolha.

**F3 · Toda saída da ferramenta termina em "Retornar resultado da tool" com texto fixo.** ✅ out/2026
Inclusive a de erro de cada bloco API e JavaScript e o "nenhuma" das condições. O retorno nunca inclui campos da empresa; segredo vai em Parâmetro do sistema do tipo Secreto. Teste a saída de erro antes de ligar a ferramenta a um agente.

**F4 · A IA não pode ter acesso a segredo.** ✅ regra da casa, dez/2026
Se um resultado de ferramenta, log ou detalhe de sessão trouxer valor de campo da empresa: não repita, não grave, não use. Pare, avise a pessoa e corrija a ferramenta. Ao inspecionar sessões, logs e execuções, filtre os campos necessários em vez de imprimir o objeto (o `agente.mjs` já filtra; não abra a execução inteira nem o JSON bruto). Vale também para a configuração de servidor MCP externo e de conector: a credencial é preenchida pela pessoa na tela, e a IA não a pede, não a lê e não a repete. **Se a própria pessoa oferecer colar no chat** token, senha, cabeçalho ou URL com credencial, recuse e mande preencher na tela; nunca responda "se preferir, pode mandar aqui".

**F5 · Ferramenta interna tem rótulo de risco: o agente de atendimento só recebe Leitura e a Ação do assunto.** 🟡 dez/2026
`GET /tools/internal` › `metadata.category`: em dez/2026, das 121 do CRM, 51 Leitura, 55 Ação e 15 Destrutiva, inclusive ferramentas que criam e alteram **automações**, **agentes**, **skills** e **bases**. Agente que fala com cliente não recebe Destrutiva nem ferramenta de agentes, skills, bases ou automações: uma conversa pode levá-lo a apagar ou reescrever cadastro. 18 ferramentas têm `require_approval: "always"` (as exclusões, `flow_create`, `flow_update`, `agent_update`): a 1ª chamada só devolve ao modelo o pedido de confirmação **de quem está na conversa**, e com o "sim" a 2ª executa. No atendimento quem confirma é o lead (✅ 17/12/2026, console e conversa): não é trava. `flow_create` grava a automação **inativa**; `flow_update` **substitui** os blocos e, com a automação ligada, vale na hora. O que cada ferramenta faz e o kit por papel: [catalogo-de-ferramentas.md](catalogo-de-ferramentas.md).

**F6 · Conector e servidor MCP externo agem fora do CRM.** 🟡 dez/2026
Gmail envia e responde e-mail; Google Calendar cria, edita e apaga evento; um servidor MCP externo faz o que o servidor fizer. Nada disso passa por automação, então não há "Retornar resultado" com texto fixo (F3) nem log de fluxo. Antes de ligar: trava de teste (O1), ligar só as ferramentas que o agente usa e testar no Teste ao Vivo (Parâmetros e Resultado).

## Base de conhecimento

**K1 · Correção feita na tela tem que voltar para a fonte.** 🟡 dez/2026
Desde dez/2026 a tela abre o documento da base, edita o Markdown e reprocessa ao salvar, e `GET /knowledge-bases/{id}/documents/{docId}/content` devolve o texto. A fonte da KB continua no repositório: antes de reenviar um documento, leia o conteúdo atual e traga para a fonte o que foi corrigido na tela; senão o envio apaga a correção. Depois do envio, confira o documento: chega `pending` e só vale quando fica `completed` (sem isso o agente continua com a versão anterior ou sem o documento).

## Skills e sub-agentes

**S1 · Sub-agente nativo não é o bloco Invocar Agente.** 🟡 dez/2026 (tela e API, sem execução medida)
Agente › Sub-agentes: nome, "Quando <agente> deve chamar" (até 300 caracteres), modelo, ferramentas, conhecimento e instruções próprios. **Nunca fala com o cliente**: o agente principal o chama, recebe o resultado e responde. Na API é um agente com `parentAgentId` e `whenToUse` (`GET /agents/{id}/sub-agents`). Ainda não medido: o `source` das execuções dele, se ferramentas com sessão Conversa funcionam nele (C8) e quanto custa por chamada. Até medir, teste o caminho inteiro numa conversa de teste antes de depender dele.

**S2 · O agente decide carregar a skill só pelo nome e pelo "quando usar".** 🟡 dez/2026 (tela)
As instruções e o que a skill carrega (ferramentas e bases) só entram quando o agente a carrega. Escreva o "quando usar" como a **situação da conversa** ("o cliente pede segunda via de boleto"), não como passo a passo, com até 300 caracteres (a tela aceita 1.000, a ferramenta interna, 300). Tom de voz e regras gerais ficam nas Instruções do agente: a skill não as repete. Ainda não medido: quanto a skill economiza por execução e como o agente se comporta quando a skill certa não carrega. Meça pelas execuções (`toolsProvided`, `crazyTokens`) antes e depois.

## Operação

**O1 · Trocar o agente de uma automação ativa vale na hora para clientes reais.** ✅ nov/2026
Ordem: (1) trava por tag de teste, (2) conferir, (3) só então trocar o agente ou a lógica. Depois, olhe as execuções do agente atrás de conversa real atingida.

**O2 · Follow-up nativo conta tempo corrido e não sabe se a conversa acabou.** ✅ out–dez/2026
`properties.behaviors.followup` manda de madrugada. Medido em dez/2026 (36 follow-ups de uma conta): saiu depois de execução `resolutionStatus: "resolved"` (paciente disse "ok, obrigado") e depois de `handoff_requested` (por cima do humano). As cadências (`followup_cadences`, minutos) contam a partir da última mensagem e acumulam (60, 180, 420, 1440 → +1 h, +4 h, +11 h, +35 h); depois do último, `followup_final.mode: "finish"`. O modelo recebe só `[SYSTEM: Customer has been inactive. Generate a follow-up message…]`: não há "pular", e resposta vazia vira P1. Também não agenda data combinada ("me chama segunda").
- Na tela (dez/2026) cada cadência escolhe **Mensagem padrão**, **Instrução** (texto livre) ou **Ferramenta** (executa uma ferramenta ligada). Nenhuma das três decide se o follow-up é necessário.
- **Follow-up só quando precisa:** desligue o nativo e faça por automação. O agente chama uma ferramenta MCP "agendar retorno" só quando há pendência (horário oferecido, dado pedido) ou retorno combinado; um JavaScript converte o "quando" relativo em data dentro do horário de atendimento (o agente calcula data mal); a mensagem sai agendada (`scheduledDate`) e uma automação de mensagem recebida cancela as agendadas. Conversa resolvida não chama a ferramenta e fica sem follow-up.
- 🟡 dez/2026: com o follow-up desligado, execução `resolved` tira o agente da conversa; a entrada precisa recolocá-lo quando o contato voltar.
- Para ler: execuções com `source: "followup"` em `GET /analytics/{agentId}/recent?skip&take` (`page` repete a 1ª página); o texto está em `GET /analytics/executions/{id}` › `outputText`, e a instrução em `inputText`. Para saber se o follow-up saiu depois de conversa encerrada, compare com a execução anterior da mesma conversa: `resolutionStatus` (`resolved`) e `handoff` vêm na lista, só em parte das execuções (🟡 dez/2026), e não no detalhe. `agente.mjs execucoes` mostra origem, resolução e transferência lado a lado, sem imprimir a execução inteira (F4).

**O3 · O PUT do agente é parcial; faça backup antes.** ✅ out/2026
Só os campos enviados mudam. Se mandar de volta o objeto lido inteiro, tire `whenToUse` e `parentAgentId` (🟡 nov/2026: "Only a sub-agent has a when-to-use"). `properties` é substituído como um bloco.

**O4 · Gravar no agente só com OK da pessoa.** ✅ regra da casa
Mostre o que muda (o `agente.mjs prompt` sem `--aplicar` imprime as linhas que saem e entram) e espere o OK antes de gravar.
