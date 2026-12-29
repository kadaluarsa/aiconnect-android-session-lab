import { AiConnect } from '@tensorpass/aiconnect';
import { returnLink } from './return-link.js';
import './style.css';

const el = id => document.getElementById(id);
const client = new AiConnect({ siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY || undefined });
const labels = {
  checking: 'Checking wallet…', noWallet: 'No wallet connection', disconnected: 'Not connected',
  connecting: 'Waiting for approval…', signingIn: 'Signing in…', connected: 'Connected in this browser',
  error: 'Connection not established'
};
const prompt = 'Reply with a short sentence explaining why a browser callback is not proof of native authorization.';
let active = null;
let busy = false;

function endRequest(message) {
  const request = active;
  active = null;
  if (request) request.controller.abort();
  el('response').textContent = message;
}
function render(state = client.state) {
  if (active && (state.status !== 'connected' || state.session !== active.session)) {
    endRequest('Connection changed. Request canceled; no answer is trusted.');
  }
  const route = client.walletRoute;
  const connected = state.status === 'connected';
  el('status').textContent = labels[state.status] ?? 'Connection unknown';
  el('status').dataset.state = state.status;
  el('detail').textContent = connected
    ? state.providerName + (state.model ? ' · ' + state.model : '') + ' · ' + (state.account ?? client.walletHost ?? 'browser')
    : state.status === 'error' ? 'Approval did not complete. You can retry or return.'
    : state.status === 'noWallet' ? 'Open a supported wallet or use the TensorPass Android handover.'
    : 'The Android host does not receive authorization from this page.';
  el('connect').hidden = !(state.status === 'disconnected' || (state.status === 'error' && client.walletHost));
  const handover = (state.status === 'noWallet' || (state.status === 'error' && !client.walletHost)) && route.kind === 'androidApp';
  el('handover').hidden = !handover;
  el('handover').disabled = busy || client.localAccess === 'denied';
  if (handover && client.localAccess === 'denied') {
    el('detail').textContent = 'Loopback access is blocked. In Chrome, allow Apps on device in Site controls, then retry.';
  }
  const install = (state.status === 'noWallet' || (state.status === 'error' && !client.walletHost)) && route.kind !== 'androidApp';
  el('install').hidden = !install;
  if (install) el('install').href = route.url ?? route.appUrl ?? client.installUrl;
  el('connect').disabled = busy;
  el('disconnect').hidden = !connected;
  el('disconnect').disabled = busy;
  el('chat').disabled = !connected || busy || !!active;
  el('cancel').hidden = !active;
}
async function action(fn) {
  if (busy) return;
  busy = true;
  el('notice').textContent = '';
  render();
  try { await fn(); }
  catch { el('notice').textContent = 'Wallet action failed. Recheck the browser before trying again.'; }
  finally { busy = false; render(); }
}
el('connect').onclick = () => action(() => client.connect());
el('handover').onclick = () => action(() => client.handOverToApp());
el('disconnect').onclick = () => action(async () => {
  endRequest(''); // cancel before asking wallet to disconnect
  await client.disconnect();
});
el('refresh').onclick = () => location.reload();
el('cancel').onclick = () => { endRequest('Request canceled. No automatic retry.'); render(); };
el('chat').onclick = async () => {
  if (client.state.status !== 'connected' || active || busy) return;
  const request = { controller: new AbortController(), session: client.state.session };
  active = request;
  el('response').textContent = 'Waiting for answer…';
  render();
  try {
    const result = await request.session.chat({
      messages: [{ role: 'user', content: prompt }],
      signal: request.controller.signal,
      onText: delta => {
        if (active !== request || client.state.status !== 'connected' || client.state.session !== request.session) return;
        if (el('response').textContent === 'Waiting for answer…') el('response').textContent = '';
        el('response').textContent += delta;
      }
    });
    if (active === request && client.state.status === 'connected' && client.state.session === request.session) {
      el('response').textContent = typeof result.message.content === 'string' ? result.message.content : 'Answer received.';
    }
  } catch {
    if (active === request) el('response').textContent = 'Request failed or was interrupted. Retry only by clicking Send.';
  } finally {
    if (active === request) active = null;
    render();
  }
};

const href = returnLink(location.href);
el('return').hidden = !href;
if (href) el('return').href = href;
el('return-detail').textContent = href
  ? 'You can return whether you approved, declined, or canceled. The host will record only that you returned.'
  : 'No valid host attempt was supplied. Close this tab or switch apps manually.';
client.subscribe(render);
client.onLocalAccessChange(() => render());
render();
