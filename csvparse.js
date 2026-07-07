// Minimal CSV parser + header mapping shared by web app and CLI.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CsvParse = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // RFC-4180-ish: quoted fields, escaped quotes, CRLF.
  function parseCsv(text) {
    const rows = [];
    let row = [], field = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        rows.push(row); row = [];
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim() !== ''));
  }

  const ALIASES = {
    name: ['name', 'nom', 'recipient', 'winner', 'athlete'],
    event: ['event', 'organization', 'organisation', 'org', 'org/event', 'organization/event', 'evenement', 'événement', 'category'],
    amount: ['amount', 'montant', 'value', 'prize', 'prix'],
    deadline: ['deadline', 'expiration', 'expiry', 'expires', 'valid until', 'validity', 'date'],
    uid: ['uid', 'serial', 'serial number', 'serial no', 'n°', 'no', 'code'],
  };

  // Returns { cards: [{name,event,amount,deadline}], warnings: [] }
  function toCards(text) {
    const rows = parseCsv(text);
    const warnings = [];
    if (!rows.length) return { cards: [], warnings: ['No rows found.'] };

    const header = rows[0].map(h => h.trim().toLowerCase());
    const idx = {};
    for (const key of Object.keys(ALIASES)) {
      // uid aliases are short/ambiguous (no, code) so match exactly; others allow prefix.
      const exact = key === 'uid';
      idx[key] = header.findIndex(h => ALIASES[key].some(a => exact ? h === a : (h === a || h.startsWith(a))));
    }

    let dataRows = rows.slice(1);
    if (idx.name === -1 && idx.amount === -1) {
      // No recognizable header: assume column order name,event,amount,deadline
      warnings.push('No header row detected; assuming columns are name, event, amount, deadline.');
      idx.name = 0; idx.event = 1; idx.amount = 2; idx.deadline = 3;
      dataRows = rows;
    }

    const cards = dataRows.map(r => ({
      name: idx.name >= 0 ? (r[idx.name] || '').trim() : '',
      event: idx.event >= 0 ? (r[idx.event] || '').trim() : '',
      amount: idx.amount >= 0 ? (r[idx.amount] || '').trim() : '',
      deadline: idx.deadline >= 0 ? (r[idx.deadline] || '').trim() : '',
      uid: idx.uid >= 0 ? (r[idx.uid] || '').trim() : '',
    })).filter(c => c.name || c.amount);

    return { cards, warnings };
  }

  return { parseCsv, toCards };
});
