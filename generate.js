#!/usr/bin/env node
// CLI: node generate.js <input.csv> [output-dir]
// Produces one 2-page PDF (front/back) per CSV row, assigns a unique 5-digit
// serial (UID) to every card without one, and writes a manifest.csv mapping
// uid,name,event,amount,deadline for the whole batch.
const fs = require('fs');
const path = require('path');
const { makeCardPdf, safeFilename } = require('./carddraw');
const { toCards } = require('./csvparse');

// Assign a random unique 5-digit serial (10000-99999) to each card lacking a uid.
function assignSerials(cards) {
  const used = new Set(cards.map(c => (c.uid || '').trim()).filter(Boolean));
  for (const c of cards) {
    if ((c.uid || '').trim()) { c.uid = c.uid.trim(); continue; }
    let uid;
    do { uid = String(Math.floor(10000 + Math.random() * 90000)); } while (used.has(uid));
    used.add(uid);
    c.uid = uid;
  }
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildManifest(cards) {
  const rows = [['uid', 'name', 'event', 'amount', 'deadline']];
  for (const c of cards) rows.push([c.uid, c.name, c.event, c.amount, c.deadline]);
  return rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

async function main() {
  const [input, outDir = 'output'] = process.argv.slice(2);
  if (!input) {
    console.error('Usage: node generate.js <input.csv> [output-dir]');
    process.exit(1);
  }
  const assets = {
    fullLogoBytes: fs.readFileSync(path.join(__dirname, 'assets/logo-full.png')),
    markLogoBytes: fs.readFileSync(path.join(__dirname, 'assets/logo-mark.png')),
  };
  const { cards, warnings } = toCards(fs.readFileSync(input, 'utf8'));
  warnings.forEach(w => console.warn('WARN:', w));
  if (!cards.length) { console.error('No cards to generate.'); process.exit(1); }

  assignSerials(cards);

  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, 'manifest.csv');
  fs.writeFileSync(manifestPath, buildManifest(cards));
  const used = new Set();
  for (let i = 0; i < cards.length; i++) {
    const bytes = await makeCardPdf(cards[i], assets);
    let base = safeFilename(cards[i].name || `card_${i + 1}`);
    let file = base, n = 2;
    while (used.has(file)) file = `${base}_${n++}`;
    used.add(file);
    fs.writeFileSync(path.join(outDir, `giftcard_${file}.pdf`), bytes);
    console.log('wrote', path.join(outDir, `giftcard_${file}.pdf`));
  }
  console.log('manifest:', manifestPath);
  console.log(`${cards.length} gift cards generated in ${outDir}/`);
}

main().catch(e => { console.error(e); process.exit(1); });
