// Camada de dados: conversa com o n8n (CONFIG.API_URL) ou, sem URL, com o modo demonstração.
// Todas as chamadas são POST com { acao, ... }. A sessão (funcionário ou cliente) é anexada aqui.
window.Api = (() => {
  const { LS, cpfValido, protocolo } = Util;
  const DEMO = !CONFIG.API_URL;
  const KEY = 'acerta_suporte_demo_v1';
  let sessao = null;

  async function chamar(acao, dados = {}) {
    const corpo = { acao, ...dados };
    if (sessao?.tipo === 'staff') corpo.senha = sessao.senha;
    if (sessao?.tipo === 'cliente') { corpo.cpf = corpo.cpf || sessao.cpf; corpo.nascimento = sessao.nascimento; }
    if (DEMO) return demoApi(corpo);

    let r;
    try {
      r = await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    } catch {
      throw new Error('Sem conexão com o servidor.');
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false) throw new Error(j.erro || `Erro ${r.status}`);
    return j;
  }

  // ---------- modo demonstração (dados só neste navegador) ----------
  function demoLer() {
    let db = JSON.parse(LS.get(KEY) || 'null');
    if (!db) {
      const h = m => new Date(Date.now() - m * 60000).toISOString();
      db = { chamados: [
        { protocolo: 'AC-DEMO-0001', origem: 'chat', status: 'Aberto', prioridade: 'Alta', lida: 'nao', nome: 'Cliente Exemplo Um', cpf: '111.444.777-35', credor: 'Águas da Serra', motivo: 'Cliente pediu atendimento humano', descricao: 'Cliente diz que já pagou a conta de mar/2025 e quer enviar comprovante.', resumo_ia: 'Titularidade confirmada. 2 dívidas vencidas (Águas da Serra). Cliente contesta uma delas, alega pagamento em 10/04/2025.', canal: 'WhatsApp', contato: '(11) 90000-0001', horario: 'Manhã (8h–12h)', aberto_em: h(4), atualizado_em: h(4) },
        { protocolo: 'AC-DEMO-0002', origem: 'chat', status: 'Aberto', prioridade: 'Normal', lida: 'nao', nome: 'Cliente Exemplo Dois', cpf: '529.982.247-25', credor: 'Vale Verde Saneamento', motivo: 'Acordo fechado pelo assistente', descricao: 'Acordo à vista com 10% de desconto. Aguardando envio do boleto.', resumo_ia: 'Dívida de R$ 182,40 → R$ 164,16 à vista (desconto 10%, faixa 31–180 dias).', canal: 'WhatsApp', contato: '(21) 90000-0002', horario: 'Qualquer horário', aberto_em: h(35), atualizado_em: h(35) },
        { protocolo: 'AC-DEMO-0003', origem: 'chat', status: 'Resolvido', prioridade: 'Alta', lida: 'sim', nome: '—', cpf: '', credor: '—', motivo: 'Verificação bloqueada', descricao: '3 tentativas de data de nascimento incorretas para o mesmo CPF.', resumo_ia: 'Possível tentativa de acesso indevido. Nenhum dado revelado.', canal: '—', contato: '—', horario: '', aberto_em: h(300), atualizado_em: h(120) },
        { protocolo: 'AC-DEMO-0004', origem: 'usuario', status: 'Aberto', prioridade: 'Normal', lida: 'nao', nome: 'Cliente Exemplo Três', cpf: '390.533.447-05', credor: 'Águas da Serra', motivo: 'Quero outra condição de pagamento', descricao: 'Consigo pagar no máximo R$ 40 por mês, o assistente ofereceu parcela mínima de R$ 50.', resumo_ia: '', canal: 'Ligação', contato: '(31) 90000-0004', horario: 'Tarde (12h–18h)', aberto_em: h(12), atualizado_em: h(12) },
        { protocolo: 'AC-DEMO-0005', origem: 'usuario', status: 'Em atendimento', prioridade: 'Alta', lida: 'sim', nome: 'Cliente Exemplo Quatro', cpf: '153.509.460-56', credor: 'Vale Verde Saneamento', motivo: 'Não reconheço a dívida', descricao: 'Nunca morei nesse endereço, a matrícula não é minha.', resumo_ia: '', canal: 'E-mail', contato: 'cliente4@exemplo.com', horario: '', aberto_em: h(90), atualizado_em: h(60) }
      ] };
      LS.set(KEY, JSON.stringify(db));
    }
    return db;
  }
  const demoSalvar = db => LS.set(KEY, JSON.stringify(db));

  async function demoApi(b) {
    await new Promise(r => setTimeout(r, 300));
    const db = demoLer();
    const staffOk = b.senha === CONFIG.SENHA_DEMO;
    switch (b.acao) {
      case 'login_staff':
        if (!staffOk) throw new Error('senha');
        return { ok: true };
      case 'login_cliente':
        if (!cpfValido(b.cpf || '')) throw new Error('CPF inválido.');
        if (!b.nascimento) throw new Error('Informe a data de nascimento.');
        return { ok: true, nome: 'Cliente' };
      case 'criar_ticket': {
        const agora = new Date().toISOString();
        const c = {
          protocolo: protocolo(), origem: 'usuario', status: 'Aberto', lida: 'nao',
          prioridade: ['Não reconheço a dívida', 'Já paguei e ainda aparece em aberto', 'Reclamação sobre o atendimento'].includes(b.motivo) ? 'Alta' : 'Normal',
          nome: b.nome || 'Cliente', cpf: b.cpf, credor: b.credor, motivo: b.motivo, descricao: b.descricao, resumo_ia: '',
          canal: b.canal, contato: b.contato, horario: b.horario, aberto_em: agora, atualizado_em: agora
        };
        db.chamados.push(c); demoSalvar(db);
        return { ok: true, protocolo: c.protocolo };
      }
      case 'listar_cliente':
        return { ok: true, itens: db.chamados.filter(c => c.cpf === b.cpf) };
      case 'listar_staff':
        if (!staffOk) throw new Error('senha');
        return { ok: true, itens: db.chamados };
      case 'atualizar': {
        if (!staffOk) throw new Error('senha');
        const c = db.chamados.find(x => x.protocolo === b.protocolo);
        if (!c) throw new Error('Chamado não encontrado.');
        if (b.status) c.status = b.status;
        if (b.lida) c.lida = b.lida;
        c.atualizado_em = new Date().toISOString();
        demoSalvar(db);
        return { ok: true };
      }
    }
    throw new Error('Ação desconhecida.');
  }

  return { DEMO, chamar, setSessao: s => { sessao = s; } };
})();
