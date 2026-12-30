# POS data model proposal for Sidi review (NOT an applied migration)

This is a design brief only. No SQL has been run and no live Supabase schema has been changed.

## Core entities

### 1. Ingredient profiles
A stock identity is a **name + purpose**, not just a brand name. Examples:
- Kicap Gajah — Goreng Kuetiau
- Kicap Gajah — Bancuhan Kicap
- Nenas Slice — Burger
- Nenas Slice — Nachos

The two Kicap Gajah profiles must have independent stock balances and recipe usage.

### 2. Suppliers and price alternatives
- Supplier records identify Kedai A, Kedai B, wholesaler, etc.
- Each purchase line stores its actual supplier, item profile, purchase date, purchased quantity, purchase unit, pack size if relevant, and exact price in sen.
- Never overwrite old prices when a supplier changes price.
- A substitute supplier creates a different batch/cost source, not a replacement of the old supplier history.

### 3. Purchase batches
Every delivery/purchase creates a new batch with:
- ingredient profile
- supplier
- quantity received and remaining
- unit of stock
- total purchase price and derived cost per stock unit
- purchase date / reference / optional link to Belanja Niaga expense

Consumption must be allocated to a real batch (FIFO by default, with a manual batch override when the owner chooses a more expensive/cheaper substitute). This preserves exact supplier cost.

### 4. Recipe Menu
A menu recipe lists components used by one menu unit:
- raw ingredient quantity in simple countable units (1 egg, 1 slice, 1 pack, etc.)
- or a prepared recipe output (1 portion of Roti John filling, 1 bottle of kicap bancuhan, etc.)

No forced gram/ml workflow. Optional weight can be used only where the owner chooses it, such as portioning Roti John filling into individual packs.

### 5. Recipe Bancuhan / Prep Batch
A preparation recipe lists ingredients used to produce a measured number of finished outputs:
- kicap bancuhan → bottles / containers
- cili jeruk → jars
- inti Roti John → individual packs
- patty → individual pieces

When a batch is produced, record the **actual output count**. Deduct its inputs at that time and create prepared stock. Menu sales then consume the prepared stock. A prep recipe can also consume another prepared recipe.

### 6. POS sales and cost snapshots
Each sale stores:
- menu and quantity
- price at sale time
- recipe version at sale time
- actual ingredient / prep-batch consumption
- source purchase batch and cost per consumed unit

Historical sales must not change when today's recipe or supplier price changes.

### 7. Stock counts and variance
The system must support physical count at end of day:
- expected stock from purchases and recipe-based usage
- actual physical stock entered by the owner
- variance (shortage / surplus)
- reason and timestamp
- never silently overwrite the ledger

Show **estimated usage** and **physically verified usage** as separate figures.

## Suggested database tables

- `pos_ingredient_profiles`
- `pos_suppliers`
- `pos_supplier_items`
- `pos_purchase_batches`
- `pos_recipes`
- `pos_recipe_versions`
- `pos_recipe_components`
- `pos_prep_batches`
- `pos_stock_movements`
- `pos_sales`
- `pos_sale_items`
- `pos_sale_consumptions`
- `pos_stock_counts`
- `pos_stock_count_lines`

Every tenant-owned table should have owner identity and RLS policies matching the existing Acik Iz owner access model. No public/anon write access. Keep sensitive pricing and stock data private to the owner.

## Belanja Niaga integration constraint

The current Belanja Niaga app README says its data is stored in browser localStorage on the device, with no cloud sync or automatic backup. Therefore POS cannot safely assume it can query shared purchase records from Supabase yet. The integration needs a deliberate migration/sync path that preserves existing local records and receipt images. POS purchases should initially retain a source field so a purchase can be entered once and linked later without duplicate expense totals.

## Cost precision

- Store currency as integer sen, never floating-point money.
- Preserve supplier/batch-specific purchase cost.
- Store recipe version and cost snapshot on each sale.
- Separate theoretical recipe cost, batch production cost, and actual stock-count variance.
- Round only at display/accounting boundaries, with an explicit allocation rule for dividing a batch cost across output portions.

## Security / rollout

1. Design and review schema only.
2. Build on a non-production database or isolated development schema.
3. Enable RLS on every exposed table and test owner/non-owner access.
4. Keep POS separate from existing Order and Kedai login/session behavior until the auth design is proven.
5. No live migration, data import, or deletion without explicit review and approval.
