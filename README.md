# Maison du Ski — Gift Card Generator

Generates print-ready gift cards for Maison du Ski. Each card is a 2-page PDF at CR80 size (85.6 x 54 mm): page 1 front (recipient, amount, validity, serial, logo), page 2 back (mark logo only, identical on every card).

## Web app (primary)

Open `index.html` — double-click it (works over `file://`) or serve the folder. No build step.

- Fill the table: Name, Organization/Event (optional), Amount, Valid until, Serial.
- Serial auto-fills with a unique 5-digit number when you type a name or amount. Editable; `↻` regenerates it.
- **Generate PDFs**: 1 filled row downloads `giftcard_<Name>.pdf` directly; multiple rows download `maison-du-ski-giftcards.zip` containing one PDF per card plus `manifest.csv`.
- **Import CSV** (secondary): file picker or paste box appends rows. Rows without a serial get one assigned.
- **Download CSV template**: header `name,event,amount,deadline,uid` + one example row.
- **Export table as CSV**: save the current batch to re-import later.
- Live preview shows the front/back of the focused or first filled row.

Requires internet on first load (pdf-lib and JSZip come from unpkg CDN). Logos are embedded locally in `assets.js`, so no server or image hosting is needed.

## CLI

    node generate.js <input.csv> [output-dir]

One 2-page PDF per row, written to `output-dir` (default `output/`). Also writes `manifest.csv` there.

## CSV format

Header row with any of these column names (case-insensitive):

- **name** — recipient (also: nom, recipient, winner, athlete)
- **event** — organization/event, optional (also: organization, org, category)
- **amount** — value (also: montant, value, prize, prix)
- **deadline** — valid until (also: expiration, expiry, validity, date)
- **uid** — serial, optional (also: serial, code)

If no header is recognized, columns are assumed to be name, event, amount, deadline in order.

## Serials & manifest

Every card gets a unique 5-digit serial (10000–99999). If a `uid` is supplied in the CSV it is kept; otherwise one is assigned, unique within the batch. The serial prints on the front bottom-left as `N° 12345`; the back carries no per-card data so it can be preprinted in bulk.

`manifest.csv` (columns `uid,name,event,amount,deadline`) is written alongside the PDFs so issued serials can be tracked. Both the CLI and the web app (in the ZIP) produce it.
