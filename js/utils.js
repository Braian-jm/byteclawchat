// Funções utilitárias compartilhadas (máscaras, validação, datas, avisos e armazenamento do navegador).
window.Util = (() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  // Armazenamento que continua funcionando se o navegador bloquear localStorage/sessionStorage
  const mem = {};
  const store = (area) => ({
    get: k => { try { return window[area].getItem(k); } catch { return mem[area + k] ?? null; } },
    set: (k, v) => { try { window[area].setItem(k, v); } catch { mem[area + k] = v; } },
    del: k => { try { window[area].removeItem(k); } catch { delete mem[area + k]; } }
  });
  const LS = store('localStorage');
  const SS = store('sessionStorage');

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');

  const maskCPF = v => v.replace(/\D/g, '').slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');

  const maskTel = v => {
    const d = v.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };

  function cpfValido(c) {
    const d = c.replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    for (let t = 9; t < 11; t++) {
      let s = 0;
      for (let i = 0; i < t; i++) s += d[i] * (t + 1 - i);
      if (((s * 10) % 11) % 10 != d[t]) return false;
    }
    return true;
  }

  const mascaraCPF = c => c ? `***.${String(c).slice(4, 7)}.***-${String(c).slice(-2)}` : '—';

  function quando(iso) {
    if (!iso) return '';
    const d = new Date(iso), s = (Date.now() - d) / 1000;
    if (s < 60) return 'agora';
    if (s < 3600) return `há ${Math.floor(s / 60)} min`;
    if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  const protocolo = () => {
    const d = new Date();
    return `AC-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
  };

  const statusChip = s => `<span class="chip ${esc(String(s).split(' ')[0])}">${esc(s)}</span>`;

  return { $, $$, LS, SS, esc, pad, maskCPF, maskTel, cpfValido, mascaraCPF, quando, toast, protocolo, statusChip };
})();
