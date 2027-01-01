// Tool: excel-formula-builder
window.TOOLS_REGISTRY = window.TOOLS_REGISTRY || {};
window.TOOLS_REGISTRY['excel-formula-builder'] = Object.assign(window.TOOLS_REGISTRY['excel-formula-builder'] || {}, {
    id: 'excel-formula-builder',
    name: 'Excel Formula Builder Cheat Sheet',
    category: 'Spreadsheets',
    standaloneUrl: '/excel-formula-builder',
    description: 'Search common Excel and Google Sheets formulas and fill in the blanks.',
    render: (toolId) => `
      <div class="flex flex-col h-[480px] font-sans relative overflow-hidden">
        <div id="${toolId}_view_list" class="flex flex-col h-full space-y-3 transition-transform duration-300">
          <input id="${toolId}_search" type="text" placeholder="Search formulas (e.g. VLOOKUP, SUMIFS)..." class="w-full bg-workspace-bg border border-workspace-border rounded-lg px-2.5 py-1.5 text-base sm:text-xs font-mono text-workspace-text placeholder-workspace-muted focus:border-workspace-accent focus:outline-none" aria-label="Search formulas (e.g. VLOOKUP, SUMIFS)" />
          <div id="${toolId}_categories" class="flex flex-wrap gap-1"></div>
          <div id="${toolId}_list" class="flex-1 overflow-y-auto space-y-1.5 pr-1"></div>
        </div>

        <div id="${toolId}_view_builder" class="absolute inset-0 flex flex-col h-full bg-workspace-surface translate-x-full transition-transform duration-300 z-10">
          <div class="flex items-center gap-2 mb-3 pb-2 border-b border-workspace-border">
            <button id="${toolId}_btn_back" class="text-workspace-muted hover:text-workspace-text p-1 bg-workspace-bg rounded border border-workspace-border transition-colors">
              <svg aria-hidden="true" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
            </button>
            <div class="flex-1">
              <h4 id="${toolId}_bld_title" class="font-semibold text-workspace-accent text-sm font-mono leading-none"></h4>
              <p id="${toolId}_bld_desc" class="text-xs text-workspace-muted leading-tight mt-1"></p>
            </div>
          </div>
          <div id="${toolId}_bld_inputs" class="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs"></div>
          <div class="mt-3 pt-3 border-t border-workspace-border">
            <div class="text-xs font-mono text-workspace-muted mb-1">Generated Formula</div>
            <div class="relative">
              <textarea id="${toolId}_bld_output" aria-label="Finished formula" readonly class="w-full bg-workspace-bg border border-workspace-border rounded-lg p-2.5 pr-12 text-sm font-mono text-workspace-text focus:outline-none resize-none h-16 leading-tight"></textarea>
              <button id="${toolId}_btn_copy" class="absolute right-1.5 top-1.5 px-2 py-1 bg-workspace-surface hover:bg-workspace-borderLight border border-workspace-border text-xs font-mono text-workspace-text rounded transition">Copy</button>
            </div>
          </div>
        </div>
      </div>
    `,
    init: (toolId) => {
      const viewList = document.getElementById(`${toolId}_view_list`);
      const viewBld = document.getElementById(`${toolId}_view_builder`);
      const searchInput = document.getElementById(`${toolId}_search`);
      const catsContainer = document.getElementById(`${toolId}_categories`);
      const listContainer = document.getElementById(`${toolId}_list`);
      const bldTitle = document.getElementById(`${toolId}_bld_title`);
      const bldDesc = document.getElementById(`${toolId}_bld_desc`);
      const bldInputs = document.getElementById(`${toolId}_bld_inputs`);
      const bldOutput = document.getElementById(`${toolId}_bld_output`);
      const btnBack = document.getElementById(`${toolId}_btn_back`);
      const btnCopy = document.getElementById(`${toolId}_btn_copy`);

      let activeCat = 'All';
      let activeFormula = null;

      const EXCEL_FORMULAS = [
      { id: 'xlookup', name: 'XLOOKUP', cat: 'Lookups', desc: 'Modern search. Find a value and return a match from another array.', inputs: [{ id: 'val', label: 'Lookup Value', pl: 'A2' }, { id: 'arr1', label: 'Lookup Array (Where to search)', pl: 'Sheet2!A:A' }, { id: 'arr2', label: 'Return Array (Column with answer)', pl: 'Sheet2!C:C' }, { id: 'err', label: 'If not found (opt)', pl: '"Not Found"' }], gen: (v) => `=XLOOKUP(${v.val||'A2'}, ${v.arr1||'Sheet2!A:A'}, ${v.arr2||'Sheet2!C:C'}, ${v.err||'""'})` },
      { id: 'vlookup', name: 'VLOOKUP', cat: 'Lookups', desc: 'Classic vertical lookup.', inputs: [{ id: 'val', label: 'Lookup Value', pl: 'A2' }, { id: 'arr', label: 'Table Array', pl: 'Sheet2!A:D' }, { id: 'col', label: 'Column Index Number', pl: '2' }, { id: 'exact', label: 'Exact Match? (FALSE/0=Exact)', pl: 'FALSE' }], gen: (v) => `=VLOOKUP(${v.val||'A2'}, ${v.arr||'Sheet2!A:D'}, ${v.col||'2'}, ${v.exact||'FALSE'})` },
      { id: 'hlookup', name: 'HLOOKUP', cat: 'Lookups', desc: 'Classic horizontal lookup.', inputs: [{ id: 'val', label: 'Lookup Value', pl: 'A2' }, { id: 'arr', label: 'Table Array', pl: 'Sheet2!A1:Z5' }, { id: 'row', label: 'Row Index Number', pl: '2' }, { id: 'exact', label: 'Exact Match?', pl: 'FALSE' }], gen: (v) => `=HLOOKUP(${v.val||'A2'}, ${v.arr||'Sheet2!A1:Z5'}, ${v.row||'2'}, ${v.exact||'FALSE'})` },
      { id: 'index', name: 'INDEX', cat: 'Lookups', desc: 'Returns the value in a specific row/col.', inputs: [{ id: 'arr', label: 'Array / Range', pl: 'A1:C10' }, { id: 'row', label: 'Row Number', pl: '2' }, { id: 'col', label: 'Column Number (opt)', pl: '3' }], gen: (v) => `=INDEX(${v.arr||'A1:C10'}, ${v.row||'2'}${v.col ? `, ${v.col}` : v.arr ? '' : ', 3'})` },
      { id: 'match', name: 'MATCH', cat: 'Lookups', desc: 'Returns the position of an item in a range.', inputs: [{ id: 'val', label: 'Lookup Value', pl: 'A2' }, { id: 'arr', label: 'Lookup Array', pl: 'B:B' }, { id: 'type', label: 'Match Type (0=Exact)', pl: '0' }], gen: (v) => `=MATCH(${v.val||'A2'}, ${v.arr||'B:B'}, ${v.type||'0'})` },
      { id: 'indirect', name: 'INDIRECT', cat: 'Lookups', desc: 'Converts a text string into a valid cell reference.', inputs: [{ id: 'text', label: 'Text String / Cell ref', pl: '"A1"' }], gen: (v) => `=INDIRECT(${v.text||'"A1"'})` },
      { id: 'offset', name: 'OFFSET', cat: 'Lookups', desc: 'Returns a reference offset from a starting cell.', inputs: [{ id: 'ref', label: 'Starting Reference', pl: 'A1' }, { id: 'rows', label: 'Rows to offset', pl: '1' }, { id: 'cols', label: 'Cols to offset', pl: '1' }], gen: (v) => `=OFFSET(${v.ref||'A1'}, ${v.rows||'1'}, ${v.cols||'1'})` },
      { id: 'row', name: 'ROW', cat: 'Lookups', desc: 'Returns the row number of a reference.', inputs: [{ id: 'ref', label: 'Reference (opt)', pl: 'A1' }], gen: (v) => `=ROW(${v.ref||''})` },
      { id: 'column', name: 'COLUMN', cat: 'Lookups', desc: 'Returns the column number of a reference.', inputs: [{ id: 'ref', label: 'Reference (opt)', pl: 'A1' }], gen: (v) => `=COLUMN(${v.ref||''})` },
      { id: 'choose', name: 'CHOOSE', cat: 'Lookups', desc: 'Choose a value from a list based on an index number.', inputs: [{ id: 'idx', label: 'Index Num', pl: '2' }, { id: 'v1', label: 'Value 1', pl: '"Red"' }, { id: 'v2', label: 'Value 2', pl: '"Blue"' }], gen: (v) => `=CHOOSE(${v.idx||'2'}, ${v.v1||'"Red"'}, ${v.v2||'"Blue"'})` },
    
      { id: 'filter', name: 'FILTER', cat: 'Arrays', desc: 'Filters a range of data based on criteria.', inputs: [{ id: 'arr', label: 'Array to filter', pl: 'A2:C10' }, { id: 'inc', label: 'Include condition', pl: 'B2:B10="Yes"' }, { id: 'emp', label: 'If Empty (opt)', pl: '"None"' }], gen: (v) => `=FILTER(${v.arr||'A2:C10'}, ${v.inc||'B2:B10="Yes"'}, ${v.emp||'""'})` },
      { id: 'sort', name: 'SORT', cat: 'Arrays', desc: 'Sorts the contents of a range or array.', inputs: [{ id: 'arr', label: 'Array', pl: 'A2:C10' }, { id: 'idx', label: 'Sort Index (col number)', pl: '1' }, { id: 'ord', label: 'Order (1=Asc, -1=Desc)', pl: '1' }], gen: (v) => `=SORT(${v.arr||'A2:C10'}, ${v.idx||'1'}, ${v.ord||'1'})` },
      { id: 'sortby', name: 'SORTBY', cat: 'Arrays', desc: 'Sorts a range based on another array.', inputs: [{ id: 'arr', label: 'Array to sort', pl: 'A2:A10' }, { id: 'by', label: 'By Array', pl: 'B2:B10' }, { id: 'ord', label: 'Order (1=Asc, -1=Desc)', pl: '1' }], gen: (v) => `=SORTBY(${v.arr||'A2:A10'}, ${v.by||'B2:B10'}, ${v.ord||'1'})` },
      { id: 'unique', name: 'UNIQUE', cat: 'Arrays', desc: 'Returns a list of unique values in a list.', inputs: [{ id: 'arr', label: 'Array', pl: 'A2:A20' }], gen: (v) => `=UNIQUE(${v.arr||'A2:A20'})` },
      { id: 'transpose', name: 'TRANSPOSE', cat: 'Arrays', desc: 'Flips rows to columns or columns to rows.', inputs: [{ id: 'arr', label: 'Array / Range', pl: 'A1:B5' }], gen: (v) => `=TRANSPOSE(${v.arr||'A1:B5'})` },

      { id: 'sum', name: 'SUM', cat: 'Math', desc: 'Adds all numbers in a range.', inputs: [{ id: 'r1', label: 'Range 1', pl: 'A1:A10' }, { id: 'r2', label: 'Range 2 (opt)', pl: 'B1:B10' }], gen: (v) => `=SUM(${v.r1||'A1:A10'}${v.r2 ? `, ${v.r2}` : ''})` },
      { id: 'sumif', name: 'SUMIF', cat: 'Math', desc: 'Sums numbers based on one condition.', inputs: [{ id: 'range', label: 'Range to check', pl: 'A:A' }, { id: 'crit', label: 'Condition', pl: '">100"' }, { id: 'sumr', label: 'Sum Range (opt)', pl: 'B:B' }], gen: (v) => `=SUMIF(${v.range||'A:A'}, ${v.crit||'">100"'}${v.sumr ? `, ${v.sumr}` : ''})` },
      { id: 'sumifs', name: 'SUMIFS', cat: 'Math', desc: 'Sums numbers based on multiple conditions.', inputs: [{ id: 'sumr', label: 'Range to Sum', pl: 'C:C' }, { id: 'cr1', label: 'Criteria Range 1', pl: 'A:A' }, { id: 'c1', label: 'Condition 1', pl: '"Done"' }], gen: (v) => `=SUMIFS(${v.sumr||'C:C'}, ${v.cr1||'A:A'}, ${v.c1||'"Done"'})` },
      { id: 'sumproduct', name: 'SUMPRODUCT', cat: 'Math', desc: 'Multiplies corresponding components in arrays, and returns sum.', inputs: [{ id: 'a1', label: 'Array 1', pl: 'A2:A10' }, { id: 'a2', label: 'Array 2', pl: 'B2:B10' }], gen: (v) => `=SUMPRODUCT(${v.a1||'A2:A10'}, ${v.a2||'B2:B10'})` },
      { id: 'abs', name: 'ABS', cat: 'Math', desc: 'Returns the absolute (positive) value of a number.', inputs: [{ id: 'n', label: 'Number', pl: '-5' }], gen: (v) => `=ABS(${v.n||'-5'})` },
      { id: 'ceiling', name: 'CEILING', cat: 'Math', desc: 'Rounds a number up to the nearest multiple of significance.', inputs: [{ id: 'n', label: 'Number', pl: '2.5' }, { id: 's', label: 'Significance', pl: '1' }], gen: (v) => `=CEILING(${v.n||'2.5'}, ${v.s||'1'})` },
      { id: 'floor', name: 'FLOOR', cat: 'Math', desc: 'Rounds a number down to the nearest multiple.', inputs: [{ id: 'n', label: 'Number', pl: '2.5' }, { id: 's', label: 'Significance', pl: '1' }], gen: (v) => `=FLOOR(${v.n||'2.5'}, ${v.s||'1'})` },
      { id: 'mod', name: 'MOD', cat: 'Math', desc: 'Returns the remainder after number is divided by divisor.', inputs: [{ id: 'n', label: 'Number', pl: '5' }, { id: 'd', label: 'Divisor', pl: '2' }], gen: (v) => `=MOD(${v.n||'5'}, ${v.d||'2'})` },
      { id: 'power', name: 'POWER', cat: 'Math', desc: 'Returns the result of a number raised to a power.', inputs: [{ id: 'n', label: 'Number', pl: '5' }, { id: 'p', label: 'Power', pl: '2' }], gen: (v) => `=POWER(${v.n||'5'}, ${v.p||'2'})` },
      { id: 'sqrt', name: 'SQRT', cat: 'Math', desc: 'Returns a positive square root.', inputs: [{ id: 'n', label: 'Number', pl: '25' }], gen: (v) => `=SQRT(${v.n||'25'})` },
      { id: 'rand', name: 'RAND', cat: 'Math', desc: 'Returns a random number between 0 and 1.', inputs: [], gen: () => `=RAND()` },
      { id: 'randbetween', name: 'RANDBETWEEN', cat: 'Math', desc: 'Returns a random number between the numbers you specify.', inputs: [{ id: 'b', label: 'Bottom', pl: '1' }, { id: 't', label: 'Top', pl: '100' }], gen: (v) => `=RANDBETWEEN(${v.b||'1'}, ${v.t||'100'})` },
      { id: 'pi', name: 'PI', cat: 'Math', desc: 'Returns the value of Pi.', inputs: [], gen: () => `=PI()` },

      { id: 'count', name: 'COUNT', cat: 'Stats', desc: 'Counts how many cells contain numbers.', inputs: [{ id: 'r', label: 'Range', pl: 'A:A' }], gen: (v) => `=COUNT(${v.r||'A:A'})` },
      { id: 'counta', name: 'COUNTA', cat: 'Stats', desc: 'Counts how many cells are not empty.', inputs: [{ id: 'r', label: 'Range', pl: 'A:A' }], gen: (v) => `=COUNTA(${v.r||'A:A'})` },
      { id: 'countif', name: 'COUNTIF', cat: 'Stats', desc: 'Counts cells based on one condition.', inputs: [{ id: 'r', label: 'Range', pl: 'A:A' }, { id: 'c', label: 'Condition', pl: '"*Urgent*"' }], gen: (v) => `=COUNTIF(${v.r||'A:A'}, ${v.c||'"*Urgent*"'})` },
      { id: 'countifs', name: 'COUNTIFS', cat: 'Stats', desc: 'Counts cells based on multiple conditions.', inputs: [{ id: 'r1', label: 'Criteria Range 1', pl: 'A:A' }, { id: 'c1', label: 'Condition 1', pl: '"Done"' }], gen: (v) => `=COUNTIFS(${v.r1||'A:A'}, ${v.c1||'"Done"'})` },
      { id: 'average', name: 'AVERAGE', cat: 'Stats', desc: 'Calculates the average of numbers.', inputs: [{ id: 'r', label: 'Range', pl: 'B:B' }], gen: (v) => `=AVERAGE(${v.r||'B:B'})` },
      { id: 'averageif', name: 'AVERAGEIF', cat: 'Stats', desc: 'Average based on a condition.', inputs: [{ id: 'r', label: 'Range to check', pl: 'A:A' }, { id: 'c', label: 'Condition', pl: '"Done"' }, { id: 'ar', label: 'Average Range (opt)', pl: 'B:B' }], gen: (v) => `=AVERAGEIF(${v.r||'A:A'}, ${v.c||'"Done"'}${v.ar ? `, ${v.ar}` : ''})` },
      { id: 'median', name: 'MEDIAN', cat: 'Stats', desc: 'Returns the median of the given numbers.', inputs: [{ id: 'r', label: 'Range', pl: 'A1:A100' }], gen: (v) => `=MEDIAN(${v.r||'A1:A100'})` },
      { id: 'mode', name: 'MODE.SNGL', cat: 'Stats', desc: 'Returns the most frequently occurring number.', inputs: [{ id: 'r', label: 'Range', pl: 'A1:A100' }], gen: (v) => `=MODE.SNGL(${v.r||'A1:A100'})` },
      { id: 'stdevp', name: 'STDEV.P', cat: 'Stats', desc: 'Calculates standard deviation based on the entire population.', inputs: [{ id: 'r', label: 'Range', pl: 'A1:A100' }], gen: (v) => `=STDEV.P(${v.r||'A1:A100'})` },
      { id: 'large', name: 'LARGE', cat: 'Stats', desc: 'Returns the k-th largest value in a data set.', inputs: [{ id: 'r', label: 'Array/Range', pl: 'A1:A100' }, { id: 'k', label: 'k (e.g. 1=largest)', pl: '1' }], gen: (v) => `=LARGE(${v.r||'A1:A100'}, ${v.k||'1'})` },
      { id: 'small', name: 'SMALL', cat: 'Stats', desc: 'Returns the k-th smallest value in a data set.', inputs: [{ id: 'r', label: 'Array/Range', pl: 'A1:A100' }, { id: 'k', label: 'k (e.g. 1=smallest)', pl: '1' }], gen: (v) => `=SMALL(${v.r||'A1:A100'}, ${v.k||'1'})` },

      { id: 'pmt', name: 'PMT', cat: 'Finance', desc: 'Calculates the payment for a loan based on constant payments and rate.', inputs: [{ id: 'r', label: 'Rate (e.g. 5%/12)', pl: '0.05/12' }, { id: 'n', label: 'Nper (Total periods)', pl: '60' }, { id: 'p', label: 'Pv (Present Value/Loan amt)', pl: '20000' }], gen: (v) => `=PMT(${v.r||'0.05/12'}, ${v.n||'60'}, ${v.p||'20000'})` },
      { id: 'fv', name: 'FV', cat: 'Finance', desc: 'Returns the future value of an investment.', inputs: [{ id: 'r', label: 'Rate', pl: '0.05/12' }, { id: 'n', label: 'Nper', pl: '60' }, { id: 'p', label: 'Pmt', pl: '-100' }, { id: 'pv', label: 'Pv (opt)', pl: '-1000' }], gen: (v) => `=FV(${v.r||'0.05/12'}, ${v.n||'60'}, ${v.p||'-100'}${v.pv ? `, ${v.pv}` : ''})` },
      { id: 'pv', name: 'PV', cat: 'Finance', desc: 'Returns the present value of an investment.', inputs: [{ id: 'r', label: 'Rate', pl: '0.05/12' }, { id: 'n', label: 'Nper', pl: '60' }, { id: 'p', label: 'Pmt', pl: '100' }], gen: (v) => `=PV(${v.r||'0.05/12'}, ${v.n||'60'}, ${v.p||'100'})` },
      { id: 'rate', name: 'RATE', cat: 'Finance', desc: 'Returns the interest rate per period of an annuity.', inputs: [{ id: 'n', label: 'Nper', pl: '60' }, { id: 'p', label: 'Pmt', pl: '-100' }, { id: 'pv', label: 'Pv', pl: '5000' }], gen: (v) => `=RATE(${v.n||'60'}, ${v.p||'-100'}, ${v.pv||'5000'})` },
      { id: 'npv', name: 'NPV', cat: 'Finance', desc: 'Returns the net present value of an investment.', inputs: [{ id: 'r', label: 'Rate', pl: '0.1' }, { id: 'v1', label: 'Value 1 (Range)', pl: 'A2:A5' }], gen: (v) => `=NPV(${v.r||'0.1'}, ${v.v1||'A2:A5'})` },

      { id: 'textjoin', name: 'TEXTJOIN', cat: 'Text', desc: 'Combines text from multiple ranges with a delimiter.', inputs: [{ id: 'del', label: 'Delimiter', pl: '", "' }, { id: 'ign', label: 'Ignore Empty?', pl: 'TRUE' }, { id: 'r', label: 'Text/Range', pl: 'A1:A5' }], gen: (v) => `=TEXTJOIN(${v.del||'", "'}, ${v.ign||'TRUE'}, ${v.r||'A1:A5'})` },
      { id: 'concat', name: 'CONCAT', cat: 'Text', desc: 'Joins several text items into one (newer than CONCATENATE).', inputs: [{ id: 't1', label: 'Text 1', pl: 'A2' }, { id: 't2', label: 'Text 2', pl: 'B2' }], gen: (v) => `=CONCAT(${v.t1||'A2'}, ${v.t2||'B2'})` },
      { id: 'left', name: 'LEFT', cat: 'Text', desc: 'Extracts chars from the left side.', inputs: [{ id: 't', label: 'Text/Cell', pl: 'A2' }, { id: 'n', label: 'Number of chars', pl: '5' }], gen: (v) => `=LEFT(${v.t||'A2'}, ${v.n||'5'})` },
      { id: 'right', name: 'RIGHT', cat: 'Text', desc: 'Extracts chars from the right side.', inputs: [{ id: 't', label: 'Text/Cell', pl: 'A2' }, { id: 'n', label: 'Number of chars', pl: '3' }], gen: (v) => `=RIGHT(${v.t||'A2'}, ${v.n||'3'})` },
      { id: 'mid', name: 'MID', cat: 'Text', desc: 'Extracts chars from the middle.', inputs: [{ id: 't', label: 'Text/Cell', pl: 'A2' }, { id: 's', label: 'Start position', pl: '2' }, { id: 'n', label: 'Number of chars', pl: '4' }], gen: (v) => `=MID(${v.t||'A2'}, ${v.s||'2'}, ${v.n||'4'})` },
      { id: 'trim', name: 'TRIM', cat: 'Text', desc: 'Removes extra spaces from text.', inputs: [{ id: 't', label: 'Text/Cell', pl: 'A2' }], gen: (v) => `=TRIM(${v.t||'A2'})` },
      { id: 'clean', name: 'CLEAN', cat: 'Text', desc: 'Removes all nonprintable characters from text.', inputs: [{ id: 't', label: 'Text/Cell', pl: 'A2' }], gen: (v) => `=CLEAN(${v.t||'A2'})` },
      { id: 'substitute', name: 'SUBSTITUTE', cat: 'Text', desc: 'Replaces specific text with new text.', inputs: [{ id: 't', label: 'Text', pl: 'A2' }, { id: 'o', label: 'Old', pl: '"USD"' }, { id: 'n', label: 'New', pl: '"EUR"' }], gen: (v) => `=SUBSTITUTE(${v.t||'A2'}, ${v.o||'"USD"'}, ${v.n||'"EUR"'})` },
      { id: 'replace', name: 'REPLACE', cat: 'Text', desc: 'Replaces part of a text string based on position.', inputs: [{ id: 'ot', label: 'Old Text', pl: 'A2' }, { id: 's', label: 'Start Num', pl: '1' }, { id: 'n', label: 'Num Chars', pl: '3' }, { id: 'nt', label: 'New Text', pl: '"123"' }], gen: (v) => `=REPLACE(${v.ot||'A2'}, ${v.s||'1'}, ${v.n||'3'}, ${v.nt||'"123"'})` },
      { id: 'find', name: 'FIND', cat: 'Text', desc: 'Returns position of text (Case-sensitive).', inputs: [{ id: 'f', label: 'Find Text', pl: '"@"' }, { id: 'w', label: 'Within Text', pl: 'A2' }], gen: (v) => `=FIND(${v.f||'"@"'}, ${v.w||'A2'})` },
      { id: 'search', name: 'SEARCH', cat: 'Text', desc: 'Returns position of text (Not case-sensitive).', inputs: [{ id: 'f', label: 'Find Text', pl: '"@"' }, { id: 'w', label: 'Within Text', pl: 'A2' }], gen: (v) => `=SEARCH(${v.f||'"@"'}, ${v.w||'A2'})` },
      { id: 'len', name: 'LEN', cat: 'Text', desc: 'Returns number of chars.', inputs: [{ id: 't', label: 'Text/Cell', pl: 'A2' }], gen: (v) => `=LEN(${v.t||'A2'})` },
      { id: 'exact', name: 'EXACT', cat: 'Text', desc: 'Checks if two strings are exactly the same.', inputs: [{ id: 't1', label: 'Text 1', pl: 'A2' }, { id: 't2', label: 'Text 2', pl: 'B2' }], gen: (v) => `=EXACT(${v.t1||'A2'}, ${v.t2||'B2'})` },
      { id: 'upper', name: 'UPPER', cat: 'Text', desc: 'To uppercase.', inputs: [{ id: 't', label: 'Text', pl: 'A2' }], gen: (v) => `=UPPER(${v.t||'A2'})` },
      { id: 'lower', name: 'LOWER', cat: 'Text', desc: 'To lowercase.', inputs: [{ id: 't', label: 'Text', pl: 'A2' }], gen: (v) => `=LOWER(${v.t||'A2'})` },
      { id: 'proper', name: 'PROPER', cat: 'Text', desc: 'Capitalizes first letters.', inputs: [{ id: 't', label: 'Text', pl: 'A2' }], gen: (v) => `=PROPER(${v.t||'A2'})` },
      { id: 'text', name: 'TEXT', cat: 'Text', desc: 'Formats a number and converts it to text.', inputs: [{ id: 'v', label: 'Value', pl: 'A2' }, { id: 'f', label: 'Format code', pl: '"$0.00"' }], gen: (v) => `=TEXT(${v.v||'A2'}, ${v.f||'"$0.00"'})` },

      { id: 'if', name: 'IF', cat: 'Logic', desc: 'Checks a condition, returns one value if true, another if false.', inputs: [{ id: 'l', label: 'Logical Test', pl: 'A2>100' }, { id: 't', label: 'If True', pl: '"High"' }, { id: 'f', label: 'If False', pl: '"Low"' }], gen: (v) => `=IF(${v.l||'A2>100'}, ${v.t||'"High"'}, ${v.f||'"Low"'})` },
      { id: 'ifs', name: 'IFS', cat: 'Logic', desc: 'Checks multiple conditions in order.', inputs: [{ id: 'l1', label: 'Test 1', pl: 'A2>90' }, { id: 'r1', label: 'Result 1', pl: '"A"' }, { id: 'l2', label: 'Test 2', pl: 'A2>80' }, { id: 'r2', label: 'Result 2', pl: '"B"' }], gen: (v) => `=IFS(${v.l1||'A2>90'}, ${v.r1||'"A"'}, ${v.l2||'A2>80'}, ${v.r2||'"B"'})` },
      { id: 'iferror', name: 'IFERROR', cat: 'Logic', desc: 'Returns fallback if a formula throws an error.', inputs: [{ id: 'v', label: 'Value / Formula', pl: 'A2/B2' }, { id: 'e', label: 'If Error', pl: '0' }], gen: (v) => `=IFERROR(${v.v||'A2/B2'}, ${v.e||'0'})` },
      { id: 'ifna', name: 'IFNA', cat: 'Logic', desc: 'Returns fallback specifically for #N/A errors.', inputs: [{ id: 'v', label: 'Value / Formula', pl: 'VLOOKUP(D1, A1:B10, 2, FALSE)' }, { id: 'e', label: 'If N/A', pl: '"Not Found"' }], gen: (v) => `=IFNA(${v.v||'VLOOKUP(D1, A1:B10, 2, FALSE)'}, ${v.e||'"Not Found"'})` },
      { id: 'and', name: 'AND', cat: 'Logic', desc: 'TRUE if all arguments are true.', inputs: [{ id: 'l1', label: 'Logical 1', pl: 'A2>10' }, { id: 'l2', label: 'Logical 2', pl: 'B2<50' }], gen: (v) => `=AND(${v.l1||'A2>10'}, ${v.l2||'B2<50'})` },
      { id: 'or', name: 'OR', cat: 'Logic', desc: 'TRUE if any argument is true.', inputs: [{ id: 'l1', label: 'Logical 1', pl: 'A2="Y"' }, { id: 'l2', label: 'Logical 2', pl: 'B2="Y"' }], gen: (v) => `=OR(${v.l1||'A2="Y"'}, ${v.l2||'B2="Y"'})` },
      { id: 'not', name: 'NOT', cat: 'Logic', desc: 'Changes FALSE to TRUE, or TRUE to FALSE.', inputs: [{ id: 'l', label: 'Logical', pl: 'A2="Red"' }], gen: (v) => `=NOT(${v.l||'A2="Red"'})` },

      { id: 'today', name: 'TODAY', cat: 'Date/Time', desc: 'Returns the current date.', inputs: [], gen: () => `=TODAY()` },
      { id: 'now', name: 'NOW', cat: 'Date/Time', desc: 'Returns the current date and time.', inputs: [], gen: () => `=NOW()` },
      { id: 'date', name: 'DATE', cat: 'Date/Time', desc: 'Creates a valid date from year, month, day.', inputs: [{ id: 'y', label: 'Year', pl: '2026' }, { id: 'm', label: 'Month', pl: '10' }, { id: 'd', label: 'Day', pl: '6' }], gen: (v) => `=DATE(${v.y||'2026'}, ${v.m||'10'}, ${v.d||'6'})` },
      { id: 'time', name: 'TIME', cat: 'Date/Time', desc: 'Creates a valid time from hour, min, sec.', inputs: [{ id: 'h', label: 'Hour', pl: '12' }, { id: 'm', label: 'Minute', pl: '30' }, { id: 's', label: 'Second', pl: '0' }], gen: (v) => `=TIME(${v.h||'12'}, ${v.m||'30'}, ${v.s||'0'})` },
      { id: 'year', name: 'YEAR', cat: 'Date/Time', desc: 'Extracts the year from a date.', inputs: [{ id: 'd', label: 'Date/Cell', pl: 'A2' }], gen: (v) => `=YEAR(${v.d||'A2'})` },
      { id: 'month', name: 'MONTH', cat: 'Date/Time', desc: 'Extracts the month from a date (1-12).', inputs: [{ id: 'd', label: 'Date/Cell', pl: 'A2' }], gen: (v) => `=MONTH(${v.d||'A2'})` },
      { id: 'day', name: 'DAY', cat: 'Date/Time', desc: 'Extracts the day from a date (1-31).', inputs: [{ id: 'd', label: 'Date/Cell', pl: 'A2' }], gen: (v) => `=DAY(${v.d||'A2'})` },
      { id: 'weekday', name: 'WEEKDAY', cat: 'Date/Time', desc: 'Returns the day of the week as a number.', inputs: [{ id: 'd', label: 'Date/Cell', pl: 'A2' }, { id: 't', label: 'Return Type (opt, 2=Mon-Sun)', pl: '2' }], gen: (v) => `=WEEKDAY(${v.d||'A2'}${v.t ? `, ${v.t}` : ''})` },
      { id: 'weeknum', name: 'WEEKNUM', cat: 'Date/Time', desc: 'Returns the week number of the year.', inputs: [{ id: 'd', label: 'Date/Cell', pl: 'A2' }], gen: (v) => `=WEEKNUM(${v.d||'A2'})` },
      { id: 'datedif', name: 'DATEDIF', cat: 'Date/Time', desc: 'Days, months, or years between two dates.', inputs: [{ id: 's', label: 'Start Date', pl: 'A2' }, { id: 'e', label: 'End Date', pl: 'B2' }, { id: 'u', label: 'Unit ("Y", "M", "D")', pl: '"D"' }], gen: (v) => `=DATEDIF(${v.s||'A2'}, ${v.e||'B2'}, ${v.u||'"D"'})` },
      { id: 'networkdays', name: 'NETWORKDAYS', cat: 'Date/Time', desc: 'Number of whole working days between dates.', inputs: [{ id: 's', label: 'Start Date', pl: 'A2' }, { id: 'e', label: 'End Date', pl: 'B2' }, { id: 'h', label: 'Holidays (opt)', pl: 'H1:H10' }], gen: (v) => `=NETWORKDAYS(${v.s||'A2'}, ${v.e||'B2'}${v.h ? `, ${v.h}` : ''})` },
      { id: 'workday', name: 'WORKDAY', cat: 'Date/Time', desc: 'Returns a date X working days in the future.', inputs: [{ id: 's', label: 'Start Date', pl: 'A2' }, { id: 'd', label: 'Days to Add', pl: '15' }], gen: (v) => `=WORKDAY(${v.s||'A2'}, ${v.d||'15'})` },
      { id: 'eomonth', name: 'EOMONTH', cat: 'Date/Time', desc: 'Returns the last day of a month.', inputs: [{ id: 's', label: 'Start Date', pl: 'A2' }, { id: 'm', label: 'Months to add/sub (0=current)', pl: '0' }], gen: (v) => `=EOMONTH(${v.s||'A2'}, ${v.m||'0'})` },
      { id: 'edate', name: 'EDATE', cat: 'Date/Time', desc: 'Returns the exact date X months before/after start.', inputs: [{ id: 's', label: 'Start Date', pl: 'A2' }, { id: 'm', label: 'Months', pl: '6' }], gen: (v) => `=EDATE(${v.s||'A2'}, ${v.m||'6'})` },

      { id: 'isnumber', name: 'ISNUMBER', cat: 'Info', desc: 'Returns TRUE if the value is a number.', inputs: [{ id: 'v', label: 'Value/Cell', pl: 'A2' }], gen: (v) => `=ISNUMBER(${v.v||'A2'})` },
      { id: 'istext', name: 'ISTEXT', cat: 'Info', desc: 'Returns TRUE if the value is text.', inputs: [{ id: 'v', label: 'Value/Cell', pl: 'A2' }], gen: (v) => `=ISTEXT(${v.v||'A2'})` },
      { id: 'isblank', name: 'ISBLANK', cat: 'Info', desc: 'Returns TRUE if the cell is completely empty.', inputs: [{ id: 'v', label: 'Cell', pl: 'A2' }], gen: (v) => `=ISBLANK(${v.v||'A2'})` },
      { id: 'iserror', name: 'ISERROR', cat: 'Info', desc: 'Returns TRUE if the value is any error.', inputs: [{ id: 'v', label: 'Value/Formula', pl: 'A2' }], gen: (v) => `=ISERROR(${v.v||'A2'})` },
      { id: 'isna', name: 'ISNA', cat: 'Info', desc: 'Returns TRUE if the value is specifically the #N/A error.', inputs: [{ id: 'v', label: 'Value/Formula', pl: 'A2' }], gen: (v) => `=ISNA(${v.v||'A2'})` },
      { id: 'type', name: 'TYPE', cat: 'Info', desc: 'Returns a number indicating the data type of a value.', inputs: [{ id: 'v', label: 'Value', pl: 'A2' }], gen: (v) => `=TYPE(${v.v||'A2'})` }
    ];

      const categories = ['All', ...new Set(EXCEL_FORMULAS.map(f => f.cat))];
      if (catsContainer) {
        catsContainer.innerHTML = categories.map(c => 
          `<button data-cat="${c}" class="px-2 py-0.5 rounded text-xs font-mono border ${c === 'All' ? 'bg-workspace-surface border-workspace-border text-workspace-accent' : 'bg-workspace-bg border-transparent text-workspace-muted hover:text-workspace-text'} transition-colors">${c}</button>`
        ).join('');

        catsContainer.querySelectorAll('button').forEach(btn => {
          btn.onclick = () => {
            catsContainer.querySelectorAll('button').forEach(b => {
              b.className = `px-2 py-0.5 rounded text-xs font-mono border ${b.dataset.cat === btn.dataset.cat ? 'bg-workspace-surface border-workspace-border text-workspace-accent' : 'bg-workspace-bg border-transparent text-workspace-muted hover:text-workspace-text'} transition-colors`;
            });
            activeCat = btn.dataset.cat;
            renderList();
          };
        });
      }

      function renderList() {
        if (!searchInput || !listContainer) return;
        const q = searchInput.value.toLowerCase().trim();
        const filtered = EXCEL_FORMULAS.filter(f => {
          const matchCat = activeCat === 'All' || f.cat === activeCat;
          const matchQ = f.name.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q);
          return matchCat && matchQ;
        });

        if (!filtered.length) {
          listContainer.innerHTML = `<div class="text-xs font-mono text-workspace-muted p-2">No formulas found.</div>`;
          return;
        }

        listContainer.innerHTML = filtered.map(f => `
          <button data-fid="${f.id}" class="w-full text-left p-2 rounded-lg bg-workspace-surface border border-workspace-border hover:border-workspace-accent/50 group transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-workspace-text group-hover:text-workspace-accent font-mono text-xs">${f.name}</span>
              <span class="text-xs px-1.5 py-0.5 rounded bg-workspace-bg text-workspace-muted">${f.cat}</span>
            </div>
            <div class="text-xs text-workspace-muted mt-1 leading-tight line-clamp-1">${f.desc}</div>
          </button>
        `).join('');

        listContainer.querySelectorAll('button[data-fid]').forEach(btn => {
          btn.onclick = () => openBuilder(btn.dataset.fid);
        });
      }

      function openBuilder(fid) {
        activeFormula = EXCEL_FORMULAS.find(f => f.id === fid);
        if (!activeFormula) return;
        if (bldTitle) bldTitle.textContent = activeFormula.name;
        if (bldDesc) bldDesc.textContent = activeFormula.desc;

        if (bldInputs) {
          if (activeFormula.inputs.length === 0) {
            bldInputs.innerHTML = `<div class="text-xs text-workspace-muted font-mono italic p-2">No arguments required for this formula.</div>`;
          } else {
            bldInputs.innerHTML = activeFormula.inputs.map(inp => `
              <div>
                <label for="${toolId}_inp_${inp.id}" class="block text-xs font-mono text-workspace-muted mb-0.5">${inp.label}</label>
                <input id="${toolId}_inp_${inp.id}" type="text" placeholder="e.g. ${inp.pl.replace(/"/g, '&quot;')}" class="w-full bg-workspace-bg border border-workspace-border rounded p-1.5 text-workspace-text focus:border-workspace-accent focus:outline-none font-mono" aria-label="e.g." />
              </div>
            `).join('');

            activeFormula.inputs.forEach(inp => {
              const inputEl = document.getElementById(`${toolId}_inp_${inp.id}`);
              if (inputEl) inputEl.addEventListener('input', updateOutput);
            });
          }
        }

        updateOutput();
        if (viewList) viewList.classList.add('-translate-x-full');
        if (viewBld) viewBld.classList.remove('translate-x-full');
      }

      function updateOutput() {
        if (!activeFormula || !bldOutput) return;
        const vals = {};
        activeFormula.inputs.forEach(inp => {
          const el = document.getElementById(`${toolId}_inp_${inp.id}`);
          vals[inp.id] = el ? el.value.trim() : '';
        });
        bldOutput.value = activeFormula.gen(vals);
      }

      if (btnBack) {
        btnBack.onclick = () => {
          if (viewList) viewList.classList.remove('-translate-x-full');
          if (viewBld) viewBld.classList.add('translate-x-full');
          activeFormula = null;
        };
      }

      if (btnCopy) {
        btnCopy.onclick = () => {
          if (bldOutput && bldOutput.value) {
            navigator.clipboard.writeText(bldOutput.value);
            showToast('Formula copied to clipboard!');
          }
        };
      }

      if (searchInput) searchInput.addEventListener('input', renderList);
      renderList();
    }
  });
