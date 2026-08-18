import { useState, useEffect } from "react";
import { db } from "./firebase";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";

export default function Stock() {
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restockId, setRestockId] = useState(null);
  const [restockQty, setRestockQty] = useState("");
  const [saving, setSaving] = useState(false);
  const [filterCat, setFilterCat] = useState("Semua");
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState(""); // simpan text carian

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "menu"),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMenuItems(items);
        setLoading(false);
      },
      (err) => { console.error(err); setLoading(false); }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "categories"),
      (snap) => {
        const cats = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setCategories(cats.sort((a, b) => a.name.localeCompare(b.name)));
      },
      (err) => { console.error(err); }
    );
    return () => unsub();
  }, []);

  const handleRestock = async (item) => {
    const qty = parseFloat(restockQty);
    if (isNaN(qty) || qty <= 0) {
      alert("Masukkan kuantiti yang betul ye.");
      return;
    }
    setSaving(true);
    try {
      const currentStock = item.stock || 0;
      await updateDoc(doc(db, "menu", item.id), {
        stock: currentStock + qty,
      });
      setRestockId(null);
      setRestockQty("");
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal kemaskini stok. Cuba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const handleSetStock = async (item) => {
    const qty = parseFloat(restockQty);
    if (isNaN(qty) || qty < 0) {
      alert("Masukkan kuantiti yang betul ye.");
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, "menu", item.id), { stock: qty });
      setRestockId(null);
      setRestockQty("");
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal kemaskini stok. Cuba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const getStockStatus = (stock) => {
    if (stock === undefined || stock === null) return "unknown";
    if (stock <= 0) return "habis";
    if (stock <= 3) return "rendah";
    return "ok";
  };

  const statusStyle = (status) => {
    if (status === "habis") return { backgroundColor: "#fef2f2", color: "#ef4444", border: "1.5px solid #fecaca" };
    if (status === "rendah") return { backgroundColor: "#fffbeb", color: "#f59e0b", border: "1.5px solid #fde68a" };
    if (status === "ok") return { backgroundColor: "#f0fdf4", color: "#16a34a", border: "1.5px solid #bbf7d0" };
    return { backgroundColor: "#f9fafb", color: "#aaa", border: "1.5px solid #e5e7eb" };
  };

  const statusLabel = (stock) => {
    const s = getStockStatus(stock);
    if (s === "habis") return "Habis";
    if (s === "rendah") return `Rendah (${stock})`;
    if (s === "ok") return `${stock} unit`;
    return "Belum ditetapkan";
  };

  const allTabs = ["Semua", ...categories.map((c) => c.name)];

  // Filter by kategori dulu, lepas tu filter by search
  const filtered = menuItems
    .filter((i) => filterCat === "Semua" || i.category === filterCat)
    .filter((i) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        i.name.toLowerCase().includes(q) ||
        (i.category && i.category.toLowerCase().includes(q))
      );
    });

  const habisCount = menuItems.filter((i) => getStockStatus(i.stock) === "habis").length;
  const rendahCount = menuItems.filter((i) => getStockStatus(i.stock) === "rendah").length;

  if (loading) return <div style={styles.loading}>Tunggu sekejap...</div>;

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>📦 Stok</h1>

      {/* SUMMARY CHIPS */}
      <div style={styles.chipRow}>
        <div style={{ ...styles.chip, borderColor: "#bbf7d0", color: "#16a34a" }}>
          <span style={styles.chipNum}>{menuItems.length}</span>
          <span style={styles.chipLabel}>Jumlah Item</span>
        </div>
        <div style={{ ...styles.chip, borderColor: "#fde68a", color: "#f59e0b" }}>
          <span style={styles.chipNum}>{rendahCount}</span>
          <span style={styles.chipLabel}>Stok Rendah</span>
        </div>
        <div style={{ ...styles.chip, borderColor: "#fecaca", color: "#ef4444" }}>
          <span style={styles.chipNum}>{habisCount}</span>
          <span style={styles.chipLabel}>Stok Habis</span>
        </div>
      </div>

      {/* CATEGORY FILTER */}
      <div style={styles.tabsWrapper}>
        {allTabs.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCat(cat)}
            style={{
              ...styles.tabBtn,
              backgroundColor: filterCat === cat ? "#2563eb" : "#fff",
              color: filterCat === cat ? "#fff" : "#555",
              border: filterCat === cat ? "1.5px solid #2563eb" : "1.5px solid #e5e7eb",
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* SEARCH BAR */}
      <input
        style={styles.searchBar}
        placeholder="🔍 Cari nama item atau kategori..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {/* ITEM LIST */}
      <div style={styles.list}>
        {filtered.length === 0 ? (
          <p style={styles.empty}>{search.trim() ? "Takde item yang sepadan dengan carian tu." : "Takde item dalam kategori ni."}</p>
        ) : (
          filtered.map((item) => {
            const status = getStockStatus(item.stock);
            const isEditing = restockId === item.id;

            return (
              <div key={item.id} style={styles.card}>
                {/* ITEM ROW */}
                <div style={styles.itemRow}>
                  <div style={styles.itemLeft}>
                    <span style={styles.itemName}>{item.name}</span>
                    {item.category && (
                      <span style={styles.catBadge}>{item.category}</span>
                    )}
                  </div>
                  <div style={styles.itemRight}>
                    <span style={{ ...styles.stockBadge, ...statusStyle(status) }}>
                      {statusLabel(item.stock)}
                    </span>
                    <button
                      style={styles.restockBtn}
                      onClick={() => {
                        setRestockId(isEditing ? null : item.id);
                        setRestockQty("");
                      }}
                    >
                      {isEditing ? "Tutup" : "✚ Restock"}
                    </button>
                  </div>
                </div>

                {/* RESTOCK PANEL */}
                {isEditing && (
                  <div style={styles.restockPanel}>
                    <input
                      style={styles.input}
                      type="number"
                      placeholder="Kuantiti"
                      value={restockQty}
                      onChange={(e) => setRestockQty(e.target.value)}
                      autoFocus
                    />
                    <div style={styles.restockBtns}>
                      <button
                        style={{ ...styles.actionBtn, backgroundColor: "#2563eb" }}
                        onClick={() => handleRestock(item)}
                        disabled={saving}
                      >
                        + Tambah ke stok sedia ada
                        {item.stock > 0 ? ` (${item.stock})` : ""}
                      </button>
                      <button
                        style={{ ...styles.actionBtn, backgroundColor: "#7c3aed" }}
                        onClick={() => handleSetStock(item)}
                        disabled={saving}
                      >
                        ✎ Tetapkan stok baru
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { maxWidth: 540, margin: "0 auto", padding: "20px 16px", fontFamily: "sans-serif", backgroundColor: "#f9fafb", minHeight: "100vh" },
  loading: { textAlign: "center", padding: 60, color: "#aaa", fontFamily: "sans-serif" },
  title: { fontSize: 24, fontWeight: 800, color: "#111", marginBottom: 14 },
  chipRow: { display: "flex", gap: 10, marginBottom: 14 },
  chip: { flex: 1, backgroundColor: "#fff", borderRadius: 10, padding: "10px 12px", border: "1.5px solid #e5e7eb", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 },
  chipNum: { fontSize: 20, fontWeight: 800 },
  chipLabel: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 },
  tabsWrapper: { display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10, marginBottom: 12 },
  tabBtn: { padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", border: "1.5px solid #e5e7eb" },
  list: { display: "flex", flexDirection: "column", gap: 8 },
  card: { backgroundColor: "#fff", borderRadius: 12, border: "1.5px solid #e5e7eb", overflow: "hidden" },
  itemRow: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 14px", gap: 10 },
  itemLeft: { flex: 1, display: "flex", flexDirection: "column", gap: 4 },
  itemName: { fontWeight: 700, fontSize: 14, color: "#111" },
  catBadge: { fontSize: 11, fontWeight: 700, color: "#2563eb", backgroundColor: "#eff6ff", padding: "2px 8px", borderRadius: 10, alignSelf: "flex-start" },
  itemRight: { display: "flex", alignItems: "center", gap: 8 },
  stockBadge: { fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 20 },
  restockBtn: { padding: "6px 12px", backgroundColor: "#f3f4f6", border: "1.5px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700, color: "#374151", whiteSpace: "nowrap" },
  restockPanel: { borderTop: "1.5px solid #f3f4f6", padding: "12px 14px", backgroundColor: "#f9fafb", display: "flex", flexDirection: "column", gap: 8 },
  input: { padding: "9px 12px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box" },
  restockBtns: { display: "flex", flexDirection: "column", gap: 6 },
  actionBtn: { padding: "10px", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 13, textAlign: "left" },
  empty: { color: "#aaa", fontStyle: "italic", fontSize: 13, padding: "16px", textAlign: "center" },
  searchBar: { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, marginBottom: 12, boxSizing: "border-box", outline: "none", backgroundColor: "#fff" },
};