/* Acik Iz Belanja Niaga — Supabase sync
   Uses the same persisted owner session as System Kedai (shared GitHub Pages origin).
   Belanja Rumah remains local and is never sent to Supabase.
*/
(() => {
  const OWNER_ID = "ff8e6bcf-d733-48db-b11c-c9ec2aced5f8";
  const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
  const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";
  const cloud = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const RESET_KEY = "acikIzOpeningStockReset_2027_01_01_v1";
  const oldCatalogue = JSON.parse(JSON.stringify(catalogue));
  const sharedCategoryMap = {};
  for (const [cat, items] of Object.entries(oldCatalogue)) {
    for (const item of items) {
      const name = String(item[0]).toLowerCase();
      (sharedCategoryMap[name] ||= []).push(cat);
    }
  }

  let cloudReady = false;
  let starting = false;
  let itemByKey = new Map();
  let receiptById = new Map();

  const banner = document.createElement("section");
  banner.id = "cloudStatus";
  banner.className = "panel";
  banner.style.cssText = "border-left:4px solid #b91c1c;font-size:13px;line-height:1.5";
  banner.innerHTML = "Menyemak sambungan akaun...";
  document.querySelector("main").prepend(banner);

  function showStatus(html, good = false) {
    banner.style.borderLeftColor = good ? "#166534" : "#b91c1c";
    banner.innerHTML = html;
  }

  function resetOldNiagaOnce() {
    if (localStorage.getItem(RESET_KEY)) return;
    expenses = expenses.filter(x => x.kind !== "Niaga");
    localStorage.setItem("acikIzExpenses", JSON.stringify(expenses));
    for (const key of Object.keys(stockBook)) delete stockBook[key];
    saveStock();
    localStorage.setItem(RESET_KEY, "1");
  }

  function factorInfo(category, name, unit) {
    const rule = packRules[category + "::" + name];
    const purchaseUnit = rule?.purchaseUnit || unit || "unit";
    const sourceUnit = rule?.stockUnit || unit || "unit";
    let unitAsas = "unit";
    let factor = Number(rule?.perPack ?? 1);
    if (sourceUnit === "kg") {
      unitAsas = "g";
      factor *= 1000;
    } else if (sourceUnit === "g") {
      unitAsas = "g";
    } else if (sourceUnit === "ml") {
      unitAsas = "ml";
    } else if (sourceUnit === "l") {
      unitAsas = "ml";
      factor *= 1000;
    } else if (!rule && unit === "kg") {
      unitAsas = "g";
      factor = 1000;
    } else if (!rule && unit === "g") {
      unitAsas = "g";
      factor = 1;
    } else if (!rule && unit === "ml") {
      unitAsas = "ml";
      factor = 1;
    } else if (!rule && unit === "l") {
      unitAsas = "ml";
      factor = 1000;
    }
    return { unitAsas, purchaseUnit, factor: Math.max(0.001, Number(factor) || 1) };
  }

  function seedRowsFromLocal() {
    const rows = new Map();
    for (const [category, items] of Object.entries(catalogue)) {
      for (const [name, price, unit] of items) {
        const key = String(name).toLowerCase().trim();
        if (!key || rows.has(key)) continue;
        const info = factorInfo(category, name, unit);
        const saved = priceBook[keyFor(category, name)];
        rows.set(key, {
          nama: name,
          kategori: category,
          unit_asas: info.unitAsas,
          unit_beli_default: info.purchaseUnit,
          faktor_default: info.factor,
          harga_terakhir: saved?.lastPrice ?? (price == null ? null : Number(price))
        });
      }
    }
    for (const [category, items] of Object.entries(customItems)) {
      for (const item of items || []) {
        const name = String(item.name || "").trim();
        const key = name.toLowerCase();
        if (!key || rows.has(key)) continue;
        const info = factorInfo(category, name, item.unit || "unit");
        const saved = priceBook[keyFor(category, name)];
        rows.set(key, {
          nama: name,
          kategori: category,
          unit_asas: info.unitAsas,
          unit_beli_default: info.purchaseUnit,
          faktor_default: info.factor,
          harga_terakhir: saved?.lastPrice ?? (item.price == null ? null : Number(item.price))
        });
      }
    }
    return [...rows.values()];
  }

  async function ensureCatalogue() {
    const { data: existing, error } = await cloud.from("niaga_barang")
      .select("id,nama,kategori,unit_asas,aktif,unit_beli_default,faktor_default,harga_terakhir");
    if (error) throw error;
    const names = new Set((existing || []).map(x => String(x.nama).toLowerCase().trim()));
    const missing = seedRowsFromLocal().filter(x => !names.has(x.nama.toLowerCase().trim()));
    if (missing.length) {
      const { error: insertError } = await cloud.from("niaga_barang").insert(missing);
      if (insertError) throw insertError;
    }
    // The custom catalogue is now held in Supabase, not only in this browser.
    for (const key of Object.keys(customItems)) delete customItems[key];
    savePriceStores();
  }

  function populateCatalogue(rows) {
    for (const key of Object.keys(catalogue)) delete catalogue[key];
    itemByKey = new Map();
    for (const row of rows) {
      const category = row.kategori || "Belum dikategorikan";
      const unit = row.unit_beli_default || "unit";
      const price = row.harga_terakhir == null ? null : Number(row.harga_terakhir);
      const catsForItem = sharedNames.has(String(row.nama).toLowerCase())
        ? (sharedCategoryMap[String(row.nama).toLowerCase()] || [category])
        : [category];
      for (const cat of catsForItem) {
        (catalogue[cat] ||= []).push([row.nama, price, unit]);
      }
      const key = keyFor(category, row.nama);
      itemByKey.set(key, row);
      if (price != null) {
        const state = priceBook[key] || { history: [] };
        state.lastPrice = price;
        state.unit = unit;
        state.history ||= [];
        priceBook[key] = state;
      }
    }
    cats.Niaga = Object.keys(catalogue).sort((a,b) => a === "Gas Masak" ? 1 : b === "Gas Masak" ? -1 : a.localeCompare(b, "ms"));
    savePriceStores();
  }

  async function loadCloudData() {
    const [itemsResult, purchasesResult, balancesResult] = await Promise.all([
      cloud.from("niaga_barang")
        .select("id,nama,kategori,unit_asas,aktif,unit_beli_default,faktor_default,harga_terakhir")
        .eq("aktif", true).order("kategori").order("nama"),
      cloud.from("niaga_belian")
        .select("id,barang_id,tarikh,jenis_belian,kuantiti,unit_beli,faktor,jumlah_harga,pembekal,dibatalkan,dicipta,resit_id,kaedah_bayaran")
        .order("tarikh").order("dicipta"),
      cloud.from("niaga_baki")
        .select("id,nama,unit_asas,aktif,baki")
    ]);
    if (itemsResult.error) throw itemsResult.error;
    if (purchasesResult.error) throw purchasesResult.error;
    if (balancesResult.error) throw balancesResult.error;

    const items = itemsResult.data || [];
    const itemById = new Map(items.map(x => [x.id, x]));
    populateCatalogue(items);

    for (const key of Object.keys(stockBook)) delete stockBook[key];
    for (const balance of balancesResult.data || []) {
      const row = itemById.get(balance.id);
      if (!row) continue;
      const key = keyFor(row.kategori, row.nama);
      stockBook[key] = {
        qty: Number(balance.baki || 0),
        unit: row.unit_asas,
        updatedAt: today()
      };
    }
    saveStock();

    const groups = new Map();
    const activePurchases = (purchasesResult.data || []).filter(x => !x.dibatalkan);
    for (const purchase of activePurchases) {
      const item = itemById.get(purchase.barang_id);
      if (!item) continue;
      const key = purchase.resit_id || purchase.id;
      if (!groups.has(key)) {
        groups.set(key, {
          id: Date.parse(purchase.dicipta || purchase.tarikh) + groups.size,
          cloudReceiptId: purchase.resit_id,
          kind: "Niaga",
          date: purchase.tarikh,
          amount: 0,
          description: "",
          category: "",
          method: purchase.kaedah_bayaran || "—",
          items: []
        });
      }
      const group = groups.get(key);
      const qty = Number(purchase.kuantiti || 0);
      const total = Number(purchase.jumlah_harga || 0);
      group.amount += total;
      group.items.push({
        id: purchase.id,
        key: keyFor(item.kategori, item.nama),
        name: item.nama,
        category: item.kategori,
        qty,
        unit: purchase.unit_beli,
        price: qty ? total / qty : 0,
        baseQty: qty * Number(purchase.faktor || 1)
      });
    }

    const cloudExpenses = [...groups.values()];
    for (const group of cloudExpenses) {
      group.description = group.items.map(x => x.name).join(", ");
      group.category = [...new Set(group.items.map(x => x.category))].join(" • ");
    }

    for (const purchase of activePurchases) {
      const item = itemById.get(purchase.barang_id);
      if (!item) continue;
      const key = keyFor(item.kategori, item.nama);
      const qty = Number(purchase.kuantiti || 0);
      const price = qty ? Number(purchase.jumlah_harga || 0) / qty : 0;
      const state = priceBook[key] || { history: [] };
      state.history ||= [];
      if (!state.history.some(h => h.date === purchase.tarikh && Number(h.price) === price)) {
        state.history.push({ date: purchase.tarikh, price, source: "Pembelian" });
      }
      state.history.sort((a,b) => String(a.date).localeCompare(String(b.date)));
      state.lastPrice = price;
      state.unit = purchase.unit_beli;
      priceBook[key] = state;
    }
    savePriceStores();

    const houseExpenses = expenses.filter(x => x.kind === "Rumah");
    expenses = [...houseExpenses, ...cloudExpenses];
    localStorage.setItem("acikIzExpenses", JSON.stringify(expenses));
    render();
  }

  async function ensureItem(item) {
    const key = keyFor(item.category, item.name);
    let row = itemByKey.get(key);
    if (row) return row;
    const info = factorInfo(item.category, item.name, item.unit);
    const price = item.price === "" ? null : Number(item.price);
    const { data, error } = await cloud.from("niaga_barang").insert({
      nama: item.name,
      kategori: item.category,
      unit_asas: info.unitAsas,
      unit_beli_default: info.purchaseUnit,
      faktor_default: info.factor,
      harga_terakhir: price
    }).select("id,nama,kategori,unit_asas,aktif,unit_beli_default,faktor_default,harga_terakhir").single();
    if (error) throw error;
    itemByKey.set(key, data);
    return data;
  }

  function factorForPurchase(row, unit) {
    if (!unit || unit === row.unit_beli_default) return Number(row.faktor_default || 1);
    if (row.unit_asas === "g" && unit === "kg") return 1000;
    if (row.unit_asas === "g" && unit === "g") return 1;
    if (row.unit_asas === "ml" && unit === "l") return 1000;
    if (row.unit_asas === "ml" && unit === "ml") return 1;
    return Number(row.faktor_default || 1);
  }

  function hideNiagaPanels(hidden) {
    // Stock physical-audit panel is intentionally hidden; opening balances are managed with Mat.
    $("stockPanel").classList.add("hidden");
    ["frequencyPanel","priceHistoryPanel"].forEach(id => $(id).classList.toggle("hidden", hidden));
  }

  function lockNiaga(message) {
    cloudReady = false;
    showStatus(message || 'Belanja Niaga terkunci. <a href="../acik-iz-char-kuetiau-banjir/" style="font-weight:800;color:#991b1b">Buka System Kedai dan log masuk dengan PIN</a>.', false);
    hideNiagaPanels(true);
    expenses = expenses.filter(x => x.kind !== "Niaga");
    render();
  }

  async function startCloud() {
    if (starting) return;
    starting = true;
    try {
      const { data, error } = await cloud.auth.getSession();
      if (error) throw error;
      const session = data?.session;
      if (!session || session.user?.id !== OWNER_ID) {
        lockNiaga();
        return;
      }
      resetOldNiagaOnce();
      await ensureCatalogue();
      await loadCloudData();
      cloudReady = true;
      hideNiagaPanels(false);
      showStatus("Belanja Niaga bersambung ke Supabase. Rekod baharu disimpan online.", true);
      setKind(kind);
    } catch (error) {
      console.error("Belanja Niaga cloud:", error);
      lockNiaga("Sambungan Belanja Niaga belum berjaya. Data belum disimpan. Cuba buka semula selepas log masuk System Kedai.");
    } finally {
      starting = false;
    }
  }

  const originalSubmit = $("expenseForm").onsubmit;
  $("expenseForm").onsubmit = async function(e) {
    if (kind !== "Niaga") {
      return originalSubmit.call(this, e);
    }
    e.preventDefault();
    if (!cloudReady) {
      alert("Log masuk melalui System Kedai dahulu. Belian belum disimpan.");
      return;
    }
    if (!selectedItems.length) {
      alert("Tanda sekurang-kurangnya satu barang dahulu.");
      return;
    }
    if (selectedItems.some(x => x.price === "" || !Number.isFinite(Number(x.price)) ||
        Number(x.price) < 0 || !Number.isFinite(Number(x.qty)) || Number(x.qty) <= 0 ||
        !String(x.unit || "").trim())) {
      alert("Semak harga, kuantiti dan unit bagi semua barang yang dipilih.");
      return;
    }
    try {
      const resitId = crypto.randomUUID();
      const rows = [];
      for (const item of selectedItems) {
        const dbItem = await ensureItem(item);
        const qty = Number(item.qty);
        const price = Number(item.price);
        const factor = factorForPurchase(dbItem, item.unit);
        rows.push({
          barang_id: dbItem.id,
          tarikh: $("date").value,
          jenis_belian: "biasa",
          kuantiti: qty,
          unit_beli: item.unit,
          faktor: factor,
          jumlah_harga: Number((qty * price).toFixed(2)),
          resit_id: resitId,
          kaedah_bayaran: $("method").value
        });
      }
      const { error } = await cloud.from("niaga_belian").insert(rows);
      if (error) throw error;
      selectedItems = [];
      $("entryPanel").classList.add("hidden");
      await loadCloudData();
      alert("Belian berjaya disimpan ke Supabase.");
    } catch (error) {
      console.error(error);
      alert("Belian belum disimpan: " + (error.message || "Ralat sambungan."));
    }
  };

  window.delExpense = async id => {
    const target = expenses.find(x => Number(x.id) === Number(id));
    // Belanja Rumah is local-only; do not send it to Supabase.
    if (target?.kind === "Rumah") {
      if (!confirm("Padam rekod Belanja Rumah ini?")) return;
      expenses = expenses.filter(x => !(Number(x.id) === Number(id) && x.kind === "Rumah"));
      localStorage.setItem("acikIzExpenses", JSON.stringify(expenses));
      render();
      return;
    }

    const receipt = receiptById.get(Number(id));
    if (!cloudReady || !receipt?.resit_id) {
      alert("Rekod Belanja Niaga belum dapat dikenal pasti. Semak sambungan Supabase dan cuba semula.");
      return;
    }
    if (!confirm("Batalkan semua barang dalam resit ini? Stok akan dipulangkan melalui rekod pelarasan.")) return;
    const { data, error } = await cloud.from("niaga_belian")
      .update({ dibatalkan: true })
      .eq("resit_id", receipt.resit_id)
      .eq("dibatalkan", false)
      .select("id");
    if (error) {
      alert("Belian belum dapat dibatalkan: " + error.message);
      return;
    }
    if (!data?.length) {
      alert("Tiada rekod belian berubah. Kemungkinan akses UPDATE atau polisi Supabase menghalang tindakan ini.");
      return;
    }
    await loadCloudData();
    alert("Rekod Belanja Niaga berjaya dibatalkan.");
  };

  window.setStockCount = async (encodedKey, encodedName, encodedUnit) => {
    if (!cloudReady) return alert("Log masuk melalui System Kedai dahulu.");
    const key = decodeURIComponent(encodedKey);
    const name = decodeURIComponent(encodedName);
    const unit = decodeURIComponent(encodedUnit);
    const row = itemByKey.get(key);
    if (!row) return alert("Barang tidak dijumpai dalam pangkalan data.");
    const current = Number(stockBook[key]?.qty || 0);
    const raw = prompt("Masukkan baki fizikal sebenar " + name + " (" + unit + ").", String(current));
    if (raw === null) return;
    const actual = Number(raw);
    if (!Number.isFinite(actual) || actual < 0) return alert("Kuantiti tidak sah.");
    const difference = Number((actual - current).toFixed(3));
    if (difference === 0) return alert("Baki fizikal sama dengan baki sistem. Tiada pelarasan diperlukan.");
    const { error } = await cloud.from("niaga_gerak").insert({
      barang_id: row.id,
      tarikh: today(),
      jenis: "pelarasan",
      kuantiti: difference,
      nota: "Kiraan fizikal disahkan: baki sebenar " + actual + " " + unit
    });
    if (error) return alert("Kiraan belum disimpan: " + error.message);
    await loadCloudData();
  };

  const oldManual = $("manualBtn").onclick;
  $("manualBtn").onclick = () => {
    if (kind === "Niaga" && !cloudReady) return alert("Log masuk melalui System Kedai dahulu.");
    oldManual();
  };
  const oldScan = $("scanBtn").onclick;
  $("scanBtn").onclick = () => {
    if (kind === "Niaga" && !cloudReady) return alert("Log masuk melalui System Kedai dahulu.");
    oldScan();
  };

  document.querySelectorAll(".tab").forEach(button => {
    const oldClick = button.onclick;
    button.onclick = () => {
      oldClick();
      hideNiagaPanels(kind !== "Niaga" || !cloudReady);
    };
  });

  cloud.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || (session && session.user?.id !== OWNER_ID)) {
      lockNiaga();
    } else if (session?.user?.id === OWNER_ID) {
      setTimeout(startCloud, 0);
    }
  });

  // Rebuild the receipt lookup after cloud rows are loaded.
  const originalLoadCloudData = loadCloudData;
  loadCloudData = async function() {
    await originalLoadCloudData();
    receiptById = new Map();
    for (const expense of expenses.filter(x => x.kind === "Niaga")) {
      receiptById.set(Number(expense.id), {
        resit_id: expense.cloudReceiptId,
        items: expense.items
      });
    }
  };

  startCloud();
})();