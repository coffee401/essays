// 一份公开页面只记一次。计数不参与正文渲染，也不读取书签等浏览器数据。
(() => {
  if (location.origin !== 'https://coffee401.github.io') return;
  const root = document.currentScript.dataset.root;
  const canonical = document.querySelector('link[rel="canonical"]');
  if (!root || !canonical || !location.href.startsWith(root) || window.top !== window) return;
  const url = canonical.href;
  if (!url.startsWith(root) || /[?#]/.test(url)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  async function record() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('https://events.vercount.one/api/v2/log', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({url, isNewUv: false}),
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        signal: controller.signal
      });
      if (!response.ok) return;
      const {status, data} = await response.json();
      if (status !== 'success' || !data) return;
      for (const el of document.querySelectorAll('[data-views]')) {
        const n = data[el.dataset.views];
        if (!Number.isSafeInteger(n) || n < 1) continue;
        el.querySelector('bdi').textContent = n.toLocaleString('zh-CN');
        el.hidden = false;
      }
    } catch {
      // 网络不可用时保留原排版。请求可能已经入账，不自动重试。
    } finally {
      clearTimeout(timer);
    }
  }

  function onVisible() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onVisible);
    record();
  }
  document.addEventListener('visibilitychange', onVisible);
  onVisible();
})();
