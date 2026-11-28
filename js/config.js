// ⚙️ CONFIGURAÇÃO DO PORTAL
// API_URL: endereço de produção do webhook "API do suporte" (workflow "Suporte | API do portal" no n8n).
//   Só funciona depois que esse workflow for PUBLICADO no n8n.
//   Deixe vazio ("") para usar o MODO DEMONSTRAÇÃO, com dados de exemplo salvos só neste navegador.
// SENHA_DEMO: senha do funcionário apenas no modo demonstração. A senha real fica no n8n (em forma de hash).
window.CONFIG = {
  API_URL: "https://braianjm.app.n8n.cloud/webhook/suporte-api",
  SENHA_DEMO: "acerta2026",
  ATUALIZAR_A_CADA_MS: 20000
};
