(() => {
  'use strict';
  const get = key => document.getElementById('desk-' + key);
  const form = get('form'), title = get('title'), date = get('date'), text = get('text');
  const note = get('note'), file = get('file'), view = get('view'), preview = get('preview');
  const kind = get('kind'), url = get('url');
  const today = () => {
    const day = new Date();
    return new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  date.value = today();
  const nonce = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');
  let suffix = nonce();

  const count = () => {
    get('count').textContent = text.value.replace(/\s/g, '').length.toLocaleString('zh') + ' 字';
  };
  form.addEventListener('input', event => {
    if (event.target === title) suffix = nonce();
    event.target.setCustomValidity('');
    note.textContent = '';
    count();
  });

  const fields = ['title','date','excerpt','mood','author','source','url','translator','recommend'];
  const metadata = {author: 'author', source: 'source', translator: 'translator', original_url: 'url', note: 'recommend'};
  let section = 'essays', revision = 0;
  const modes = ['link','excerpt','full'];
  const drafts = {
    essays: {kind: 'essay', bodies: {}, suffix},
    tashan: {kind: 'link', bodies: {}, suffix: nonce()}
  };
  const collecting = () => section === 'tashan';
  const linkOnly = () => collecting() && kind.value === 'link';
  function refresh() {
    const other = collecting(), link = linkOnly(), folder = '_' + section;
    document.querySelector('.desk').dataset.section = section;
    for (const tab of Object.keys(drafts)) {
      get(tab).setAttribute('aria-pressed',String(tab === section));
      get('list-' + tab).hidden = tab !== section;
    }
    get('manage').href = 'https://github.com/coffee401/essays/tree/main/' + folder;
    get('upload').href = 'https://github.com/coffee401/essays/upload/main/' + folder;
    get('publish-title').textContent = other ? '发布到「他山」' : '发布到随笔集';
    get('mode').hidden = get('caption').hidden = get('attribution').hidden = !other;
    get('attribution').disabled = !other;
    get('description').hidden = other;
    get('formats').textContent = link ? '可重新导入已下载的他山 Markdown' : 'Word（.docx）、TXT、Markdown';
    file.accept = link ? '.md,.markdown' : '.md,.markdown,.txt,.docx';
    get('date-label').textContent = other ? '收录日期' : '写作日期';
    get('url-label').textContent = link ? '原文链接' : '原文链接（可选）';
    url.required = link;
    get('body').hidden = get('count').hidden = text.disabled = link;
    text.required = !link;
    get('body-label').textContent = other && kind.value === 'excerpt' ? '摘录原文' : '正文';
    get('rights').hidden = !other || kind.value !== 'full';
    for (const control of form.elements) control.setCustomValidity('');
    note.textContent = '';
    count();
    showEditor();
  }
  // Keep each section and each body in memory only. A link never exports a hidden draft.
  function switchTo(tab, nextKind = drafts[tab].kind) {
    revision++;
    const prev = drafts[section], next = drafts[tab];
    prev.bodies[prev.kind] = text.value;
    prev.suffix = suffix;
    prev.fields = fields.map(key => get(key).value);
    section = tab;
    next.kind = nextKind;
    suffix = next.suffix;
    next.fields ||= fields.map(key => ({date: today(), mood: collecting() ? 'river' : 'sun'})[key] || '');
    fields.forEach((key,i) => { get(key).value = next.fields[i]; });
    kind.value = collecting() ? nextKind : 'link';
    text.value = next.bodies[nextKind] || '';
    refresh();
  }
  for (const tab of Object.keys(drafts)) get(tab).onclick = () => {
    if (section !== tab) switchTo(tab);
  };
  kind.onchange = () => switchTo('tashan',kind.value);
  refresh();

  // Extract only the main document. Ignore media, external relationships and macros.
  async function wordText(buffer) {
    const data = new DataView(buffer);
    const u16 = p => data.getUint16(p, true), u32 = p => data.getUint32(p, true);
    const decoder = new TextDecoder();
    let end = buffer.byteLength - 22;
    while (end >= 0 && u32(end) !== 0x06054b50 && end > buffer.byteLength - 65558) end--;
    if (end < 0 || u32(end) !== 0x06054b50) throw Error();
    let pos = u32(end + 16);
    for (let i = 0; i < u16(end + 10); i++) {
      if (u32(pos) !== 0x02014b50) throw Error();
      const name = decoder.decode(new Uint8Array(buffer, pos + 46, u16(pos + 28)));
      if (name === 'word/document.xml') {
        const header = u32(pos + 42), method = u16(pos + 10);
        if (u32(header) !== 0x04034b50 || (u16(pos + 8) & 1) || ![0, 8].includes(method)) throw Error();
        const start = header + 30 + u16(header + 26) + u16(header + 28);
        const bytes = new Uint8Array(buffer, start, u32(pos + 20));
        const limit = 8 * 1024 * 1024;
        if (u32(pos + 24) > limit) throw Error();
        const stream = new Blob([bytes]).stream();
        const reader = (method ? stream.pipeThrough(new DecompressionStream('deflate-raw')) : stream).getReader();
        let xml = '', size = 0;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > limit) { await reader.cancel(); throw Error(); }
          xml += decoder.decode(value, {stream: true});
        }
        xml += decoder.decode();
        if (size !== u32(pos + 24) || /<!DOCTYPE/i.test(xml)) throw Error();
        const doc = new DOMParser().parseFromString(xml, 'application/xml');
        if (doc.documentElement.localName !== 'document') throw Error();
        const ns = doc.documentElement.namespaceURI;
        return Array.from(doc.getElementsByTagNameNS(ns, 'p'), p =>
          Array.from(p.getElementsByTagNameNS(ns, '*'), n => {
            if (n.localName === 't') return n.textContent;
            if (n.localName === 'br') return '\n';
            if (n.localName === 'tab') return ' ';
            return '';
          }).join('').trim()
        ).filter(Boolean).join('\n\n');
      }
      pos += 46 + u16(pos + 28) + u16(pos + 30) + u16(pos + 32);
    }
    throw Error();
  }

  // Quoted front matter and escaped punctuation keep prose literal in Liquid and Markdown.
  const escapeProse = str => str.replace(/[&<>{}\[\]*_~\x60\\$!|^]/g, c => '&#' + c.charCodeAt(0) + ';')
    .replace(/^([#+:=-])|^(\d+)([.)])/, (_, mark, digits, dot) =>
      (digits || '') + '&#' + (mark || dot).charCodeAt(0) + ';');
  const unescapeProse = str => str.replace(/&#(\d{1,3});/g, (raw, n) =>
    +n >= 32 && +n < 127 ? String.fromCharCode(+n) : raw);
  const yamlString = value => JSON.stringify(value).replace(/{/g, '\\u007b');
  const blocks = () => text.value.trim().split(/\n\s*\n/).map(raw => {
    const lines = raw.split('\n').map(line => line.trim());
    const heading = lines.length === 1 && /^##\s+/.test(lines[0]);
    if (heading) lines[0] = lines[0].replace(/^##\s+/, '');
    return { heading, lines };
  });

  get('import').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const draft = file.files[0], current = ++revision;
    file.value = '';
    if (!draft) return;
    if (!/\.(docx|md|markdown|txt)$/i.test(draft.name) || draft.size > 16 * 1024 * 1024) {
      note.textContent = '请选择 16 MB 以内的 .docx、.txt 或 .md 文件。';
      return;
    }
    try {
      note.textContent = '正在本机读取文件…';
      let body = /\.docx$/i.test(draft.name) ? await wordText(await draft.arrayBuffer()) : await draft.text();
      if (current !== revision) return;
      body = body.replace(/\r\n?/g, '\n').trim();
      let name = '', written = '', mood = collecting() ? 'river' : 'sun', excerpt='', importedKind;
      const imported = {};
      const printed = body.match(/^([^\n]{1,120})\n+（(\d{4})年(\d{1,2})月(\d{1,2})日）\n+([\s\S]+)$/);
      if(printed){
        name=printed[1].trim();
        written=printed[2]+'-'+printed[3].padStart(2,'0')+'-'+printed[4].padStart(2,'0');
        body=printed[5].trim().replace(/^(（[一二三四五六七八九十]+）|[一二三四五六七八九十]+、)([^\n]{1,35})$/gm,'## $1$2');
      }
      if (/\.(md|markdown)$/i.test(draft.name)) {
        const header = body.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
        if (header) {
          const readValue = key => {
            const line = header[1].split('\n').find(row => row.startsWith(key + ':'));
            const raw = line ? line.slice(key.length + 1).trim() : '';
            try { return String(JSON.parse(raw)); } catch { return raw.replace(/^'(.*)'$/, '$1'); }
          };
          mood = readValue('mood') || mood;
          importedKind = readValue('kind');
          if (modes.includes(importedKind)) {
            if (!collecting()) {
              note.textContent = '这是「他山」的收录文件，请先切换到「他山」再导入。';
              return;
            }
            for (const [field, key] of Object.entries(metadata)) imported[key] = readValue(field);
          } else importedKind = '';
          try { excerpt=JSON.parse(header[1].match(/^description: *(.+)$/m)?.[1] || '""'); }catch{}
          const raw = header[1].match(/^title:[ \t]*(.+)$/m)?.[1];
          if (raw) {
            try { name = String(JSON.parse(raw)); }
            catch { name = raw.replace(/^'(.*)'$/, '$1'); }
          }
          written = header[1].match(/^date:[ \t]*['"]?(\d{4}-\d{2}-\d{2})/m)?.[1];
          body = body.slice(header[0].length).trim();
          if (/^render_with_liquid: false$/m.test(header[1])) body = unescapeProse(body);
        }
        const first = body.match(/^#\s+(.+)\n/);
        if (first && !name) { name = first[1]; body = body.slice(first[0].length).trim(); }
      }
      if (linkOnly() && !importedKind) {
        note.textContent = '导入正文前，请先选择「精彩摘录」或「全文收录」。';
        return;
      }
      if ((!body && importedKind !== 'link') || body.includes('\u0000')) throw Error();
      if (body.length > text.maxLength) {
        note.textContent = '正文超过十万字，请分篇整理。';
        return;
      }
      if ((text.value || fields.some(key => key !== 'mood' && key !== 'date' && get(key).value)
          || Object.values(drafts[section].bodies).some(Boolean)) &&
          !confirm('导入会替换本栏稿件，包含其他收录方式的正文。尚未下载的文字会丢失，继续吗？')) {
        note.textContent = '';
        return;
      }
      if (collecting()) {
        const entry = drafts.tashan;
        entry.bodies = {};
        entry.kind = kind.value = importedKind || kind.value;
        for (const key of Object.values(metadata)) get(key).value = imported[key] || '';
      }
      title.value = (name || draft.name.replace(/\.[^.]+$/, '')).slice(0, title.maxLength);
      date.value=(collecting() && !importedKind ? today() : written) || today();
      get('mood').value=mood;
      if(!get('mood').value)get('mood').value='sun';
      get('excerpt').value=excerpt;
      suffix = nonce();
      text.value = linkOnly() ? '' : body;
      refresh();
      note.textContent = collecting() ? '已在本机导入。请核对原作者、来源及收录方式。' : '已在本机导入。请核对篇名、写作日期和分段。';
      title.focus();
    } catch {
      if (current !== revision) return;
      note.textContent = '无法提取文字。请另存为无密码的 .docx、UTF-8 文本，或直接粘贴正文。';
    }
  });

  function validate() {
    title.setCustomValidity(title.value.trim() ? '' : '请填写篇名。');
    text.setCustomValidity(linkOnly() || text.value.trim() ? '' : '请填写正文。');
    if (collecting()) {
      for (const key of ['author','source']) {
        get(key).setCustomValidity(get(key).value.trim() ? '' : '请填写原作者和来源。');
      }
      url.setCustomValidity('');
      const raw = url.value.trim();
      if (raw) {
        try {
          const parsed = new URL(raw);
          if (!/^https?:\/\/[^/\s]/i.test(raw) || /[\s\\]/.test(raw) || parsed.username || parsed.password) throw Error();
        } catch { url.setCustomValidity('请使用以 https:// 或 http:// 开头的有效原文链接。'); }
      }
    }
    return form.reportValidity();
  }
  function showEditor() {
    get('fields').hidden = false;
    preview.hidden = true;
    view.textContent = '预览排版';
    view.setAttribute('aria-expanded', 'false');
  }
  view.addEventListener('click', () => {
    if (!preview.hidden) {
      showEditor();
      title.focus();
      return;
    }
    if (!validate()) return;
    const append = (tag, str) => {
      const el = document.createElement(tag);
      el.textContent = str;
      preview.append(el);
      return el;
    };
    preview.replaceChildren();
    append('h2', title.value.trim());
    if (collecting()) {
      const translator = get('translator').value.trim(), recommendation = get('recommend').value.trim();
      append('small', get('author').value.trim() + ' 著' + (translator ? ' · ' + translator + ' 译' : '') +
        '　来源 ' + get('source').value.trim() + '　收录于 ' + date.value);
      if (recommendation) append('p', 'Coffee401 推荐\n' + recommendation).className = 'desk-recommend';
      if (url.value) {
        const origin = append('a', '阅读原文 ↗');
        origin.href = new URL(url.value).href;
        origin.target = '_blank';
        origin.rel = 'noopener noreferrer';
      }
      if (!linkOnly()) append('h3', kind.value === 'excerpt' ? '原文摘录' : '全文');
    } else append('small', date.value.replaceAll('-', ' . '));
    if (!linkOnly()) blocks().forEach(({ heading, lines }) => append(heading ? 'h3' : 'p', lines.join('\n')));
    get('fields').hidden = true;
    preview.hidden = false;
    view.textContent = '继续修改';
    view.setAttribute('aria-expanded', 'true');
    preview.scrollIntoView({ block: 'start' });
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!validate()) return;
    const paragraphs = linkOnly() ? [] : blocks();
    const meta = [];
    if (collecting()) {
      meta.push('kind: ' + kind.value);
      for (const [field,key] of Object.entries(metadata)) {
        const value = get(key).value.trim();
        if (value) meta.push(field + ': ' + yamlString(key === 'url' ? new URL(value).href : value));
      }
    } else {
      const first = (paragraphs.find(p => !p.heading) || paragraphs[0]).lines.join(' ');
      const description = get('excerpt').value.trim() || Array.from(first).slice(0, 68).join('');
      meta.push('description: ' + yamlString(description), 'sample: false');
    }
    const md = [
      '---',
      'title: ' + yamlString(title.value.trim()),
      'date: ' + date.value,
      ...meta,
      'mood: ' + get('mood').value,
      'render_with_liquid: false',
      '---', '',
      paragraphs.map(({ heading, lines }) => (heading ? '## ' : '') + lines.map(escapeProse).join('  \n')).join('\n\n'),
      ''
    ].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    link.download = date.value + '-' + (collecting() ? 'tashan-' : '') + suffix + '.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    note.textContent = '已请求下载 ' + link.download + '。文件尚未上传，请确认后发布至 _' + section + '。';
  });
})();
