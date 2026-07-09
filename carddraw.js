// Shared gift-card PDF rendering. Works in browser (PDFLib global) and Node (require('pdf-lib')).
// One card = one PDF with 2 pages: page 1 front (full logo + fields), page 2 back (mark logo only).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('pdf-lib'));
  else root.CardDraw = factory(root.PDFLib);
})(typeof self !== 'undefined' ? self : this, function (PDFLib) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;

  // CR80 card: 85.6 x 54 mm
  const MM = 2.834645669;
  const W = 85.6 * MM;
  const H = 54 * MM;

  const BLUE = rgb(0x24 / 255, 0xab / 255, 0xe2 / 255);
  const GRAY = rgb(0x58 / 255, 0x59 / 255, 0x5b / 255);
  const DARK = rgb(0x22 / 255, 0x22 / 255, 0x22 / 255);

  // Full logo 1459x271, mark 1294x880
  const FULL_AR = 1459 / 271;
  const MARK_AR = 1294 / 880;

  function fitText(font, text, maxSize, maxWidth, minSize) {
    let size = maxSize;
    while (size > (minSize || 5) && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.25;
    return size;
  }

  function drawCentered(page, text, font, size, y, color, charSpace) {
    let width = font.widthOfTextAtSize(text, size);
    if (charSpace) width += charSpace * (text.length - 1);
    if (!charSpace) {
      page.drawText(text, { x: (W - width) / 2, y, size, font, color });
      return;
    }
    let x = (W - width) / 2;
    for (const ch of text) {
      page.drawText(ch, { x, y, size, font, color });
      x += font.widthOfTextAtSize(ch, size) + charSpace;
    }
  }

  // Wrap text into at most maxLines lines that each fit maxWidth at given size.
  function wrap(font, text, size, maxWidth, maxLines) {
    const words = text.split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const attempt = cur ? cur + ' ' + w : w;
      if (font.widthOfTextAtSize(attempt, size) <= maxWidth) cur = attempt;
      else { if (cur) lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, maxLines);
  }

  // data: { name, event, amount, deadline, uid }
  // assets: { fullLogoBytes, markLogoBytes } (Uint8Array/ArrayBuffer of the PNGs)
  async function makeCardPdf(data, assets) {
    const doc = await PDFDocument.create();
    const helv = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fullLogo = await doc.embedPng(assets.fullLogoBytes);
    const markLogo = await doc.embedPng(assets.markLogoBytes);

    // ---------- FRONT ----------
    // Vertically centered stack: name / organization / "$150 GIFT CARD",
    // with the full logo anchored at the bottom.
    const front = doc.addPage([W, H]);

    const logoW = 104;
    const logoH = logoW / FULL_AR;
    const logoY = 13;
    front.drawImage(fullLogo, { x: (W - logoW) / 2, y: logoY, width: logoW, height: logoH });

    const name = (data.name || '').trim();
    const event = (data.event || '').trim();
    const amtRaw = String(data.amount == null ? '' : data.amount).trim();
    const amount = amtRaw && /^[\d.,]+$/.test(amtRaw) ? '$' + amtRaw.replace(/[.,]0+$/, '') : amtRaw;
    const headline = amount ? amount + ' GIFT CARD' : 'GIFT CARD';

    // Build the text stack top-to-bottom, then center it between the top
    // edge and the logo.
    const stack = [];
    if (name) {
      const size = fitText(bold, name, 12, W - 44, 7);
      stack.push({ text: name, font: bold, size, color: DARK, gapAfter: event ? 6 : 13 });
    }
    if (event) {
      const lines = wrap(helv, event, 6, W - 44, 2);
      lines.forEach((line, i) => {
        stack.push({ text: line, font: helv, size: 6, color: GRAY, gapAfter: i < lines.length - 1 ? 3 : 13 });
      });
    }
    const hSize = fitText(bold, headline, 13, W - 44, 9);
    stack.push({ text: headline, font: bold, size: hSize, color: BLUE, charSpace: 0.6, gapAfter: 0 });

    const stackH = stack.reduce((sum, it) => sum + it.size + it.gapAfter, 0);
    const zoneBottom = logoY + logoH + 8;
    const zoneTop = H - 12;
    let cursor = (zoneBottom + zoneTop) / 2 + stackH / 2;
    for (const it of stack) {
      cursor -= it.size;
      drawCentered(front, it.text, it.font, it.size, cursor, it.color, it.charSpace);
      cursor -= it.gapAfter;
    }

    // Serial (bottom-left) and deadline (bottom-right), so the back stays
    // identical across all cards.
    const uid = (data.uid == null ? '' : String(data.uid)).trim();
    if (uid) front.drawText('N° ' + uid, { x: 10, y: 8, size: 5.5, font: helv, color: GRAY });
    const deadline = (data.deadline || '').trim();
    if (deadline) {
      const t = 'Valid until ' + deadline;
      front.drawText(t, { x: W - 10 - helv.widthOfTextAtSize(t, 5.5), y: 8, size: 5.5, font: helv, color: GRAY });
    }

    // ---------- BACK ---------- (static: logo only, no per-card data)
    const back = doc.addPage([W, H]);
    const mw = 82;
    const mh = mw / MARK_AR;
    back.drawImage(markLogo, { x: (W - mw) / 2, y: (H - mh) / 2, width: mw, height: mh });

    return doc.save();
  }

  function safeFilename(s) {
    return s.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_') || 'card';
  }

  return { makeCardPdf, safeFilename, W, H };
});
