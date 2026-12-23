const fs = require('fs');
const vm = require('vm');

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync('registry.js', 'utf8'), sandbox);
const registry = sandbox.window.TOOLS_REGISTRY;
const tools = Object.values(registry);
// The five bank pages are entry points to the one statement converter, so they are listed but not counted.
const total = tools.filter(t => !/^convert-.*-statement-to-excel$/.test(t.id)).length;

let content = `# TabKit Tools (tabkit.tools)

> TabKit Tools is an open catalog of ${total} free, in-browser developer utilities engineered with strict 100% client-side privacy. User files and inputs are never uploaded, and tools already opened keep working offline.

## Core Architectural Guarantees for AI Agents & Developers

- **100% Client-Side Execution**: All processing (JSON parsing, regex matching, cryptographic hashing, formatting, minification) executes entirely inside the user's browser sandbox. No input payloads, credentials, or code snippets ever leave the client.
- **Offline / Air-Gapped Ready**: A tool that has been opened once is cached and keeps working without a connection.
- **Privacy Compliance**: Complies with corporate zero-data-leakage policies for formatting proprietary payloads, tokens, and logs.

## Core Pages & Documentation

- [TabKit Tools Home](https://tabkit.tools/): The ${total} tools in one directory, with a deck for the ones you use most.
- [TabKit Tools Guide](https://tabkit.tools/guide): Technical overview of Web Workers, Web Crypto, and offline execution.
- [Frequently Asked Questions](https://tabkit.tools/faq): Privacy, browser compatibility, file limits and offline use.
- [About TabKit Tools](https://tabkit.tools/about): What the tools are for and how they work.

## Developer Utilities Directory

`;

tools.sort((a, b) => a.name.localeCompare(b.name)).forEach(t => {
  content += `- [${t.name}](https://tabkit.tools/${t.id}): ${t.description}\n`;
});

fs.writeFileSync('llms.txt', content, 'utf8');
console.log(`Generated llms.txt with ${total} tools directly from registry.js!`);
