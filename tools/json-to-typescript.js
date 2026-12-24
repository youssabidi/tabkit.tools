// Tool: json-to-typescript
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['json-to-typescript'] = Object.assign(window.TOOLS_REGISTRY['json-to-typescript'] || {}, {
  id: 'json-to-typescript',
  name: 'JSON to TypeScript & Zod Schema',
  category: 'Developer & Code',
  description: 'Convert JSON payloads into clean TypeScript interfaces, types, and Zod validation schemas.',
  render: (toolId) => `
    <div class="flex flex-col h-full justify-between space-y-2 font-sans text-xs">
      <div class="grid grid-cols-2 gap-2 flex-1 min-h-[180px]">
        <div class="flex flex-col space-y-1">
          <div class="flex justify-between items-center text-xs font-mono text-workspace-muted">
            <span>Input JSON</span>
            <button id="${toolId}_btnSample" class="text-workspace-accent hover:underline">Sample</button>
          </div>
          <textarea id="${toolId}_jsonInput" aria-label="JSON input" class="flex-1 w-full bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-text focus:border-workspace-accent focus:outline-none resize-none leading-relaxed" placeholder='{\n  "id": 1,\n  "username": "alex",\n  "isActive": true\n}'></textarea>
        </div>

        <div class="flex flex-col space-y-1">
          <div class="flex justify-between items-center text-xs font-mono text-workspace-muted">
            <span id="${toolId}_outLabel">TypeScript</span>
            <div class="flex gap-1">
              <button id="${toolId}_modeTs" class="px-1.5 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent">TS</button>
              <button id="${toolId}_modeZod" class="px-1.5 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text">Zod</button>
            </div>
          </div>
          <textarea id="${toolId}_tsOutput" aria-label="TypeScript output" readonly class="flex-1 w-full bg-workspace-bg border border-workspace-border rounded-lg p-2 font-mono text-xs text-workspace-accent focus:outline-none resize-none leading-relaxed"></textarea>
        </div>
      </div>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <span id="${toolId}_status" class="text-workspace-muted">Ready</span>
        <button id="${toolId}_btnCopy" class="px-3 py-1 bg-workspace-surface hover:bg-workspace-borderLight border border-workspace-border text-workspace-text rounded-lg transition-colors">Copy Generated Code</button>
      </div>
    </div>
  `,
  init: (toolId) => {
    const input = document.getElementById(`${toolId}_jsonInput`);
    const output = document.getElementById(`${toolId}_tsOutput`);
    const btnSample = document.getElementById(`${toolId}_btnSample`);
    const btnCopy = document.getElementById(`${toolId}_btnCopy`);
    const modeTs = document.getElementById(`${toolId}_modeTs`);
    const modeZod = document.getElementById(`${toolId}_modeZod`);
    const status = document.getElementById(`${toolId}_status`);
    const outLabel = document.getElementById(`${toolId}_outLabel`);

    let currentMode = 'ts';

    function capitalize(str) {
      const s = String(str).replace(/[^A-Za-z0-9]+(.)?/g, (m, c) => (c ? c.toUpperCase() : '')) || 'Item';
      return /^[0-9]/.test(s) ? '_' + s : s.charAt(0).toUpperCase() + s.slice(1);
    }

    // Merges every sample into one shape, so array elements with different keys produce optional
    // fields (key?: T) and nulls produce unions (T | null) instead of reading only the first element.
    function newShape() { return { kinds: new Set(), keys: null, n: 0, items: null }; }
    function addSample(shape, v) {
      if (v === null) shape.kinds.add('null');
      else if (Array.isArray(v)) { shape.kinds.add('array'); shape.items = shape.items || newShape(); v.forEach(x => addSample(shape.items, x)); }
      else if (typeof v === 'object') {
        shape.kinds.add('object'); shape.keys = shape.keys || new Map(); shape.n++;
        for (const [k, x] of Object.entries(v)) {
          if (!shape.keys.has(k)) shape.keys.set(k, { shape: newShape(), count: 0 });
          const e = shape.keys.get(k); e.count++; addSample(e.shape, x);
        }
      } else shape.kinds.add(typeof v);
      return shape;
    }
    const propKey = (k) => /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
    const singular = (name) => name.endsWith('ies') ? name.slice(0, -3) + 'y' : name.endsWith('s') && name.length > 1 ? name.slice(0, -1) : name + 'Item';

    function generateTs(val, rootName = 'RootObject') {
      const interfaces = [];
      const used = new Set();
      const uniqueName = (n) => { let name = capitalize(n), i = 2; while (used.has(name)) name = capitalize(n) + i++; used.add(name); return name; };

      function typeOf(shape, name) {
        const parts = [];
        for (const k of shape.kinds) {
          if (k === 'string' || k === 'number' || k === 'boolean') parts.push(k);
          else if (k === 'array') {
            const inner = shape.items && shape.items.kinds.size ? typeOf(shape.items, singular(name)) : 'unknown';
            parts.push(/[|]/.test(inner) ? `(${inner})[]` : `${inner}[]`);
          } else if (k === 'object') {
            const iname = uniqueName(name);
            const fields = [...shape.keys].map(([key, e]) => `  ${propKey(key)}${e.count < shape.n ? '?' : ''}: ${typeOf(e.shape, key)};`);
            interfaces.push(`export interface ${iname} {\n${fields.join('\n')}\n}`);
            parts.push(iname);
          }
        }
        if (shape.kinds.has('null')) parts.push('null');
        return parts.length ? parts.join(' | ') : 'unknown';
      }

      const root = typeOf(addSample(newShape(), val), rootName);
      if (!interfaces.length || !/^[A-Z_]\w*$/.test(root) || !used.has(root)) interfaces.push(`export type ${capitalize(rootName)} = ${root};`);
      return interfaces.reverse().join('\n\n');
    }

    function generateZod(val, rootName = 'rootSchema') {
      function zodOf(shape, depth) {
        const pad = '  '.repeat(depth);
        const parts = [];
        for (const k of shape.kinds) {
          if (k === 'string' || k === 'number' || k === 'boolean') parts.push(`z.${k}()`);
          else if (k === 'array') parts.push(`z.array(${shape.items && shape.items.kinds.size ? zodOf(shape.items, depth) : 'z.unknown()'})`);
          else if (k === 'object') {
            const lines = [...shape.keys].map(([key, e]) => `${pad}  ${propKey(key)}: ${zodOf(e.shape, depth + 1)}${e.count < shape.n ? '.optional()' : ''}`);
            parts.push(`z.object({\n${lines.join(',\n')}\n${pad}})`);
          }
        }
        let out = parts.length === 0 ? 'z.unknown()' : parts.length === 1 ? parts[0] : `z.union([${parts.join(', ')}])`;
        if (shape.kinds.has('null')) out = parts.length ? `${out}.nullable()` : 'z.null()';
        return out;
      }

      return `import { z } from 'zod';\n\nexport const ${rootName} = ${zodOf(addSample(newShape(), val), 0)};\n\nexport type ${capitalize(rootName.replace('Schema', ''))} = z.infer<typeof ${rootName}>;`;
    }

    function convert() {
      const raw = input.value.trim();
      if (!raw) {
        output.value = '';
        status.textContent = 'Paste JSON';
        status.className = 'text-workspace-muted';
        return;
      }

      try {
        const parsed = JSON.parse(raw);
        if (currentMode === 'ts') {
          output.value = generateTs(parsed);
          outLabel.textContent = 'TypeScript';
        } else {
          output.value = generateZod(parsed);
          outLabel.textContent = 'Zod Schema';
        }
        status.textContent = 'Valid JSON';
        status.className = 'text-workspace-accent';
      } catch (err) {
        output.value = '// Syntax Error: ' + err.message;
        status.textContent = 'Invalid JSON';
        status.className = 'text-workspace-danger';
      }
    }

    if (btnSample) {
      btnSample.onclick = () => {
        input.value = JSON.stringify({
          id: 42,
          name: "TabKit Pro",
          isPublished: true,
          stats: { views: 12000, likes: 850 },
          tags: ["developer", "privacy", "tools"]
        }, null, 2);
        convert();
      };
    }

    if (input) input.addEventListener('input', convert);

    if (modeTs && modeZod) {
      modeTs.onclick = () => {
        currentMode = 'ts';
        modeTs.className = "px-1.5 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent";
        modeZod.className = "px-1.5 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text";
        convert();
      };
      modeZod.onclick = () => {
        currentMode = 'zod';
        modeZod.className = "px-1.5 py-0.5 rounded text-xs font-mono font-semibold bg-workspace-surface text-workspace-accent";
        modeTs.className = "px-1.5 py-0.5 rounded text-xs font-mono text-workspace-muted hover:text-workspace-text";
        convert();
      };
    }

    if (btnCopy) {
      btnCopy.onclick = () => {
        if (output && output.value) {
          navigator.clipboard.writeText(output.value);
          if (typeof showToast !== 'undefined') showToast('Copied to clipboard!');
        }
      };
    }

    convert();
  }
});
