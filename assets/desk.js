(() => {
  'use strict';
  const get = key => document.getElementById('desk-' + key);
  const form = get('form'), title = get('title'), date = get('date'), text = get('text');
  const note = get('note'), file = get('file'), view = get('view'), preview = get('preview');
  const day = new Date();
  date.value = new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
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
    const draft = file.files[0];
    file.value = '';
    if (!draft) return;
    if (!/\.(docx|md|markdown|txt)$/i.test(draft.name) || draft.size > 16 * 1024 * 1024) {
      note.textContent = '请选择 16 MB 以内的 .docx、.txt 或 .md 文件。';
      return;
    }
    try {
      note.textContent = '正在本机读取文件…';
      let body = /\.docx$/i.test(draft.name) ? await wordText(await draft.arrayBuffer()) : await draft.text();
      body = body.replace(/\r\n?/g, '\n').trim();
      let name = '', written = '', mood='sun', excerpt='';
      const printed = body.match(/^([^\n]{1,120})\n+（(\d{4})年(\d{1,2})月(\d{1,2})日）\n+([\s\S]+)$/);
      if(printed){
        name=printed[1].trim();
        written=printed[2]+'-'+printed[3].padStart(2,'0')+'-'+printed[4].padStart(2,'0');
        body=printed[5].trim().replace(/^(（[一二三四五六七八九十]+）|[一二三四五六七八九十]+、)([^\n]{1,35})$/gm,'## $1$2');
      }
      if (/\.(md|markdown)$/i.test(draft.name)) {
        const header = body.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
        if (header) {
          mood = header[1].match(/^mood: *([a-z]+)$/m)?.[1] || 'sun';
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
      if (!body || body.includes('\u0000')) throw Error();
      if (body.length > text.maxLength) {
        note.textContent = '正文超过十万字，请分篇整理。';
        return;
      }
      if ((text.value || title.value) && !confirm('导入将替换当前篇名和正文。未保存的文字会丢失，继续吗？')) {
        note.textContent = '';
        return;
      }
      showEditor();
      title.value = (name || draft.name.replace(/\.[^.]+$/, '')).slice(0, title.maxLength);
      date.value=written || new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
      get('mood').value=mood;
      if(!get('mood').value)get('mood').value='sun';
      get('excerpt').value=excerpt;
      suffix = nonce();
      text.value = body;
      title.setCustomValidity('');
      text.setCustomValidity('');
      count();
      note.textContent = '已在本机导入。请核对篇名、写作日期和分段。';
      title.focus();
    } catch {
      note.textContent = '无法提取文字。请另存为无密码的 .docx、UTF-8 文本，或直接粘贴正文。';
    }
  });

  function validate() {
    title.setCustomValidity(title.value.trim() ? '' : '请填写篇名。');
    text.setCustomValidity(text.value.trim() ? '' : '请填写正文。');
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
    };
    preview.replaceChildren();
    append('h2', title.value.trim());
    append('small', date.value.replaceAll('-', ' . '));
    blocks().forEach(({ heading, lines }) => append(heading ? 'h3' : 'p', lines.join('\n')));
    get('fields').hidden = true;
    preview.hidden = false;
    view.textContent = '继续修改';
    view.setAttribute('aria-expanded', 'true');
    preview.scrollIntoView({ block: 'start' });
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!validate()) return;
    const paragraphs = blocks();
    const first = (paragraphs.find(p => !p.heading) || paragraphs[0]).lines.join(' ');
    const description = get('excerpt').value.trim() || Array.from(first).slice(0, 68).join('');
    const md = [
      '---',
      'title: ' + yamlString(title.value.trim()),
      'date: ' + date.value,
      'description: ' + yamlString(description),
      'sample: false',
      'mood: ' + get('mood').value,
      'render_with_liquid: false',
      '---', '',
      paragraphs.map(({ heading, lines }) => (heading ? '## ' : '') + lines.map(escapeProse).join('  \n')).join('\n\n'),
      ''
    ].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    link.download = date.value + '-' + suffix + '.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    note.textContent = '已请求下载 ' + link.download + '。文件尚未上传，请确认内容后再发布。';
  });
})();
