// Tool: bank-statement-to-excel (Private In-Browser Bank Statement PDF to Excel & CSV Converter)
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['bank-statement-to-excel'] = Object.assign(window.TOOLS_REGISTRY['bank-statement-to-excel'] || {}, {
  id: 'bank-statement-to-excel',
  name: 'PDF Bank Statement to Excel Converter',
  category: 'PDF',
  standaloneUrl: '/bank-statement-to-excel',
  description: 'Convert PDF bank statements into structured Excel (.xlsx) and CSV spreadsheets.',
  dateRegex: (() => {
    // Dot dates need a year, so an amount like "12.50" is never read as a date.
    // Full month names only, so "12 Marks & Spencer" is not a date. A year must not be the start of an amount ("2 Mar 2000.00").
    const month = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\b\\.?';
    const day = '(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?';
    const year = "(?:,?\\s+(?:19|20)\\d{2}(?![.,']?\\d))?";
    return new RegExp('\\b(?:' + [
      '\\d{4}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{1,2}',
      '\\d{1,2}[\\/\\-]\\d{1,2}(?:[\\/\\-]\\d{2,4})?',
      '\\d{1,2}\\.\\d{1,2}\\.\\d{2,4}',
      day + '[\\-\\/]' + month + '(?:[\\-\\/](?:\\d{4}|\\d{2}))?',
      day + '\\s+' + month + year,
      month + '\\s+' + day + '\\b' + year
    ].join('|') + ')(?!\\w)', 'i');
  })(),
  toNumber: (tok) => {
    const neg = /[(-]/.test(tok);
    const digits = tok.replace(/[^\d.,']/g, '');
    const value = Number(digits.slice(0, -3).replace(/[.,']/g, '') + '.' + digits.slice(-2));
    return neg ? -value : value;
  },
  // Excel day numbers for the statement's dates, so the column sorts and filters as dates. null keeps the
  // text as printed: a wrong date is worse than a text one. That covers no year, a year before 1990 or after next year,
  // a two-digit year in an all-number date (26-10-14 can start with the year), and an unknown day and month order.
  excelDates: (texts) => {
    const numeric = /^(\d{1,2})([\/\-.])(\d{1,2})\2(\d{4})$/;
    const parts = texts.map(t => numeric.exec(String(t).trim()));
    const lastYear = new Date().getFullYear() + 1;
    // Only a date that could be real says which part is the day, so a code like 12-34-2026 proves nothing.
    const proves = (day, other) => parts.some(p => p && Number(p[4]) >= 1990 && Number(p[4]) <= lastYear &&
      Number(p[day]) > 12 && Number(p[day]) <= 31 && Number(p[other]) >= 1 && Number(p[other]) <= 12);
    const days = proves(1, 3), months = proves(3, 1);
    const dayFirst = days !== months ? days : null;
    const full = /^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)$/i;
    const month = (name) => full.test(name) ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(name.slice(0, 3).toLowerCase()) / 3 + 1 : 0;
    return texts.map((t, i) => {
      const text = String(t).trim();
      let y, m, d, x;
      if ((x = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(text))) [, y, m, d] = x;
      else if ((x = /^(\d{1,2})(?:st|nd|rd|th)?[\s\-\/]+([a-z]{3,})\.?,?[\s\-\/]+(\d{4}|\d{2})$/i.exec(text))) [, d, m, y] = [x[0], x[1], month(x[2]), x[3]];
      else if ((x = /^([a-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(text))) [, m, d, y] = [x[0], month(x[1]), x[2], x[3]];
      else if (parts[i]) {
        const [, a, sep, b, year] = parts[i];
        // With no proof either way, dot dates are read day first.
        if (dayFirst === true || (sep === '.' && !days && !months)) [d, m, y] = [a, b, year];
        else if (dayFirst === false) [m, d, y] = [a, b, year];
      }
      if (!y || !Number(m)) return null;
      y = String(y).length === 2 ? 2000 + Number(y) : Number(y);
      if (y < 1990 || y > lastYear) return null;
      const date = new Date(Date.UTC(y, m - 1, d));
      if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== Number(d)) return null;
      return date.getTime() / 86400000 + 25569;
    });
  },
  // The downloaded sheet. Kept apart from the button so scripts/test-statement-parser.js can check its cell types.
  excelSheet: (XLSX, transactions) => {
    const safe = (v) => typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(v) : v;
    const serials = window.TOOLS_REGISTRY['bank-statement-to-excel'].excelDates(transactions.map(t => t.date));
    const aoa = [['Date', 'Description', 'Withdrawals (Debit)', 'Deposits (Credit)', 'Balance']];
    transactions.forEach((t, i) => {
      const date = serials[i] === null ? safe(t.date) : { t: 'n', v: serials[i], z: 'yyyy-mm-dd' };
      aoa.push([date, safe(t.description), t.debit || '', t.credit || '', typeof t.balance === 'number' ? t.balance : '']);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 14 }, { wch: 40 }, { wch: 18 }, { wch: 18 }, { wch: 16 }];
    return ws;
  },
  // Reads a statement with a money-out and a money-in column, 0.00 in the unused one, and no balance.
  // Works from the position of each text piece, because an amount inside a description looks the same as a paid one
  // once a line is plain text. Returns null for any other layout, which parseLines then reads.
  // pages: one array per page of { str, x, y, width, height }, y counted from the bottom.
  parseColumns: (pages) => {
    const { dateRegex, toNumber } = window.TOOLS_REGISTRY['bank-statement-to-excel'];
    const wholeDate = new RegExp('^(?:' + dateRegex.source + ')$', 'i');
    const wholeAmount = /^\(?-?[$€£]?\s?-?(?:\d{1,3}(?:[,.']\d{3})+|\d+)[.,]\d{2}\)?-?$/;
    const arabic = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
    const right = (w) => w.x + w.width;
    const cents = (n) => Math.round(Math.abs(n) * 100);

    // Pieces on one line, with pieces that touch joined into one word.
    const toLines = (items) => {
      const lines = [];
      items.filter(i => i.str.trim()).sort((a, b) => b.y - a.y).forEach(i => {
        const line = lines[lines.length - 1];
        if (line && line.y - i.y <= Math.min(3, i.height * 0.3)) line.words.push({ ...i });
        else lines.push({ y: i.y, words: [{ ...i }] });
      });
      lines.forEach(line => {
        line.words = line.words.sort((a, b) => a.x - b.x).reduce((words, w) => {
          const last = words[words.length - 1];
          if (last && w.x - right(last) < w.height * 0.15) {
            // Arabic is placed from right to left, so the next piece comes first in reading order.
            last.str = arabic.test(last.str) && arabic.test(w.str) ? w.str + last.str : last.str + w.str;
            last.width = right(w) - last.x;
          } else words.push(w);
          return words;
        }, []);
        line.words.forEach(w => { w.str = (arabic.test(w.str) ? w.str.replace(/[\uFBFE\uFBFF]/g, 'ي').normalize('NFKC') : w.str).trim(); });
      });
      return lines;
    };
    const textOf = (words) => {
      const parts = [];
      words.forEach((w, i) => {
        const before = words[i - 1];
        const run = before && arabic.test(w.str) && arabic.test(before.str) && w.x - right(before) < w.height;
        if (run) parts[parts.length - 1] = w.str + ' ' + parts[parts.length - 1];
        else parts.push(w.str);
      });
      return parts.join(' ').replace(/\s+/g, ' ').trim();
    };

    const sheets = pages.map(toLines);
    const all = sheets.flat();
    const dated = [];
    all.forEach(line => {
      for (let n = Math.min(4, line.words.length); n > 0 && !line.date; n--) {
        const text = line.words.slice(0, n).map(w => w.str).join(' ');
        if (wholeDate.test(text)) { line.date = text; line.dateEnd = right(line.words[n - 1]); }
      }
      line.amounts = line.words.filter(w => wholeAmount.test(w.str));
      if (line.date && line.amounts.length) dated.push(line);
    });
    const oneZero = (line) => line.amounts.length > 1 && line.amounts.slice(-2).filter(w => toNumber(w.str) === 0).length === 1;
    let sure = dated.filter(oneZero);
    if (!sure.length || sure.length < dated.length * 0.8) return null;
    if (dated.filter(l => l.amounts.length > 2).length > dated.length / 2) return null; // three columns: the last is a balance
    // A summary line can look like a payment. Only lines whose amounts stand under each other show where the columns are.
    const usual = [2, 1].map(back => sure.map(l => l.amounts[l.amounts.length - back]).sort((a, b) => a.x + right(a) - b.x - right(b))[Math.floor(sure.length / 2)]);
    sure = sure.filter(l => l.amounts.slice(-2).every((w, i) => right(w) > usual[i].x && w.x < right(usual[i])));
    if (!sure.length) return null;
    const columns = [2, 1].map(back => {
      const cells = sure.map(l => l.amounts[l.amounts.length - back]);
      return { left: Math.min(...cells.map(w => w.x)), right: Math.max(...cells.map(right)), zeros: cells.filter(w => toNumber(w.str) === 0).length };
    });
    if (columns[0].right >= columns[1].left) return null;

    // The nearest line above the payments with a debit word over one column and a credit word over the other.
    const debitWord = /debit|withdraw|(?:paid|money)\s+out|مد[يی]ن/i;
    const creditWord = /credit|deposit|(?:paid|money)\s+in\b|دائن/i;
    const split = (columns[0].right + columns[1].left) / 2;
    const over = (words, from, to) => textOf(words.filter(w => { const c = w.x + w.width / 2; return c > from && c <= to; }));
    let debitFirst = null;
    let hasBalance = false;
    all.slice(0, all.indexOf(sure[0])).reverse().some(({ words }) => {
      const [first, second] = [over(words, columns[0].left - 40, split), over(words, split, columns[1].right + 40)];
      if (debitWord.test(first) && creditWord.test(second)) debitFirst = true;
      else if (creditWord.test(first) && debitWord.test(second)) debitFirst = false;
      else return false;
      hasBalance = /balance|الرص[يی]د/i.test(textOf(words));
      return true;
    });
    if (hasBalance) return null;
    if (debitFirst === null) {
      if (sure.length < 3 || columns.some(c => !c.zeros)) return null;
      debitFirst = true;
    }

    // The space between the date and the first amount column holds the description.
    const dateEnd = Math.max(...sure.map(l => l.dateEnd));
    const inside = (w) => w.x >= dateEnd - 1 && right(w) <= columns[0].left + 1;
    const cellIn = (line, c) => line.amounts.slice(-2).find(w => right(w) > c.left && w.x < c.right);
    all.forEach(line => {
      const cells = columns.map(c => cellIn(line, c));
      if (cells[0] && cells[1] && cells[0] !== cells[1]) {
        line.cells = cells;
        line.text = textOf(line.words.filter(w => !cells.includes(w) && w.x >= (line.date ? line.dateEnd - 1 : 0)));
      } else if (line.words.every(inside)) line.text = textOf(line.words);
      else line.stop = true; // headings, page footers: never part of a description
    });

    // The same words at the same height below the payments on most pages are a page footer.
    const place = (l) => l.text.replace(/\d+/g, '#') + '|' + Math.round(l.y);
    const endings = sheets.map(lines => lines.slice(lines.map(l => !!l.cells).lastIndexOf(true) + 1).filter(l => l.text));
    const seen = {};
    endings.flat().forEach(l => { seen[place(l)] = (seen[place(l)] || 0) + 1; });
    if (pages.length > 2) endings.flat().forEach(l => { if (seen[place(l)] > pages.length / 2) l.stop = true; });

    // Description lines lie above, on and below the line with the date. Split the lines between two payments so that
    // every payment's text is centred on its date (or starts at it, whichever fits the whole statement better).
    const groups = [];
    sheets.forEach(lines => {
      let group = [];
      lines.forEach(l => { if (l.stop) { groups.push(group); group = []; } else group.push(l); });
      groups.push(group);
    });
    const useful = groups.filter(g => g.some(l => l.cells));
    const size = sure[0].words[0].height || 10;
    // Line spacing, measured between payments: a page footer can have tighter lines.
    const gapsIn = (g) => { const t = g.filter(l => l.text); return t.slice(1).map((l, i) => t[i].y - l.y); };
    const between = useful.flatMap(g => { const cells = g.map(l => !!l.cells); return gapsIn(g.slice(cells.indexOf(true), cells.lastIndexOf(true) + 1)); });
    const steps = (between.length ? between : useful.flatMap(gapsIn)).sort((a, b) => a - b);
    const pitch = Math.min(steps.length ? steps[Math.floor(steps.length / 10)] : size * 1.2, size * 1.8);
    const assign = (group, middle) => {
      const at = group.map((l, i) => i).filter(i => group[i].cells);
      const blockCost = (from, to, i) => {
        const text = group.slice(from, to + 1).filter(l => l.text);
        if (!text.length) return pitch / 2;
        const top = text[0].y, bottom = text[text.length - 1].y;
        const wide = text.slice(1).reduce((sum, l, k) => { const gap = text[k].y - l.y; return sum + (gap > pitch * 1.25 ? gap - pitch : 0); }, 0);
        return Math.abs((middle ? (top + bottom) / 2 : top) - group[i].y) + wide;
      };
      // Text before the first or after the last payment may belong to the page instead, so it can be left out.
      const reach = (i, step) => {
        const ends = [i];
        let last = group[i].text ? group[i].y : null;
        for (let k = i + step; group[k] && !group[k].cells; k += step) {
          if (Math.abs(group[k].y - (last ?? group[i].y)) > pitch * 1.4) break;
          last = group[k].y;
          ends.push(k);
        }
        return ends.map((k, n) => ({ k, cost: (ends.length - 1 - n) * pitch * 0.3 }));
      };
      let states = reach(at[0], -1).map(e => ({ from: e.k, cost: e.cost, blocks: [] }));
      at.forEach((i, n) => {
        const next = at[n + 1];
        const ends = next === undefined ? reach(i, 1) : Array.from({ length: next - i }, (_, d) => ({ k: i + d, cost: 0 }));
        states = ends.map(e => states.map(s => ({ from: e.k + 1, cost: s.cost + e.cost + blockCost(s.from, e.k, i), blocks: [...s.blocks, [s.from, e.k]] }))
          .reduce((a, b) => (b.cost < a.cost ? b : a)));
      });
      const best = states.reduce((a, b) => (b.cost < a.cost ? b : a));
      return { cost: best.cost, found: at.map((i, n) => ({ line: group[i], text: group.slice(best.blocks[n][0], best.blocks[n][1] + 1).map(l => l.text).filter(Boolean).join(' ') })) };
    };
    // Text after the last payment can be a footer, so starting at the date must fit better both with and without it.
    const costOf = (list, middle) => list.reduce((sum, g) => sum + assign(g, middle).cost, 0);
    const cut = useful.map(g => g.slice(0, g.map(l => !!l.cells).lastIndexOf(true) + 1));
    const middle = [useful, cut].some(list => costOf(list, true) <= costOf(list, false) + 0.01);
    const found = useful.flatMap(g => assign(g, middle).found);

    const lastDated = found.map(e => !!e.line.date).lastIndexOf(true);
    const valuesOf = (line) => { const v = line.cells.map(w => Math.abs(toNumber(w.str))); return debitFirst ? v : v.reverse(); };
    const rows = [];
    let date = '';
    found.slice(0, lastDated + 1).forEach(({ line, text }) => {
      const [debit, credit] = valuesOf(line);
      const single = !debit !== !credit;
      // A line without a date is a page total, or a payment under the date above it.
      if (!line.date && (!single || !date || /total|المجموع|إجمالي|balance|forward/i.test(text))) return;
      date = line.date || date;
      rows.push({ date, description: text, debit: debit || '', credit: credit || '', balance: '', ...((!single || !line.date) && { check: true }) });
    });
    const sums = ['debit', 'credit'].map(k => rows.reduce((sum, row) => sum + cents(row[k] || 0), 0));
    const totals = found.slice(lastDated + 1).map(e => valuesOf(e.line));
    const same = totals.find(t => t.every((v, i) => cents(v) === sums[i]));
    const total = same || totals[totals.length - 1];
    return { rows, sums: sums.map(c => c / 100), total: total || null, matches: !!same };
  },
  // Turns statement text lines into rows. Shared by the digital-text and OCR paths; tested in scripts/test-statement-parser.js.
  parseLines: (lines) => {
    const { dateRegex, toNumber } = window.TOOLS_REGISTRY['bank-statement-to-excel'];
    // 1,234.56 / 1.234,56 / 1'234.56 / 12,50, with optional currency, minus or (parentheses).
    const amountRegex = /\(?-?[$€£]?\s?-?(?:\d{1,3}(?:[,.']\d{3})+|\d+)[.,]\d{2}\)?-?(?!\d)/g;
    const creditWords = /\b(deposit|credit|refund|salary|payroll|interest|received|transfer from|reversal|top-?up by)\b/i;
    const balanceWords = /\b(opening|closing|previous|start|starting|beginning|end|ending)\s+balance\b|\bbalance\s+(brought|carried)\s+forward\b|\bbalance\s+[bc]\/f\b|\bbrought\s+forward\b/i;
    // Section headings and summary totals: "Deposits and other additions", "ATM & Debit Card Withdrawals".
    const sectionWords = /^(?:total )?(?:((?:electronic |other )?deposits(?: (?:and|&) (?:other )?(?:additions|credits))?)|(?:atm (?:&|and) debit card |electronic |other )?withdrawals(?: (?:and|&) (?:other )?(?:subtractions|debits))?|other subtractions|checks paid)(?: ?-? ?\(?continued\)?)?$/i;
    // Only a credit card statement prints these. There a minus is money coming back. One "credit limit" line
    // can be an advert on a bank statement, so it needs a second card line, and nothing that says bank account.
    const undated = (re) => lines.findIndex(l => re.test(l) && !/overdraft/i.test(l) && !dateRegex.test(l));
    const limit = undated(/\bcredit limit\b/i);
    // Card statements also say "checking" and "savings" (payment box, autopay), so two card lines with a figure outweigh those words.
    const figures = [/\bminimum payment due\b/i, /\bcredit limit\b/i, /\bpayment due date\b/i, /\bnew balance\b/i, /\bavailable credit\b/i]
      .filter(re => lines.some(l => re.test(l) && /\d/.test(l) && !/overdraft/i.test(l))).length;
    const card = !lines.some(l => /\bbeginning balance\b/i.test(l)) && (figures >= 2 || !lines.some(l => /\b(checking|savings)\b/i.test(l))) && (undated(/\bminimum payment due\b/i) >= 0 ||
      (limit >= 0 && lines.some((l, i) => i !== limit && (/\bpayment due date\b/i.test(l) || (/\b(new balance|available credit)\b/i.test(l) && !dateRegex.test(l))))));
    const depositTotals = new Set();
    let section = '';
    let ownDate = false;
    const rows = [];
    let prevBalance = null;
    let lastDate = '';
    // "2 Mar" and "31 March 2026" are different styles, so a page header does not change the date for the lines below it.
    const style = (d) => d.replace(/\d{4}/, 'Y').replace(/\d+/g, '9').replace(/[a-z]+\.?/gi, 'a');
    // Rows since the last printed balance. A line without its own date (statements that print the date once a day)
    // is kept only when the next balance proves it belongs; otherwise it is dropped.
    let pending = [];
    // Balance on an undated line that did not add up: a second starting point, so one odd line does not spoil the rest.
    let spare = null;
    const file = (row, isDebit) => { row.debit = isDebit ? row.amount : ''; row.credit = isDebit ? '' : row.amount; };
    const cents = (n) => Math.round(n * 100);
    const settle = (balance) => settleFrom(prevBalance, pending, balance) || (!!spare && settleFrom(spare.balance, pending.slice(spare.from), balance));
    const settleFrom = (start, group, balance) => {
      if (start === null || !group.length) return false;
      const target = cents(balance) - cents(start);
      const dated = group.filter(r => !r.undated);
      const sets = dated.length && dated.length < group.length ? [dated, group] : [group];
      const accept = (set, isDebit) => { set.forEach((r, i) => { file(r, isDebit(r, i)); r.undated = false; r.proven = true; }); return true; };
      for (const set of sets) {
        if (set.reduce((sum, r) => sum + (r.guess ? -1 : 1) * cents(r.amount), 0) === target) return accept(set, r => r.guess);
      }
      // One undated line may be a detail such as a fee note: leave it out if that alone makes the sum right.
      const without = group.filter(r => r.undated).map(r => group.filter(x => x !== r))
        .filter(set => set.length && set.reduce((sum, r) => sum + (r.guess ? -1 : 1) * cents(r.amount), 0) === target);
      if (without.length === 1) return accept(without[0], r => r.guess);
      for (const set of sets) {
        if (set.length > 10) continue;
        // Try every in/out combination; use it only when exactly one gives the printed balance.
        const hits = [];
        for (let mask = 0; mask < (1 << set.length) && hits.length < 2; mask++) {
          if (set.some((r, i) => r.signed && !(mask & (1 << i)))) continue;
          if (set.reduce((sum, r, i) => sum + (mask & (1 << i) ? -1 : 1) * cents(r.amount), 0) === target) hits.push(mask);
        }
        if (hits.length === 1) return accept(set, (r, i) => !!(hits[0] & (1 << i)));
      }
      return false;
    };
    lines.forEach(raw => {
      const line = String(raw || '').trim();
      const dateMatch = line.match(dateRegex);
      const head = line.replace(amountRegex, '').replace(/\s+/g, ' ').trim();
      const heading = sectionWords.exec(head);
      // Only a known heading sets a direction. Any other undated line ends it (another heading, a subtotal),
      // apart from the column titles and a payment's reference number.
      if (heading && head === line && !/^total\b/i.test(line)) section = heading[1] ? 'in' : 'out';
      else if (/^(sub[- ]?)?total\b/i.test(line) || balanceWords.test(line) ||
        (!dateMatch && !/^date\b.*\b(description|details|amount)\b/i.test(line) && !(head === line && /\d{6}/.test(line)))) section = '';
      if (heading && heading[1]) (line.match(amountRegex) || []).forEach(t => depositTotals.add(Math.round(Math.abs(toNumber(t)) * 100)));
      if (!dateMatch && !lastDate && !balanceWords.test(line)) return;
      let rest = dateMatch ? line.replace(dateMatch[0], ' ') : line;
      if (dateMatch && !rest.trim()) ownDate = true;
      const tokens = rest.match(amountRegex);
      if (dateMatch && (tokens || (dateMatch.index === 0 && !dateRegex.test(rest) && (!rows.length || style(dateMatch[0]) === style(rows[0].date))))) lastDate = dateMatch[0];
      if (!tokens) return;
      const amounts = tokens.map(toNumber);
      // "500.00 DR" after a balance means the account is overdrawn.
      const last = tokens[tokens.length - 1];
      const mark = /^\s*(CR|DR|OD)\.?\s*$/i.exec(rest.slice(rest.lastIndexOf(last) + last.length));
      if (mark && (amounts.length > 1 || balanceWords.test(rest))) {
        if (mark[1].toUpperCase() !== 'CR') amounts[amounts.length - 1] = -Math.abs(amounts[amounts.length - 1]);
        rest = rest.slice(0, rest.lastIndexOf(last) + last.length);
      }
      let description = rest;
      tokens.forEach(t => { description = description.replace(t, ' '); });
      description = description.replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim();
      const row = { date: lastDate, description, debit: '', credit: '', balance: '', undated: !dateMatch };

      if (amounts.length === 1 && balanceWords.test(description)) {
        // "Opening balance 2,000.00" is a balance, not a payment; it also seeds the running-balance check.
        // An ending balance before any dated payment closes an account summary: its totals add up, but are not payments.
        if (/\b(end|ending|closing)\s+balance\b/i.test(description) && !ownDate && pending.length && pending.every(r => r.undated) &&
          !rows.some(r => !r.undated && (r.debit !== '' || r.credit !== ''))) {
          pending = [];
          spare = null;
          if (dateMatch) { row.balance = amounts[0]; rows.push(row); }
          return;
        }
        const settled = settle(amounts[0]);
        if (dateMatch) { row.balance = amounts[0]; rows.push(row); }
        if (dateMatch || settled || (prevBalance === null && /\b(opening|start|starting|beginning|previous|brought)\b/i.test(description))) {
          prevBalance = amounts[0];
          pending = [];
          spare = null;
        }
        return;
      }
      if (amounts.length >= 3) {
        if (!dateMatch) return;
        row.debit = Math.abs(amounts[0]) || '';
        row.credit = Math.abs(amounts[1]) || '';
        row.balance = amounts[amounts.length - 1];
        // One payment is never money in and money out at once: "Hotel EUR 100.00 @ 4.00 400.00 4,600.00".
        // The step from the last balance shows which amount was paid. If it matches none, the row is marked.
        if (row.debit && row.credit) {
          const step = prevBalance === null || pending.length ? null : cents(row.balance) - cents(prevBalance);
          if (step === null || step !== cents(row.credit) - cents(row.debit)) {
            const paid = amounts.slice(0, -1).map((a, i) => i).filter(i => step && cents(Math.abs(amounts[i])) === Math.abs(step));
            if (paid.length === 1) {
              row.debit = step < 0 ? Math.abs(amounts[paid[0]]) : '';
              row.credit = step > 0 ? Math.abs(amounts[paid[0]]) : '';
              row.description = rest.replace(tokens[tokens.length - 1], ' ').replace(tokens[paid[0]], ' ').replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim();
            } else row.check = true;
          }
        }
        prevBalance = row.balance;
        pending = [];
        spare = null;
        rows.push(row);
        return;
      }
      if (!dateMatch && (/^(sub)?-?total/i.test(description) || sectionWords.test(description) || !description)) return;
      row.amount = Math.abs(amounts[0]);
      row.signed = amounts[0] < 0;
      // shortcut: with no balance to check against, guess from the wording; upgrade to column x-positions if users report misfiled rows.
      row.guess = row.signed || !creditWords.test(description);
      row.section = section;
      row.cr = /\d\s?CR\b/.test(line);
      file(row, row.guess);
      rows.push(row);
      pending.push(row);
      if (amounts.length === 2) {
        row.balance = amounts[1];
        const settled = settle(row.balance);
        if (!settled && dateMatch && prevBalance !== null) {
          // The rows before it do not add up, but this one may still follow directly from the last balance.
          const step = cents(row.balance) - cents(prevBalance);
          if (!row.signed && Math.abs(step) === cents(row.amount)) { file(row, step < 0); row.proven = true; }
          if (!row.signed && Math.abs(step) !== cents(row.amount)) row.check = true;
        } else if (!settled && dateMatch && !row.signed) row.check = true; // first row, no opening balance: judged by its wording
        if (settled || dateMatch) { prevBalance = row.balance; pending = []; spare = null; }
        else { pending.pop(); spare = { balance: row.balance, from: pending.length }; }
      }
    });
    const kept = rows.filter(r => !r.undated);
    // Rows with no balance to prove them: the statement's layout decides, where it says anything.
    const open = kept.filter(r => r.amount !== undefined && !r.proven && r.balance === '');
    let guessed = open;
    if (card && !kept.some(r => r.amount !== undefined && r.balance !== '')) {
      open.forEach(r => file(r, r.section ? r.signed || r.section === 'out' : !(r.signed || r.cr)));
      guessed = open.filter(r => !r.section);
    } else if (open.some(r => r.signed) && !open.some(r => !r.signed && r.section === 'out') && depositTotals.has(open.filter(r => !r.signed).reduce((sum, r) => sum + cents(r.amount), 0))) {
      // The unsigned amounts add up to the printed deposits total, so they are the money in.
      open.forEach(r => file(r, r.signed));
      guessed = [];
    } else {
      open.filter(r => r.section).forEach(r => file(r, r.signed || r.section === 'out'));
      guessed = open.filter(r => !r.section);
    }
    const result = kept.map(({ date, description, debit, credit, balance, check }) => ({ date, description, debit, credit, balance, ...(check && { check }) }));
    result.guessed = guessed.length > 0;
    return result;
  },
  render: (toolId) => `
    <div class="tk-flush flex flex-col h-full justify-between space-y-4 font-sans text-xs">
      <!-- Dropzone -->
      <div id="${toolId}_dropzone" class="tk-drop">
        <input type="file" id="${toolId}_fileInput" accept="application/pdf" class="hidden" aria-label="Choose a PDF" />
        <div class="tk-drop-text">
          <div class="tk-drop-title">Drop your bank statement PDF here</div>
          <p class="tk-drop-hint">One PDF at a time, up to 50 MB</p>
        </div>
        <button type="button">Choose a PDF</button>
      </div>

      <!-- OCR Toggle Banner -->
      <div class="tk-line flex items-center justify-between px-2 py-2 rounded-xl bg-workspace-surface/50 border border-workspace-border text-xs">
        <label class="flex items-center gap-2 cursor-pointer text-workspace-text hover:text-workspace-accent transition-colors">
          <input type="checkbox" id="${toolId}_chkOcr" class="rounded text-workspace-accent focus:ring-0">
          <span class="font-semibold">Read scanned statements (OCR)</span>
        </label>
        <span class="text-xs text-workspace-muted">Runs in your browser</span>
      </div>

      <!-- File Details & Parsing Controls -->
      <div id="${toolId}_fileDetails" class="tk-line hidden flex items-center justify-between p-3 rounded-xl border border-workspace-border bg-workspace-bg/80">
        <div class="flex items-center space-x-2 truncate">
          <svg aria-hidden="true" class="w-5 h-5 text-workspace-accent shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"/>
          </svg>
          <div class="truncate">
            <div id="${toolId}_fileName" class="font-semibold text-workspace-text truncate">statement.pdf</div>
            <div id="${toolId}_fileInfo" class="text-xs text-workspace-muted font-mono">Ready to parse</div>
          </div>
        </div>
        <button id="${toolId}_btnRemove" class="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded transition-colors font-mono">Remove</button>
      </div>

      <!-- Parsing Status / Progress -->
      <div id="${toolId}_status" role="status" class="tk-status hidden p-3 rounded-xl border border-workspace-accent/30 bg-workspace-accent/10 text-workspace-accent text-center font-mono">
        <span class="inline-block animate-spin mr-2">⟳</span> Reading your statement...
      </div>

      <!-- Extracted Transactions Summary & Data Grid -->
      <div id="${toolId}_resultsContainer" class="hidden flex-1 flex flex-col space-y-3 min-h-0">
        <!-- Summary Stats -->
        <div class="tk-stats grid grid-cols-3 gap-2">
          <div class="p-2.5 rounded-xl border border-workspace-border bg-workspace-bg text-center">
            <div class="text-xs text-workspace-muted font-mono">Transactions</div>
            <div id="${toolId}_statCount" class="text-base font-semibold text-white font-mono">0</div>
          </div>
          <div class="p-2.5 rounded-xl border border-workspace-border bg-workspace-bg text-center">
            <div class="text-xs text-workspace-muted font-mono">Total debits</div>
            <div id="${toolId}_statDebits" class="text-base font-semibold text-amber-400 font-mono">0.00</div>
          </div>
          <div class="p-2.5 rounded-xl border border-workspace-border bg-workspace-bg text-center">
            <div class="text-xs text-workspace-muted font-mono">Total credits</div>
            <div id="${toolId}_statCredits" class="text-base font-semibold text-emerald-400 font-mono">0.00</div>
          </div>
        </div>

        <!-- Scrollable Table Preview -->
        <div class="tk-preview flex-1 border border-workspace-border rounded-xl bg-workspace-bg overflow-hidden flex flex-col min-h-[220px] max-h-[300px]">
          <div class="p-2 border-b border-workspace-border flex items-center justify-between bg-workspace-surface/50 text-xs">
            <span class="font-semibold text-workspace-text">Your transactions</span>
            <span id="${toolId}_shown" class="text-workspace-muted font-mono text-xs"></span>
          </div>
          <div class="flex-1 overflow-auto" tabindex="0" role="region" aria-label="Transactions table">
            <table class="tk-rows w-full text-left border-collapse text-xs">
              <thead class="sticky top-0 bg-workspace-surface text-workspace-muted font-mono border-b border-workspace-border text-xs">
                <tr>
                  <th class="py-2 px-3">Date</th>
                  <th class="py-2 px-3">Description</th>
                  <th class="py-2 px-3 text-right">Debit</th>
                  <th class="py-2 px-3 text-right">Credit</th>
                  <th class="py-2 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody id="${toolId}_tableBody" class="divide-y divide-workspace-border/50 text-workspace-text font-mono">
                <!-- Dynamically populated -->
              </tbody>
            </table>
          </div>
        </div>

        <!-- Export Buttons -->
        <div id="${toolId}_actions" class="tk-actions flex items-center space-x-2 pt-1">
          <button id="${toolId}_btnDownloadXlsx" class="flex-1 bg-workspace-accent hover:bg-workspace-accent/90 text-black font-semibold py-2.5 px-4 rounded-xl shadow-lg transition flex items-center justify-center space-x-2 text-xs">
            <svg aria-hidden="true" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <span>Download Excel (.xlsx)</span>
          </button>
          <button id="${toolId}_btnDownloadCsv" class="px-4 py-2.5 rounded-xl border border-workspace-border bg-workspace-surface hover:bg-workspace-border text-workspace-text font-semibold transition text-xs font-mono">
            Download CSV
          </button>
        </div>
      </div>
    </div>
  `,
  init: (toolId) => {
    const dropzone = document.getElementById(`${toolId}_dropzone`);
    const fileInput = document.getElementById(`${toolId}_fileInput`);
    const fileDetails = document.getElementById(`${toolId}_fileDetails`);
    const fileName = document.getElementById(`${toolId}_fileName`);
    const fileInfo = document.getElementById(`${toolId}_fileInfo`);
    const btnRemove = document.getElementById(`${toolId}_btnRemove`);
    const status = document.getElementById(`${toolId}_status`);
    const resultsContainer = document.getElementById(`${toolId}_resultsContainer`);
    const statCount = document.getElementById(`${toolId}_statCount`);
    const statDebits = document.getElementById(`${toolId}_statDebits`);
    const statCredits = document.getElementById(`${toolId}_statCredits`);
    const tableBody = document.getElementById(`${toolId}_tableBody`);
    const btnDownloadXlsx = document.getElementById(`${toolId}_btnDownloadXlsx`);
    const btnDownloadCsv = document.getElementById(`${toolId}_btnDownloadCsv`);
    const chkOcr = document.getElementById(`${toolId}_chkOcr`);

    let currentTransactions = [];
    let originalBaseName = 'statement';
    let loadedPdfDoc = null;
    const { parseLines, parseColumns } = window.TOOLS_REGISTRY['bank-statement-to-excel'];
    const ensurePdfJs = () => window.ensurePdfJs();

    function ensureXlsx() {
      return new Promise((resolve, reject) => {
        if (window.XLSX) return resolve(window.XLSX);
        const script = document.createElement('script');
        script.src = '/xlsx.full.min.js';
        script.onload = () => resolve(window.XLSX);
        script.onerror = () => reject(new Error('Failed to load Excel export library.'));
        document.head.appendChild(script);
      });
    }

    function ensureTesseract() {
      return new Promise((resolve, reject) => {
        if (window.Tesseract) return resolve(window.Tesseract);
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        script.integrity = 'sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F'; script.crossOrigin = 'anonymous';
        script.onload = () => resolve(window.Tesseract);
        script.onerror = () => reject(new Error('Failed to load WebAssembly OCR engine.'));
        document.head.appendChild(script);
      });
    }

    async function runWebAssemblyOcr(pdf) {
      status.classList.remove('hidden');
      status.innerHTML = `<span class="inline-block animate-spin mr-2">⟳</span> Loading the scan reader...`;
      
      const tesseract = await ensureTesseract();
      const worker = await tesseract.createWorker('eng');
      const ocrLines = [];

      try {
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          status.innerHTML = `<span class="inline-block animate-spin mr-2">⟳</span> Reading scanned page ${pageNum} of ${pdf.numPages}...`;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport }).promise;

          const { data } = await worker.recognize(canvas);
          if (data && data.lines) {
            data.lines.forEach(l => ocrLines.push(l.text));
          }
        }
      } finally {
        await worker.terminate().catch(() => {});
      }
      const read = parseLines(ocrLines);
      return Object.assign(read.map(r => ({ ...r, description: r.description || 'Scanned Transaction' })), { guessed: read.guessed });
    }

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('border-workspace-accent'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('border-workspace-accent'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('border-workspace-accent');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
    });

    btnRemove.addEventListener('click', () => {
      fileInput.value = '';
      currentTransactions = [];
      loadedPdfDoc = null;
      fileDetails.classList.add('hidden');
      resultsContainer.classList.add('hidden');
      status.classList.add('hidden');
      dropzone.classList.remove('hidden');
    });

    async function handleFile(file) {
      if (typeof validateInputFile === 'function') {
        const check = validateInputFile(file, typeof TABKIT_MAX_FILE_BYTES !== 'undefined' ? TABKIT_MAX_FILE_BYTES : 52428800, ['pdf']);
        if (!check.valid) { if (typeof showToast === 'function') showToast(check.error, 'error'); return; }
      }
      if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
        showToast('That is not a PDF. Choose a bank statement in PDF format.', 'error');
        return;
      }
      originalBaseName = file.name.replace(/\.[^/.]+$/, '');
      fileName.textContent = file.name;
      fileInfo.textContent = `${(file.size / 1024).toFixed(1)} KB`;
      dropzone.classList.add('hidden');
      fileDetails.classList.remove('hidden');
      status.classList.remove('hidden');
      resultsContainer.classList.add('hidden');

      try {
        const pdfjs = await ensurePdfJs();
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: arrayBuffer, isEvalSupported: false, cMapUrl: '/vendor/pdfjs/cmaps/', cMapPacked: true }).promise;
        loadedPdfDoc = pdf;
        fileInfo.textContent = `${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'}, ${(file.size / 1024).toFixed(1)} KB`;

        let parsedRows = [];
        let columns = null;

        // Check if user forced OCR or if we should try digital text first
        if (!chkOcr.checked) {
          status.innerHTML = `<span class="inline-block animate-spin mr-2">⟳</span> Reading your statement...`;
          const allLines = [];
          const pages = [];
          for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            pages.push(textContent.items.filter(i => i.str).map(i => ({
              str: i.str, x: i.transform[4], y: i.transform[5], width: i.width, height: i.height || Math.hypot(i.transform[2], i.transform[3])
            })));
            const items = textContent.items.map(item => ({
              str: item.str.trim(),
              x: Math.round(item.transform[4]),
              y: Math.round(item.transform[5])
            })).filter(i => i.str.length > 0);

            const lines = {};
            items.forEach(item => {
              const yKey = Object.keys(lines).find(y => Math.abs(Number(y) - item.y) <= 3);
              if (yKey) {
                lines[yKey].push(item);
              } else {
                lines[item.y] = [item];
              }
            });

            const sortedY = Object.keys(lines).map(Number).sort((a, b) => b - a);
            sortedY.forEach(y => allLines.push(lines[y].sort((a, b) => a.x - b.x).map(i => i.str).join(' ')));
          }
          columns = parseColumns(pages);
          const read = columns ? columns.rows : parseLines(allLines);
          parsedRows = Object.assign(read.map(r => ({ ...r, description: r.description || 'Transaction' })), { guessed: read.guessed });
        }

        // Auto-fallback to WebAssembly OCR if digital text yielded 0 rows or if OCR was checked
        if (parsedRows.length === 0) {
          try {
            parsedRows = await runWebAssemblyOcr(pdf);
          } catch(ocrErr) {
            console.warn('OCR processing fallback encountered issue:', ocrErr);
          }
        }

        currentTransactions = parsedRows;
        renderResults(parsedRows, columns);
      } catch (err) {
        console.error('PDF parsing error:', err);
        status.innerHTML = `<span class="text-red-400 font-semibold">Error parsing PDF:</span> ${escapeHtml(err.message || 'Could not parse text table.')}`;
      }
    }

    // A statement without a running balance can still be checked against the totals it prints at the end.
    function totalNote({ sums, total, matches }) {
      const show = (pair) => pair.map(n => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
      const [out, into] = show(sums);
      if (!total) return 'This statement prints no balance and no totals line was found. Compare the rows with your PDF.';
      if (matches) return `Debits (${out}) and credits (${into}) match the totals line on your statement.`;
      const [totalOut, totalIn] = show(total);
      return `The sums do not match the totals line on your statement. Debits: ${out} here, ${totalOut} on the statement. Credits: ${into} here, ${totalIn} on the statement. Compare the rows with your PDF.`;
    }

    function renderResults(rows, columns) {
      status.classList.add('hidden');
      resultsContainer.classList.remove('hidden');

      statCount.textContent = rows.length;

      let totalDebits = 0;
      let totalCredits = 0;

      rows.forEach(r => {
        if (typeof r.debit === 'number') totalDebits += r.debit;
        if (typeof r.credit === 'number') totalCredits += r.credit;
      });

      statDebits.textContent = `${totalDebits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      statCredits.textContent = `${totalCredits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      // Rows whose direction the balance could not confirm: named here, so the reader can compare them with the PDF.
      const unsure = rows.filter(r => r.check);
      const names = unsure.slice(0, 5).map(r => `${r.date} ${r.description}`).join('; ') + (unsure.length > 5 ? ` and ${unsure.length - 5} more` : '');
      document.getElementById(`${toolId}_shown`).textContent = [
        rows.length > 100 ? `First 100 of ${rows.length}. The download has them all.` : '',
        unsure.length ? `Please check ${unsure.length === 1 ? 'this row' : `these ${unsure.length} rows`} against the PDF, ${columns ? 'the date or the amounts are not clear' : 'the balance does not confirm money in or out'}: ${names}.` : '',
        rows.guessed ? 'Some rows have no running balance, so money in or out on them is a guess. Check the Debit and Credit columns against your PDF.' : '',
        columns ? totalNote(columns) : ''
      ].filter(Boolean).join(' ');
      document.getElementById(`${toolId}_actions`).classList.toggle('hidden', rows.length === 0);
      tableBody.replaceChildren();
      if (rows.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="5" class="py-6 text-center text-workspace-muted font-mono space-y-2">
              <p>No transactions found, either in the text or by reading the pages as images. Check that the PDF lists dates and amounts.</p>
              <button id="${toolId}_btnManualOcr" class="inline-flex items-center gap-2 mt-2 bg-workspace-accent/20 hover:bg-workspace-accent text-workspace-accent hover:text-black border border-workspace-accent/50 px-3 py-1.5 rounded-lg font-semibold transition text-xs font-mono">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="shrink-0"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg> Read the pages again
              </button>
            </td>
          </tr>
        `;
        const btnManualOcr = document.getElementById(`${toolId}_btnManualOcr`);
        if (btnManualOcr && loadedPdfDoc) {
          btnManualOcr.addEventListener('click', async () => {
            resultsContainer.classList.add('hidden');
            const ocrRows = await runWebAssemblyOcr(loadedPdfDoc);
            currentTransactions = ocrRows;
            renderResults(ocrRows);
          });
        }
        return;
      }

      rows.slice(0, 100).forEach(r => {
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-workspace-surface/50 transition-colors';
        tr.innerHTML = `
          <td class="py-1.5 px-3 whitespace-nowrap text-workspace-muted">${escapeHtml(r.date)}</td>
          <td class="py-1.5 px-3 max-w-[200px] truncate" title="${escapeHtml(r.description)}">${escapeHtml(r.description)}</td>
          <td class="py-1.5 px-3 text-right text-amber-400 font-mono tabular-nums">${typeof r.debit === 'number' ? r.debit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</td>
          <td class="py-1.5 px-3 text-right text-emerald-400 font-mono tabular-nums">${typeof r.credit === 'number' ? r.credit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</td>
          <td class="py-1.5 px-3 text-right text-workspace-muted font-mono tabular-nums">${typeof r.balance === 'number' ? r.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}</td>
        `;
        tableBody.appendChild(tr);
      });
    }

    btnDownloadXlsx.addEventListener('click', async () => {
      if (currentTransactions.length === 0) return;
      try {
        const XLSX = await ensureXlsx();
        const ws = window.TOOLS_REGISTRY['bank-statement-to-excel'].excelSheet(XLSX, currentTransactions);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
        XLSX.writeFile(wb, `${originalBaseName}_converted.xlsx`);
      } catch (err) {
        showToast('The Excel file could not be made: ' + err.message, 'error');
      }
    });

    btnDownloadCsv.addEventListener('click', () => {
      if (currentTransactions.length === 0) return;
      const headers = ['Date', 'Description', 'Debit', 'Credit', 'Balance'];
      const rows = currentTransactions.map(t => {
        const d = String(typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(t.date) : (t.date || '')).replace(/"/g, '""');
        const desc = String(typeof sanitizeSpreadsheetCell === 'function' ? sanitizeSpreadsheetCell(t.description) : (t.description || '')).replace(/"/g, '""');
        return [
          `"${d}"`,
          `"${desc}"`,
          t.debit || '',
          t.credit || '',
          typeof t.balance === 'number' ? t.balance : ''
        ];
      });
      const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${originalBaseName}_transactions.csv`;
      link.click();
      URL.revokeObjectURL(url);
    });
  }
});
