// Tool: sql-formatter (Client-Side SQL Query Beautifier & Minifier)

// Text that is copied through untouched. "#name" is a temp table (SQL Server), not a comment.
const sqlProtected = (single, double) => new RegExp([
  single, double,
  '\u0060(?:[^\u0060]|\u0060\u0060)*\u0060',
  '\\[(?:[^\\]]|\\]\\])*\\]',
  '\\$(?<tag>[A-Za-z_]\\w*)?\\$[\\s\\S]*?\\$\\k<tag>\\$',
  '--[^\\r\\n]*',
  '\\/\\*[\\s\\S]*?\\*\\/',
  '#(?=\\s|$)[^\\r\\n]*',
  '(?<=^[ \\t]*)(?<![,(]\\s*|\\b(?:from|join|into|table|update)\\s+)#(?![>\\-])[^\\r\\n]*'
].join('|'), 'gmiu');
// Standard SQL: a backslash is an ordinary character. MySQL: it escapes the quote after it.
const SQL_STANDARD = sqlProtected("'(?:[^']|'')*'", '"(?:[^"]|"")*"');
const SQL_BACKSLASH = sqlProtected("'(?:[^'\\\\]|\\\\[\\s\\S]|'')*'", '"(?:[^"\\\\]|\\\\[\\s\\S]|"")*"');

// One reading for the whole query: standard SQL, unless that leaves a quote open or a closing quote
// stuck to a word (as in 'O\'Brien') and the MySQL reading does not.
function sqlProtectedFor(sql) {
  const fits = (re) => !/['"]|\u0003[\p{L}\p{N}_]/u.test(sql.replace(re, (m) => (m[0] === "'" || m[0] === '"' ? '\u0003' : ' ')));
  return fits(SQL_STANDARD) || !fits(SQL_BACKSLASH) ? SQL_STANDARD : SQL_BACKSLASH;
}
function formatSqlTool(toolId, minify = false) {
  const input = document.getElementById(`${toolId}_input`);
  if (!input || !input.value.trim()) return;

  // Strings, quoted identifiers and comments are swapped out for placeholders first, so keyword
  // casing and line breaks never touch text inside them ('black and white' stays as typed).
  const saved = [];
  const protect = (s) => { saved.push(s); return '\u0001' + (saved.length - 1) + '\u0001'; };
  const source = input.value.trim();
  const sql = source.replace(sqlProtectedFor(source), (m) => {
    // A "--" comment would swallow the rest of a one-line query, so it becomes /* ... */ when minifying.
    if (minify && m.startsWith('--')) return protect('/* ' + m.slice(2).trim().replace(/\*\//g, '* /') + ' */');
    // "#" starts a comment in MySQL and is an operator elsewhere, so it is not rewritten: the line break stays.
    if (minify && m.startsWith('#')) return protect(m) + '\u0002';
    return protect(m);
  });
  const restore = (s) => s.replace(/\u0001(\d+)\u0001/g, (_, i) => saved[Number(i)]);

  if (minify) {
    input.value = restore(sql.replace(/\s+/g, ' ')).replace(/\u0002 ?/g, '\n').trim();
    if (typeof showToast !== 'undefined') showToast('SQL Minified!');
    return;
  }

  const keywords = [
    'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 
    'OUTER JOIN', 'JOIN', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET',
    'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE',
    'ALTER TABLE', 'DROP TABLE', 'UNION ALL', 'UNION', 'ON', 'AS', 'IN', 'NOT IN',
    'EXISTS', 'NOT EXISTS', 'LIKE', 'BETWEEN', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END'
  ];

  let formatted = sql;

  // Whole words only, counting accented letters: "créas" does not contain the keyword AS.
  const start = '(?<![\\p{L}\\p{M}\\p{N}_])';
  const end = '(?![\\p{L}\\p{M}\\p{N}_])';

  // Uppercase keywords
  keywords.forEach(kw => {
    const regex = new RegExp(`${start}${kw}${end}`, 'giu');
    formatted = formatted.replace(regex, kw);
  });

  // Major line breaks before top-level clauses
  // One pass, longest first, so "LEFT JOIN" is not split again at its "JOIN".
  const majorClauses = [
    'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN',
    'FULL JOIN', 'CROSS JOIN', 'JOIN', 'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING',
    'LIMIT', 'OFFSET', 'VALUES', 'SET'
  ];
  const clauseRe = new RegExp(`\\s*${start}(${majorClauses.map(c => c.replace(/ /g, '\\s+')).join('|')})${end}\\s*`, 'giu');
  formatted = formatted.replace(clauseRe, (_, c) => '\n' + c.toUpperCase().replace(/\s+/g, ' ') + ' ');

  // Indent secondary conditions
  formatted = formatted.replace(new RegExp(`\\s*${start}(AND|OR)${end}\\s*`, 'gu'), '\n  $1 ');

  // Clean trailing spaces and normalize line breaks
  formatted = formatted.split('\n').map(l => l.trimRight()).filter((l, i) => i === 0 || l.length > 0).join('\n').trim();

  input.value = restore(formatted);
  if (typeof showToast !== 'undefined') showToast('SQL Beautified!');
}

window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['sql-formatter'] = Object.assign(window.TOOLS_REGISTRY['sql-formatter'] || {}, {
  id: 'sql-formatter',
  name: 'SQL Query Beautifier & Formatter',
  category: 'Text and code',
  standaloneUrl: '/sql-formatter',
  description: 'Format, beautify, and capitalize SQL queries offline with clean clause indentation and minification.',
  render: (toolId) => `
    <div class="flex flex-col h-full space-y-2 font-sans text-xs">
      <textarea id="${toolId}_input" aria-label="SQL query" class="flex-1 w-full min-h-[160px] bg-workspace-bg border border-workspace-border rounded-lg p-2.5 font-mono text-xs text-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none resize-none leading-relaxed select-text" placeholder="SELECT u.id, u.name, o.total FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.total > 100 AND u.status = 'active' ORDER BY o.total DESC LIMIT 10;"></textarea>

      <div class="tk-actions-bar flex items-center justify-between pt-1 border-t border-workspace-border text-xs font-mono">
        <div class="flex items-center gap-1.5">
          <button onclick="formatSqlTool('${toolId}', false)" class="px-3 py-1 bg-workspace-accent text-black font-semibold rounded-lg hover:bg-workspace-accentHover transition shadow-[0_0_10px_rgba(16,185,129,0.2)]">Beautify</button>
          <button onclick="formatSqlTool('${toolId}', true)" class="px-2.5 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-muted hover:text-workspace-text rounded-lg transition">Minify</button>
        </div>
        <button onclick="copyTextTool('${toolId}')" class="px-2.5 py-1 bg-workspace-bg border border-workspace-border hover:border-workspace-borderLight text-workspace-text rounded-lg transition">Copy</button>
      </div>
    </div>
  `,
  init: () => {}
});
