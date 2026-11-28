// Telas do portal: login, área do cliente e central da equipe.
(() => {
  const { $, $$, SS, esc, maskCPF, maskTel, cpfValido, mascaraCPF, quando, toast, statusChip } = Util;
  const api = Api.chamar;

  let sessao = JSON.parse(SS.get('acerta_sessao') || 'null');
  Api.setSessao(sessao);
  let itens = [];
  let abaStaff = 'chat';
  let vistos = new Set();
  let timer = null;

  function definirSessao(s) {
    sessao = s;
    Api.setSessao(s);
    if (s) SS.set('acerta_sessao', JSON.stringify(s)); else SS.del('acerta_sessao');
  }

  // ---------- navegação ----------
  function mostrar(view) {
    ['login', 'cliente', 'staff'].forEach(v => $('#v-' + v).hidden = v !== view);
    $('#who').hidden = view === 'login';
    clearInterval(timer);
    if (view === 'cliente') {
      $('#who-name').textContent = sessao.nome;
      $('#who-role').textContent = 'Cliente';
      $('#c-ola').textContent = `Olá, ${sessao.nome.split(' ')[0]}!`;
      carregarCliente();
    }
    if (view === 'staff') {
      $('#who-name').textContent = sessao.nome;
      $('#who-role').textContent = 'Funcionário';
      carregarStaff(true);
      timer = setInterval(() => carregarStaff(false), CONFIG.ATUALIZAR_A_CADA_MS);
    }
  }
  $('#demo-bar').hidden = !Api.DEMO;
  $('#staff-hint').textContent = Api.DEMO ? `Demonstração: a senha é “${CONFIG.SENHA_DEMO}”.` : 'Use a senha da equipe definida no n8n.';
  $('#sair').onclick = () => { definirSessao(null); mostrar('login'); };

  // ---------- login ----------
  $$('[data-login]').forEach(b => b.onclick = () => {
    $$('[data-login]').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#f-cliente').hidden = b.dataset.login !== 'cliente';
    $('#f-staff').hidden = b.dataset.login !== 'staff';
    $('#login-alert').hidden = true;
  });
  $('#l-cpf').oninput = e => e.target.value = maskCPF(e.target.value);
  $('#l-nasc').max = new Date().toISOString().slice(0, 10);
  const loginErro = m => { $('#login-alert').textContent = m; $('#login-alert').hidden = false; };

  $('#f-cliente').onsubmit = async e => {
    e.preventDefault(); $('#login-alert').hidden = true;
    const cpf = $('#l-cpf').value, nascimento = $('#l-nasc').value;
    if (!cpfValido(cpf)) return loginErro('CPF inválido. Confira os números.');
    if (!nascimento) return loginErro('Informe sua data de nascimento.');
    const btn = e.submitter; btn.disabled = true;
    try {
      const r = await api('login_cliente', { cpf, nascimento });
      definirSessao({ tipo: 'cliente', cpf, nascimento, nome: r.nome || 'Cliente' });
      mostrar('cliente');
    } catch (err) {
      loginErro(err.message === 'nao_confere' ? 'CPF ou data de nascimento não conferem.' : err.message);
    } finally { btn.disabled = false; }
  };

  $('#f-staff').onsubmit = async e => {
    e.preventDefault(); $('#login-alert').hidden = true;
    const nome = $('#s-nome').value.trim(), senha = $('#s-senha').value;
    if (!nome) return loginErro('Informe seu nome.');
    if (!senha) return loginErro('Informe a senha.');
    const btn = e.submitter; btn.disabled = true;
    try {
      Api.setSessao({ tipo: 'staff', nome, senha });
      await api('login_staff');
      definirSessao({ tipo: 'staff', nome, senha });
      mostrar('staff');
    } catch (err) {
      definirSessao(null);
      loginErro(err.message === 'senha' ? 'Senha incorreta.' : err.message);
    } finally { btn.disabled = false; }
  };

  // ---------- cliente ----------
  $$('[data-ctab]').forEach(b => b.onclick = () => {
    $$('[data-ctab]').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#ct-novo').hidden = b.dataset.ctab !== 'novo';
    $('#ct-meus').hidden = b.dataset.ctab !== 'meus';
    if (b.dataset.ctab === 'meus') carregarCliente();
  });
  const f = $('#f-ticket');
  const canal = () => f.canal.value;
  $('#t-contato').oninput = e => { if (canal() !== 'E-mail') e.target.value = maskTel(e.target.value); };
  $$('input[name=canal]').forEach(r => r.onchange = () => {
    const c = $('#t-contato'); c.value = '';
    if (canal() === 'E-mail') { $('#t-contato-label').textContent = 'E-mail *'; c.type = 'email'; c.placeholder = 'voce@email.com'; }
    else { $('#t-contato-label').textContent = canal() === 'WhatsApp' ? 'Número de WhatsApp *' : 'Telefone *'; c.type = 'text'; c.placeholder = '(00) 00000-0000'; }
  });

  f.onsubmit = async e => {
    e.preventDefault(); $('#c-alert').hidden = true;
    const contato = $('#t-contato').value.trim();
    const erro = !f.credor.value ? 'Escolha o credor.'
      : !$('#t-motivo').value ? 'Selecione o motivo.'
      : $('#t-desc').value.trim().length < 10 ? 'Descreva o problema (mín. 10 caracteres).'
      : (canal() === 'E-mail' ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contato) : contato.replace(/\D/g, '').length < 10) ? 'Contato inválido. Inclua o DDD.'
      : !$('#t-lgpd').checked ? 'É preciso autorizar o uso dos dados.' : '';
    $('#t-err').textContent = erro;
    if (erro) return;
    const btn = $('#t-enviar'); btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const r = await api('criar_ticket', {
        nome: sessao.nome, credor: f.credor.value, motivo: $('#t-motivo').value,
        descricao: $('#t-desc').value.trim(), canal: canal(), contato, horario: $('#t-horario').value
      });
      $('#c-proto').textContent = r.protocolo;
      $('#c-done-msg').textContent = `Vamos falar com você por ${canal().toLowerCase()} em até 1 dia útil.`;
      $('#c-form-area').hidden = true; $('#c-done').hidden = false; f.reset(); carregarCliente();
    } catch (err) {
      $('#c-alert').textContent = err.message && !/^Erro \d/.test(err.message) ? err.message : 'Não conseguimos enviar agora. Tente de novo em instantes.';
      $('#c-alert').hidden = false;
    } finally { btn.disabled = false; btn.textContent = 'Enviar chamado'; }
  };
  $('#c-novo').onclick = () => { $('#c-form-area').hidden = false; $('#c-done').hidden = true; };
  $('#c-refresh').onclick = () => carregarCliente();

  async function carregarCliente() {
    try {
      const r = await api('listar_cliente');
      const lista = (r.itens || []).filter(c => c.protocolo).sort((a, b) => String(b.aberto_em).localeCompare(String(a.aberto_em)));
      $('#c-count').textContent = lista.length; $('#c-count').classList.toggle('zero', !lista.length);
      $('#c-updated').textContent = `Atualizado ${quando(new Date().toISOString())}`;
      $('#c-list').innerHTML = lista.length ? lista.map(c => `
        <div class="item" style="cursor:default"><span></span><div>
          <h3>${esc(c.motivo)}</h3><p>${esc(c.descricao)}</p>
          <div class="meta">${statusChip(c.status)}<span class="chip neutral">${esc(c.protocolo)}</span><span class="chip neutral">${esc(c.credor)}</span></div>
        </div><span class="when">${quando(c.aberto_em)}</span></div>`).join('')
        : '<div class="empty">Você ainda não abriu nenhum chamado.</div>';
    } catch (err) {
      $('#c-list').innerHTML = `<div class="empty">Não foi possível carregar seus chamados. (${esc(err.message)})</div>`;
    }
  }

  // ---------- funcionário ----------
  $$('[data-stab]').forEach(b => b.onclick = () => {
    $$('[data-stab]').forEach(x => x.setAttribute('aria-selected', x === b));
    abaStaff = b.dataset.stab; renderStaff();
  });
  ['#f-status', '#f-credor', '#f-lida'].forEach(s => $(s).onchange = renderStaff);
  $('#s-refresh').onclick = () => carregarStaff(false);

  async function carregarStaff(primeira) {
    try {
      const r = await api('listar_staff');
      const novos = (r.itens || []).filter(c => c.protocolo);
      if (!primeira) {
        const chegaram = novos.filter(c => !vistos.has(c.protocolo));
        if (chegaram.length) toast(`🔔 ${chegaram.length} nova(s) notificação(ões)`);
      }
      vistos = new Set(novos.map(c => c.protocolo));
      itens = novos; renderStaff();
      $('#s-updated').textContent = `Atualizado ${quando(new Date().toISOString())}`;
    } catch (err) {
      if (/sess|senha/i.test(err.message)) { toast('Sessão expirada. Entre de novo.'); $('#sair').click(); return; }
      $('#s-list').innerHTML = `<div class="empty">Não foi possível carregar. (${esc(err.message)})</div>`;
    }
  }

  function renderStaff() {
    for (const o of ['chat', 'usuario']) {
      const n = itens.filter(c => c.origem === o && c.lida !== 'sim').length;
      $('#b-' + o).textContent = n; $('#b-' + o).classList.toggle('zero', !n);
    }
    const st = $('#f-status').value, cr = $('#f-credor').value, li = $('#f-lida').value;
    const lista = itens
      .filter(c => c.origem === abaStaff && (!st || c.status === st) && (!cr || c.credor === cr) && (!li || c.lida !== 'sim'))
      .sort((a, b) => (a.lida === 'sim') - (b.lida === 'sim') || String(b.aberto_em).localeCompare(String(a.aberto_em)));
    $('#s-list').innerHTML = lista.length ? lista.map(c => `
      <div class="item ${c.lida === 'sim' ? '' : 'unread'}" tabindex="0" data-p="${esc(c.protocolo)}">
        <span class="dot"></span>
        <div><h3>${esc(c.motivo)} · ${esc(c.nome)}</h3><p>${esc(c.resumo_ia || c.descricao)}</p>
          <div class="meta">${statusChip(c.status)}${c.prioridade === 'Alta' ? '<span class="chip Alta">Prioridade alta</span>' : ''}<span class="chip neutral">${esc(c.credor)}</span><span class="chip neutral">${esc(c.protocolo)}</span></div>
        </div><span class="when">${quando(c.aberto_em)}</span>
      </div>`).join('')
      : `<div class="empty">Nada por aqui${st || cr || li ? ' com esses filtros' : ''}.</div>`;
    $$('#s-list .item').forEach(el => {
      el.onclick = () => abrir(el.dataset.p);
      el.onkeydown = e => { if (e.key === 'Enter') abrir(el.dataset.p); };
    });
  }

  function abrir(p) {
    const c = itens.find(x => x.protocolo === p);
    if (!c) return;
    $('#drawer').innerHTML = `
      <div class="toolbar"><h2>${esc(c.motivo)}</h2><button class="btn ghost sm" id="d-fechar">Fechar</button></div>
      <div class="meta">${statusChip(c.status)}${c.prioridade === 'Alta' ? '<span class="chip Alta">Prioridade alta</span>' : ''}<span class="chip neutral">${c.origem === 'chat' ? '🤖 Chat automático' : '👤 Cliente'}</span></div>
      <dl>
        <dt>Protocolo</dt><dd>${esc(c.protocolo)}</dd>
        <dt>Cliente</dt><dd>${esc(c.nome)}</dd>
        <dt>CPF</dt><dd>${esc(mascaraCPF(c.cpf))}</dd>
        <dt>Credor</dt><dd>${esc(c.credor)}</dd>
        <dt>Contato</dt><dd>${esc(c.canal)} · ${esc(c.contato)}</dd>
        <dt>Melhor horário</dt><dd>${esc(c.horario || '—')}</dd>
        <dt>Aberto em</dt><dd>${c.aberto_em ? new Date(c.aberto_em).toLocaleString('pt-BR') : '—'}</dd>
      </dl>
      ${c.resumo_ia ? `<label>Resumo do assistente</label><div class="box">${esc(c.resumo_ia)}</div>` : ''}
      <label>Descrição</label><div class="box">${esc(c.descricao)}</div>
      <div class="actions">
        <select id="d-status" aria-label="Status">${['Aberto', 'Em atendimento', 'Resolvido'].map(s => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <button class="btn" id="d-salvar">Salvar status</button>
      </div>`;
    $('#overlay').hidden = false; $('#d-fechar').focus();
    $('#d-fechar').onclick = fechar;
    $('#d-salvar').onclick = async () => {
      const status = $('#d-status').value;
      try {
        await api('atualizar', { protocolo: p, status, lida: 'sim' });
        c.status = status; toast('Status atualizado.'); fechar(); renderStaff();
      } catch (err) { toast('Não foi possível salvar: ' + err.message); }
    };
    if (c.lida !== 'sim') {
      c.lida = 'sim'; renderStaff();
      api('atualizar', { protocolo: p, lida: 'sim', status: c.status }).catch(() => {});
    }
  }
  const fechar = () => { $('#overlay').hidden = true; };
  $('#overlay').onclick = e => { if (e.target.id === 'overlay') fechar(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });

  // ---------- início ----------
  mostrar(sessao ? sessao.tipo : 'login');
})();
