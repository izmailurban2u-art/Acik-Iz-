# Acik Iz POS — Foundation

This folder is an isolated POS prototype. It does not replace the current Belanja Niaga / Belanja Rumah app at the repository root.

## Current prototype modules

- `index.html` — mobile-first POS navigation and screens.
- `pos.css` — responsive layout.
- `app.js` — prototype state and workflows.
- `manifest.webmanifest` / `sw.js` — installable offline shell.

## Business model

1. **Ingredient stock identity is purpose-specific.** The same product can be registered more than once when its use differs (e.g. Kicap Gajah — Goreng Kuetiau; Kicap Gajah — Bancuhan Kicap).
2. **Purchases are batches.** Each incoming batch stores supplier, date, quantity, unit price and note. Alternative shops remain separate purchase records, not blended into one supplier price.
3. **Recipe Menu** defines the components consumed by one sold menu item.
4. **Recipe Bancuhan / Batch** defines ingredients consumed to produce a number of finished portions, bottles, packs or patties.
5. **Batch production** records the actual number of finished portions produced. Ingredient usage is deducted at production time; menu sales consume the prepared batch stock.
6. **Reports** show sales by menu, recipe-based usage and remaining prepared batch stock.

## Accuracy rules for the production version

- Estimated usage from recipes must be visibly separated from physical stock counts.
- Physical stock count and variance adjustment are available for raw ingredient profiles; prep-output stocktake and deeper variance reporting remain to be added.
- Prototype sales and prep production now allocate ingredient consumption to actual purchase batches using FIFO and store cost snapshots; production still needs tests and a manual batch override for selected substitutes.
- Every correction must create an audit record; do not silently overwrite purchase, recipe, stock or sale history.
- Store money as integer sen in the production database; round only for display.
- Recipe versions must be effective-dated so historical sales retain the recipe and costs that applied at the time.
- Supplier alternatives and price histories must remain individually queryable.
- POS and Belanja Niaga must share a secure database model; do not rely on localStorage as the production source of truth.

## Not production-ready yet

This prototype currently stores demo data in browser localStorage. It has no Supabase connection, owner authentication, shared sync, receipt printing, cash drawer/payment reconciliation, prep-output stocktake, manual batch override, or integration with Belanja Niaga. FIFO batch allocation and physical count adjustment are prototype logic and still require scenario testing. Do not use it for live sales or treat its costs as final until these items are implemented and tested.

Existing Belanja Niaga and Belanja Rumah screens and data are not modified by this isolated folder.
