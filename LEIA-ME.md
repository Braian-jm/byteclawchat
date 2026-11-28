# Portal de Suporte · Acerta Cobranças

Site estático (HTML, CSS e JavaScript puros) que conversa com o n8n.
Não precisa de build: basta hospedar a pasta em qualquer servidor de arquivos estáticos.

## Estrutura

```
portal_suporte/
├── index.html          Estrutura das telas (login, cliente, equipe)
├── css/estilos.css     Visual
├── js/config.js        ⚙️ Endereço da API do n8n e opções
├── js/utils.js         Máscaras, validação de CPF, datas, avisos
├── js/api.js           Chamadas ao n8n (ou modo demonstração)
└── js/app.js           Comportamento das telas
(a senha da equipe fica fora desta pasta, em ../SENHA_EQUIPE.txt, para não ser publicada)
```

Os scripts são carregados nesta ordem: `config.js` → `utils.js` → `api.js` → `app.js`.

## Como o sistema funciona

```
Chat do site ─┐                                   ┌─> tabela atendimentos (escolhas)
WhatsApp ─────┼─> My workflow (agente) ─> Suporte | Registrar no suporte ─┤
  (futuro)    │                                   └─> tabela chamados ──┐
              │                                                          │
Portal (este site) ─> Suporte | API do portal ─> tabelas clientes e chamados
```

| Peça no n8n | Para que serve |
|---|---|
| **My workflow** | Chat de cobrança. Verifica a identidade, mostra as condições, registra a escolha e abre chamados. |
| **Suporte \| Registrar no suporte** | Sub-workflow. Grava a escolha em `atendimentos` e abre o chamado em `chamados`, sem duplicar. Usado pelo chat e, no futuro, pelo WhatsApp. |
| **Suporte \| API do portal** | API do site. Endereço: `/webhook/suporte-api` (POST). |
| Tabela **chamados** | Tudo o que a equipe vê no portal: chamados abertos por clientes (`origem = usuario`) e avisos do chat (`origem = chat`). |

### Quando o chat abre chamado sozinho
- Escolha registrada (acordo à vista ou parcelado, recusa, contestação), com os valores calculados pelo fluxo.
- Pedido de atendimento humano, "já paguei", condição fora da política, reclamação ou caso não resolvido.
- Três datas de nascimento erradas (verificação bloqueada).

### Ações da API (`POST`, corpo JSON com `acao`)
| Ação | Quem | Campos |
|---|---|---|
| `login_staff`, `listar_staff`, `atualizar` | Equipe | `senha` (+ `protocolo`, `status`, `lida` em `atualizar`) |
| `login_cliente`, `listar_cliente`, `criar_ticket` | Cliente | `cpf`, `nascimento` (AAAA-MM-DD) (+ campos do chamado) |

## Colocar no ar
1. No n8n, **publique** o workflow *Suporte | API do portal*. Sem isso o site mostra erro ao entrar.
2. Em `js/config.js`, confira `API_URL`. Para testar sem n8n, deixe `API_URL: ""` (modo demonstração).
3. Hospede a pasta. Depois troque, no nó **API do suporte**, a opção *Allowed Origins* de `*` para o endereço do site.

### Trocar a senha da equipe
A senha fica no n8n só como hash SHA-256 (nó **Validar pedido**, constante `HASH_SENHA_EQUIPE`). Para gerar o hash de uma nova senha no PowerShell:

```powershell
$s='NOVA_SENHA'; -join ([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($s)) | % { $_.ToString('x2') })
```

## Levar para o WhatsApp
O chat já tem o nó **Entrada** com um formato único: `sessionId`, `chatInput`, `canal` e `contato`.
1. Adicione o gatilho do WhatsApp (oficial da Meta ou de um provedor) ao My workflow.
2. Ligue-o ao nó **Entrada**, preenchendo `sessionId` e `contato` com o número, `chatInput` com o texto e `canal` com `WhatsApp`.
3. No fim do fluxo, envie a resposta do agente (e a do nó **Responder encerrado**) pelo nó de envio do WhatsApp quando `canal` for `WhatsApp`.

Os chamados criados por essa conversa já chegam ao portal com o número de contato.

## Cuidados antes de usar com clientes reais
- O login do cliente usa só CPF e data de nascimento, sem limite de tentativas. Adicione um bloqueio por tentativas na API antes de publicar.
- A senha da equipe fica salva na sessão do navegador enquanto a aba está aberta.
- Os dados de cobrança são pessoais (LGPD): restrinja quem acessa o n8n e o portal.
