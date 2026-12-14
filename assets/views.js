// 每个文档至多提交一次。网络超时不等于提交失败，后续均为只读查询。
(() => {
  'use strict';
  const root = document.currentScript.dataset.root;
  const url = document.querySelector('link[rel="canonical"]')?.href;
  const slots = [...document.querySelectorAll('[data-views]')];
  if (location.origin !== 'https://coffee401.github.io' || !root || !location.href.startsWith(root)
      || !url?.startsWith(root) || /[?#]/.test(url) || window.top !== window) {
    slots.forEach(el => el.hidden = true);
    return;
  }
  const primary = 'https://events.vercount.one/api/v2/log';
  const secondary = 'https://cn.vercount.one/api/v2/log';
  const query = '?url=' + encodeURIComponent(url);
  const privacy = navigator.globalPrivacyControl ? '全球隐私控制' :
    navigator.doNotTrack === '1' ? '请勿跟踪' : '';
  const help = document.getElementById('views-help');
  const readKey = 'essays-read-counts:' + privacy;
  let allowed = !privacy;
  if (privacy) {
    try { allowed = sessionStorage.getItem(readKey) === 'yes'; } catch {}
  }
  let busy = false;

  function display(slot, text, hint, action) {
    const value = slot.querySelector('.view-value');
    slot.querySelector('.view-summary').hidden = false;
    value.textContent = text;
    const button = slot.querySelector('button');
    button.hidden = !action;
    button.textContent = action || '';
    slot.title = hint || '';
  }

  async function request(endpoint, write) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const options = {credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
        signal:controller.signal, cache:'no-store'};
      if (write) {
        options.method = 'POST';
        options.headers = {'Content-Type':'application/json'};
        options.body = JSON.stringify({url, isNewUv:false});
      }
      const response = await fetch(endpoint + (write ? '' : query), options);
      if (!response.ok) return;
      const {status, data} = await response.json();
      if (status !== 'success' || !data) return;
      for (const slot of slots) {
        const n = data[slot.dataset.views];
        if (!Number.isSafeInteger(n) || n < 0) continue;
        const value = document.createElement('bdi');
        value.textContent = n.toLocaleString('zh-CN');
        display(slot, '', write ? '累计浏览次数' : '只读查询，未重复提交');
        slot.querySelector('.view-value').append(value, ' 次');
        slot.dataset.ready = 'true';
      }
    } catch {
      // 继续走只读查询，正文和阅读工具始终可用。
    } finally {
      clearTimeout(timer);
    }
  }

  async function load(write) {
    if (busy) return;
    busy = true;
    const remaining = () => slots.filter(s => !s.dataset.ready);
    for (const slot of remaining()) display(slot, '读取中…');
    await request(primary, write);
    if (remaining().length) await request(secondary, false);
    for (const slot of remaining()) {
      display(slot, '暂不可用', '未能连接计数服务。点击重试只查询次数。', '重试');
    }
    busy = false;
  }

  function start() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', start);
    for (const slot of slots) {
      slot.querySelector('button').onclick = () => {
        if (!allowed) help.showModal();
        else load(false);
      };
    }
    if (!allowed) {
      const reason = '浏览器启用了「' + privacy + '」，本次访问不计入浏览次数。';
      help.querySelector('strong').textContent = reason;
      help.addEventListener('close', () => {
        const answer = help.returnValue;
        help.returnValue = '';
        if (answer !== 'read' && answer !== 'tab') return;
        if (answer === 'tab') {
          try { sessionStorage.setItem(readKey, 'yes'); } catch {}
          allowed = true;
        }
        load(false);
      });
      for (const slot of slots) {
        slot.querySelector('.view-summary').hidden = true;
        slot.querySelector('button').hidden = false;
      }
      return;
    }
    load(!privacy);
  }
  document.addEventListener('visibilitychange', start);
  start();
})();
