// Test double for the documented WalletProvider boundary. Actual SDK is loaded by the page.
// No wallet, provider, cryptographic transport, Android or external network is simulated as real.
export async function injectWallet(page, options = {}) {
  await page.addInitScript(({ approval, holdChat, initiallyConnected }) => {
    const listeners = new Set();
    const calls = [];
    let releaseChat;
    let connected = localStorage.getItem('fixture-connected') === 'yes' || initiallyConnected;
    const link = () => connected ? { connected: true, providerName: 'Fixture Wallet', model: 'fixture-model' } : { connected: false };
    const set = value => {
      connected = value;
      localStorage.setItem('fixture-connected', value ? 'yes' : 'no');
      for (const listener of listeners) listener(link());
    };
    window.fixture = { calls, revoke: () => set(false), approve: () => set(true), release: () => releaseChat?.(), };
    window.aiwallet = {
      isAIWallet: true,
      host: 'extension',
      onLink(listener) { listeners.add(listener); return () => listeners.delete(listener); },
      async request(method, params, event, signal) {
        calls.push(method);
        if (method === 'status') return link();
        if (method === 'connect') {
          if (approval === 'decline') throw Object.assign(new Error('Fixture declined'), { reason: 'declined', status: 403 });
          set(true);
          return link();
        }
        if (method === 'disconnect') { set(false); return {}; }
        if (method === 'chat') {
          if (!connected) throw new Error('Not connected');
          if (params.messages?.length !== 1 || params.messages[0].role !== 'user') throw new Error('Unexpected message');
          event?.({ kind: 'start', providerName: 'Fixture Wallet', model: 'fixture-model' });
          event?.({ kind: 'text', delta: 'Fixture partial' });
          // Deliberately ignores abort when held, exercising stale-result suppression in the consumer.
          if (holdChat) await new Promise(resolve => { releaseChat = resolve; });
          if (signal?.aborted) calls.push('chat-observed-abort');
          event?.({ kind: 'text', delta: ' late response' });
          return { message: { role: 'assistant', content: 'Fixture answer' }, finishReason: 'stop', model: 'fixture-model' };
        }
        throw new Error('Unknown wallet method: '+method);
      }
    };
  }, { approval: 'approve', holdChat: false, initiallyConnected: false, ...options });
}
