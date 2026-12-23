// Tool: curl-converter
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['curl-converter'] = Object.assign(window.TOOLS_REGISTRY['curl-converter'] || {}, {
  id: 'curl-converter',
  name: 'cURL to Fetch / Axios / Python Converter',
  category: 'Developer & Code',
  description: 'Convert cURL requests into copy-pasteable JavaScript fetch, Node.js axios, and Python requests code.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div class="space-y-1">
        <div class="flex justify-between items-center text-xs font-mono text-workspace-muted">
          <span>Paste cURL command</span>
          <button id="${toolId}_btnSample" class="text-workspace-accent hover:underline">Sample</button>
        </div>
        <textarea id="${toolId}_input" aria-label="cURL command" rows="3" class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-text focus:border-workspace-accent focus:outline-none resize-none leading-relaxed" placeholder="curl -X POST https://api.example.com/v1/users -H 'Content-Type: application/json' -d '{\"name\":\"Alex\"}'"></textarea>
      </div>

      <div class="flex items-center justify-between border-b border-workspace-border pb-1">
        <div class="flex gap-1" id="${toolId}_tabs">
          <button data-lang="fetch" class="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent">fetch</button>
          <button data-lang="axios" class="px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text">axios</button>
          <button data-lang="python" class="px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text">python</button>
          <button data-lang="go" class="px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text">go</button>
        </div>
        <button id="${toolId}_btnCopy" class="px-2.5 py-1 text-xs font-mono bg-workspace-surface hover:bg-workspace-borderLight border border-workspace-border text-workspace-text rounded-lg">Copy Code</button>
      </div>

      <div class="flex-1 relative min-h-[90px]">
        <textarea id="${toolId}_output" aria-label="Converted code" readonly class="w-full h-full bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-accent focus:outline-none resize-none leading-relaxed"></textarea>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_input`);
    const output = document.getElementById(`${toolId}_output`);
    const btnSample = document.getElementById(`${toolId}_btnSample`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);
    const tabsContainer = document.getElementById(`${toolId}_tabs`);

    let activeLang = 'fetch';

    // Splits a shell command into arguments the way bash does: '...' is literal, "..." allows \" and \\,
    // a backslash outside quotes escapes the next char, and "\<newline>" continues the line.
    function shellSplit(str) {
      const args = [];
      let cur = '', inArg = false, i = 0;
      while (i < str.length) {
        const c = str[i];
        if (c === "'") { const end = str.indexOf("'", i + 1); const stop = end < 0 ? str.length : end; cur += str.slice(i + 1, stop); i = stop + 1; inArg = true; continue; }
        if (c === '"') {
          i++;
          while (i < str.length && str[i] !== '"') {
            if (str[i] === '\\' && /["\\$`\n]/.test(str[i + 1] || '')) { if (str[i + 1] !== '\n') cur += str[i + 1]; i += 2; }
            else cur += str[i++];
          }
          i++; inArg = true; continue;
        }
        if (c === '\\') { if (str[i + 1] !== '\n' && str[i + 1] !== undefined) { cur += str[i + 1]; inArg = true; } i += 2; continue; }
        if (/\s/.test(c)) { if (inArg) { args.push(cur); cur = ''; inArg = false; } i++; continue; }
        cur += c; inArg = true; i++;
      }
      if (inArg) args.push(cur);
      return args;
    }

    function hasHeader(headers, name) {
      return Object.keys(headers).some(k => k.toLowerCase() === name);
    }

    function parseCurl(str) {
      if (!str) return null;
      // Windows cmd uses ^ for line continuation.
      const args = shellSplit(str.trim().replace(/\r\n/g, '\n').replace(/\^\n/g, ' '));
      if (!args.length || args[0].toLowerCase() !== 'curl') return null;

      let method = null;
      let url = '';
      const headers = {};
      const data = [];
      let forceGet = false;
      for (let i = 1; i < args.length; i++) {
        const a = args[i];
        const next = () => args[++i] || '';
        if (a === '-X' || a === '--request') method = next().toUpperCase();
        else if (/^-X[A-Z]+$/i.test(a)) method = a.slice(2).toUpperCase();
        else if (a === '-H' || a === '--header') {
          const h = next();
          const idx = h.indexOf(':');
          if (idx > 0) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
        }
        else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode'].includes(a)) data.push(next());
        else if (a === '--json') {
          data.push(next());
          if (!hasHeader(headers, 'content-type')) headers['Content-Type'] = 'application/json';
          if (!hasHeader(headers, 'accept')) headers['Accept'] = 'application/json';
        }
        else if (a === '-u' || a === '--user') headers['Authorization'] = 'Basic ' + btoa(unescape(encodeURIComponent(next())));
        else if (a === '-A' || a === '--user-agent') headers['User-Agent'] = next();
        else if (a === '-b' || a === '--cookie') headers['Cookie'] = next();
        else if (a === '-e' || a === '--referer') headers['Referer'] = next();
        else if (a === '--url') url = next();
        else if (a === '-G' || a === '--get') forceGet = true;
        else if (['-o', '--output', '-w', '--write-out', '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '-F', '--form', '--retry'].includes(a)) next();
        else if (!a.startsWith('-') && !url) url = a;
      }
      if (!url) return null;
      if (!/^https?:\/\//i.test(url)) url = 'http://' + url;

      let body = data.length ? data.join('&') : null;
      if (forceGet && body) { url += (url.includes('?') ? '&' : '?') + body; body = null; }
      if (!method) method = body ? 'POST' : 'GET';
      return { method, url, headers, body };
    }

    // JSON value -> Python literal (None/True/False instead of null/true/false).
    function toPython(v, indent = '') {
      if (v === null) return 'None';
      if (v === true) return 'True';
      if (v === false) return 'False';
      if (typeof v === 'number' || typeof v === 'string') return JSON.stringify(v);
      const inner = indent + '    ';
      if (Array.isArray(v)) return v.length ? `[\n${v.map(x => inner + toPython(x, inner)).join(',\n')}\n${indent}]` : '[]';
      const keys = Object.keys(v);
      return keys.length ? `{\n${keys.map(k => `${inner}${JSON.stringify(k)}: ${toPython(v[k], inner)}`).join(',\n')}\n${indent}}` : '{}';
    }

    function parseJsonBody(body) {
      try { return { ok: true, value: JSON.parse(body) }; } catch (e) { return { ok: false }; }
    }

    function goString(s) {
      return s.includes('`') ? JSON.stringify(s) : '`' + s + '`';
    }

    function generateCode(parsed, lang) {
      if (!parsed || !parsed.url) return '// Paste a valid cURL command to generate code.';

      const { method, url, headers, body } = parsed;

      if (lang === 'fetch') {
        const opts = { method };
        if (Object.keys(headers).length) opts.headers = headers;
        if (body) {
          try {
            opts.body = JSON.stringify(JSON.parse(body), null, 2);
          } catch (e) {
            opts.body = body;
          }
        }

        let code = `fetch("${url}", {\n  method: "${method}",\n`;
        if (Object.keys(headers).length) {
          code += `  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},\n`;
        }
        if (body) {
          try {
            JSON.parse(body);
            code += `  body: JSON.stringify(${body})\n`;
          } catch(e) {
            code += `  body: ${JSON.stringify(body)}\n`;
          }
        }
        code += `})\n  .then(res => res.json())\n  .then(data => console.log(data))\n  .catch(err => console.error(err));`;
        return code;
      }

      if (lang === 'axios') {
        let code = `const axios = require('axios');\n\naxios({\n  method: '${method.toLowerCase()}',\n  url: '${url}',\n`;
        if (Object.keys(headers).length) {
          code += `  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},\n`;
        }
        if (body) {
          try {
            JSON.parse(body);
            code += `  data: ${body}\n`;
          } catch(e) {
            code += `  data: ${JSON.stringify(body)}\n`;
          }
        }
        code += `})\n  .then(response => console.log(response.data))\n  .catch(error => console.error(error));`;
        return code;
      }

      if (lang === 'python') {
        const json = body ? parseJsonBody(body) : { ok: false };
        let code = `import requests\n\nurl = ${JSON.stringify(url)}\n`;
        if (Object.keys(headers).length) code += `headers = ${toPython(headers)}\n`;
        if (body) code += `data = ${json.ok ? toPython(json.value) : JSON.stringify(body)}\n`;
        code += `\nresponse = requests.request(${JSON.stringify(method)}, url`;
        if (Object.keys(headers).length) code += ', headers=headers';
        if (body) code += json.ok ? ', json=data' : ', data=data';
        code += ')\nprint(response.text)';
        return code;
      }

      if (lang === 'go') {
        const lines = ['package main', '', 'import (', '  "fmt"', '  "io"', '  "net/http"'];
        if (body) lines.push('  "strings"');
        lines.push(')', '', 'func main() {');
        if (body) lines.push(`  body := strings.NewReader(${goString(body)})`);
        lines.push(`  req, err := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${body ? 'body' : 'nil'})`);
        lines.push('  if err != nil {', '    panic(err)', '  }');
        for (const [k, v] of Object.entries(headers)) lines.push(`  req.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
        lines.push('', '  res, err := http.DefaultClient.Do(req)', '  if err != nil {', '    panic(err)', '  }', '  defer res.Body.Close()', '  out, _ := io.ReadAll(res.Body)', '  fmt.Println(string(out))', '}');
        return lines.join('\n');
      }

      return '';
    }

    function update() {
      const parsed = parseCurl(input.value);
      output.value = generateCode(parsed, activeLang);
    }

    if (btnSample) {
      btnSample.onclick = () => {
        input.value = `curl -X POST https://httpbin.org/post -H "Content-Type: application/json" -H "Authorization: Bearer token123" -d '{"hello":"world"}'`;
        update();
      };
    }

    if (input) input.addEventListener('input', update);

    if (tabsContainer) {
      tabsContainer.querySelectorAll('button').forEach(btn => {
        btn.onclick = () => {
          tabsContainer.querySelectorAll('button').forEach(b => {
            b.className = "px-2 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text";
          });
          btn.className = "px-2 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent";
          activeLang = btn.dataset.lang;
          update();
        };
      });
    }

    if (btnCopy) {
      btnCopy.onclick = () => {
        if (output && output.value) {
          navigator.clipboard.writeText(output.value);
          if (typeof showToast !== 'undefined') showToast(`Copied ${activeLang} code!`);
        }
      };
    }

    update();
  }
});
