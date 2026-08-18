import { useState, useEffect } from "react";
import { db } from "./firebase";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
} from "firebase/firestore";

function MenuManager() {
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: "", price: "", costPrice: "", category: "", bulkCost: "", portions: "" });
  const [useBulk, setUseBulk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  // Category management
  const [newCatName, setNewCatName] = useState("");
  const [addingCat, setAddingCat] = useState(false);
  const [showCatForm, setShowCatForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [search, setSearch] = useState(""); // state untuk simpan text dalam search bar

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "menu"),
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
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
      (snapshot) => {
        const cats = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setCategories(cats.sort((a, b) => a.name.localeCompare(b.name)));
      },
      (err) => { console.error(err); }
    );
    return () => unsub();
  }, []);

  const resetForm = () => {
    setForm({ name: "", price: "", costPrice: "", category: "", bulkCost: "", portions: "" });
    setUseBulk(false);
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (item) => {
    const hasBulk = item.bulkCost && item.portions;
    setUseBulk(!!hasBulk);
    setForm({
      name: item.name,
      price: String(item.price),
      costPrice: String(item.costPrice),
      category: item.category || "",
      bulkCost: item.bulkCost ? String(item.bulkCost) : "",
      portions: item.portions ? String(item.portions) : "",
    });
    setEditingId(item.id);
    setShowForm(true);
  };

  const handleSubmit = async () => {
    const name = form.name.trim();
    const price = parseFloat(form.price);
    const category = form.category;

    let costPrice;
    let bulkCost = null;
    let portions = null;

    if (useBulk) {
      bulkCost = parseFloat(form.bulkCost);
      portions = parseFloat(form.portions);
      if (isNaN(bulkCost) || isNaN(portions) || bulkCost <= 0 || portions <= 0) {
        alert("Isi modal bungkus dan anggaran portion dengan betul ye.");
        return;
      }
      costPrice = bulkCost / portions;
    } else {
      costPrice = parseFloat(form.costPrice);
    }

    if (!name || isNaN(price) || isNaN(costPrice)) {
      alert("Isi semua bahagian dulu ye.");
      return;
    }
    if (price <= 0 || costPrice <= 0) {
      alert("Harga kena lebih dari 0 tau.");
      return;
    }
    if (costPrice > price) {
      alert("Harga modal lebih tinggi dari harga jual? Betul ke ni?");
    }

    const data = { name, price, costPrice, category };
    if (useBulk) { data.bulkCost = bulkCost; data.portions = portions; }
    else { delete data.bulkCost; delete data.portions; }

    setSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, "menu", editingId), data);
      } else {
        await addDoc(collection(db, "menu"), data);
      }
      resetForm();
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal simpan. Cuba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, "menu", id));
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal padam. Cuba lagi.");
    }
  };

  const handleAddCategory = async () => {
    const name = newCatName.trim();
    if (!name) return;
    if (categories.find((c) => c.name.toLowerCase() === name.toLowerCase())) {
      alert("Kategori ni dah wujud!");
      return;
    }
    setAddingCat(true);
    try {
      await addDoc(collection(db, "categories"), { name });
      setNewCatName("");
      setShowCatForm(false);
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal tambah kategori. Cuba lagi.");
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = async (id, name) => {
    const inUse = menuItems.some((item) => item.category === name);
    if (inUse) {
      alert(`Kategori "${name}" masih ada item yang guna dia. Tukar kategori item tu dulu eh.`);
      return;
    }
    if (!window.confirm(`Delete kategori "${name}"?`)) return;
    try {
      await deleteDoc(doc(db, "categories", id));
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal padam kategori. Cuba lagi.");
    }
  };

  // Filter items ikut search — compare nama dan kategori
  // .toLowerCase() supaya "teh" boleh jumpa "Teh Ais"
  const filteredItems = menuItems.filter((item) => {
    if (!search.trim()) return true; // kalau search kosong, tunjuk semua
    const q = search.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q))
    );
  });

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Urus Menu</h1>

      {/* CATEGORY SECTION */}
      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h2 style={{...styles.cardTitle, margin: 0}}>Kategori</h2>
          <button style={styles.addBtn} onClick={() => setShowCatForm((v) => !v)}>
            {showCatForm ? "Tutup" : "+ Kategori Baru"}
          </button>
        </div>

        {showCatForm && (
          <div style={styles.catForm}>
            <input
              style={styles.input}
              placeholder="Nama kategori (contoh: Minuman, Makanan)"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddCategory()}
            />
            <button
              style={{...styles.saveBtn, opacity: addingCat ? 0.6 : 1}}
              onClick={handleAddCategory}
              disabled={addingCat}
            >
              {addingCat ? "Simpan..." : "Tambah"}
            </button>
          </div>
        )}

        <div style={styles.catList}>
          {categories.length === 0 ? (
            <p style={styles.empty}>Takde kategori lagi. Tambah sekarang!</p>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} style={styles.catChip}>
                <span style={styles.catName}>{cat.name}</span>
                <span style={styles.catCount}>
                  {menuItems.filter((i) => i.category === cat.name).length} item
                </span>
                <button style={styles.catDel} onClick={() => handleDeleteCategory(cat.id, cat.name)}>✕</button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* MENU ITEMS SECTION */}
      <div style={styles.cardHeader}>
        <h2 style={{...styles.cardTitle, margin: 0}}>Senarai Menu</h2>
        {!showForm && (
          <button style={styles.addBtn} onClick={() => setShowForm(true)}>
            + Tambah Item
          </button>
        )}
      </div>

      {/* SEARCH BAR — cari by nama atau kategori */}
      <input
        style={styles.searchBar}
        placeholder="🔍 Cari nama item atau kategori..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {showForm && (
        <div style={styles.formBox}>
          <h2 style={styles.formTitle}>{editingId ? "Ubah Item" : "Item Baru"}</h2>

          <label style={styles.label}>Nama Item</label>
          <input
            style={styles.input}
            placeholder="cth: Teh Ais"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />

          <label style={styles.label}>Kategori</label>
          <select
            style={styles.input}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            <option value="">-- Pilih Kategori --</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>{cat.name}</option>
            ))}
          </select>

          <label style={styles.label}>Harga Jual (RM)</label>
          <input
            style={styles.input}
            type="number"
            placeholder="cth: 2.50"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
          />

          {/* MODAL TYPE TOGGLE */}
          <div style={styles.toggleRow}>
            <span style={styles.label}>Cara kira modal:</span>
            <div style={styles.toggleBtns}>
              <button
                style={{...styles.toggleBtn, backgroundColor: !useBulk ? "#2563eb" : "#f3f4f6", color: !useBulk ? "#fff" : "#555"}}
                onClick={() => setUseBulk(false)}
                type="button"
              >
                Per unit
              </button>
              <button
                style={{...styles.toggleBtn, backgroundColor: useBulk ? "#2563eb" : "#f3f4f6", color: useBulk ? "#fff" : "#555"}}
                onClick={() => setUseBulk(true)}
                type="button"
              >
                Per bungkus / bekas
              </button>
            </div>
          </div>

          {!useBulk ? (
            <>
              <label style={styles.label}>Harga Modal (RM)</label>
              <input
                style={styles.input}
                type="number"
                placeholder="cth: 0.80"
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
              />
            </>
          ) : (
            <>
              <label style={styles.label}>Modal Bungkus / Bekas (RM)</label>
              <input
                style={styles.input}
                type="number"
                placeholder="cth: 10.00"
                value={form.bulkCost}
                onChange={(e) => setForm({ ...form, bulkCost: e.target.value })}
              />
              <label style={styles.label}>Anggaran Portion / Unit</label>
              <input
                style={styles.input}
                type="number"
                placeholder="cth: 10"
                value={form.portions}
                onChange={(e) => setForm({ ...form, portions: e.target.value })}
              />
              {form.bulkCost && form.portions && !isNaN(parseFloat(form.bulkCost)) && !isNaN(parseFloat(form.portions)) && parseFloat(form.portions) > 0 && (
                <div style={styles.calcPreview}>
                  Modal per portion = RM{(parseFloat(form.bulkCost) / parseFloat(form.portions)).toFixed(2)}
                </div>
              )}
            </>
          )}

          <div style={styles.formActions}>
            <button style={styles.cancelBtn} onClick={resetForm}>Batal</button>
            <button
              style={{...styles.saveBtn, opacity: saving ? 0.6 : 1}}
              onClick={handleSubmit}
              disabled={saving}
            >
              {saving ? "Simpan..." : editingId ? "Kemaskini" : "Simpan"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p style={styles.empty}>Tunggu sekejap...</p>
      ) : menuItems.length === 0 ? (
        <p style={styles.empty}>Takde item lagi. Jom tambah!</p>
      ) : filteredItems.length === 0 ? (
        <p style={styles.empty}>Takde item yang sepadan dengan carian tu.</p>
      ) : (
        <div style={styles.list}>
          <div style={styles.listHeader}>
            <span style={{ flex: 1 }}>Nama & Kategori</span>
            <span style={{ width: 90 }}></span>
          </div>
          {filteredItems.map((item) => {
            const isExpanded = expandedId === item.id;
            const margin = Number(item.price) - Number(item.costPrice);
            const marginPct = item.price > 0 ? ((margin / item.price) * 100).toFixed(0) : 0;
            return (
              <div key={item.id} style={{borderTop: "1px solid #f3f4f6"}}>
                {/* MAIN ROW */}
                <div
                  style={{...styles.listRow, borderTop: "none", cursor: "pointer"}}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: "#111" }}>{item.name}</div>
                    {item.category ? (
                      <span style={styles.categoryBadge}>{item.category}</span>
                    ) : (
                      <span style={{color: "#ccc", fontSize: 11}}>Tiada kategori</span>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: "#aaa", marginRight: 10 }}>{isExpanded ? "▲" : "▼"}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button style={styles.editBtn} onClick={(e) => { e.stopPropagation(); handleEdit(item); }}>✏️</button>
                    <button style={styles.deleteBtn} onClick={(e) => { e.stopPropagation(); handleDelete(item.id, item.name); }}>🗑️</button>
                  </div>
                </div>

                {/* EXPANDED DETAIL */}
                {isExpanded && (
                  <div style={styles.expandBox}>
                    <div style={styles.expandRow}>
                      <span style={styles.expandLabel}>Harga Jual</span>
                      <span style={styles.expandValue}>RM{Number(item.price).toFixed(2)}</span>
                    </div>
                    <div style={styles.expandRow}>
                      <span style={styles.expandLabel}>Harga Modal</span>
                      <span style={styles.expandValue}>RM{Number(item.costPrice).toFixed(2)} / unit</span>
                    </div>
                    {item.bulkCost && item.portions && (
                      <div style={{...styles.expandRow, backgroundColor: "#eff6ff", borderRadius: 6, padding: "6px 8px", marginTop: 2}}>
                        <span style={{...styles.expandLabel, color: "#2563eb"}}>Bungkus RM{Number(item.bulkCost).toFixed(2)} ÷ {item.portions} portion</span>
                        <span style={{...styles.expandValue, color: "#2563eb"}}>= RM{Number(item.costPrice).toFixed(2)}</span>
                      </div>
                    )}
                    <div style={styles.expandRow}>
                      <span style={styles.expandLabel}>Untung setiap item</span>
                      <span style={{...styles.expandValue, color: margin >= 0 ? "#16a34a" : "#ef4444", fontWeight: 700}}>
                        RM{margin.toFixed(2)} ({marginPct}%)
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { maxWidth: 600, margin: "0 auto", padding: "20px 16px", fontFamily: "sans-serif", backgroundColor: "#f9fafb", minHeight: "100vh" },
  title: { fontSize: 24, fontWeight: 800, color: "#111", marginBottom: 16 },
  card: { backgroundColor: "#fff", borderRadius: 12, padding: "14px 16px", border: "1.5px solid #e5e7eb", marginBottom: 20 },
  cardHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: 700, color: "#111" },
  addBtn: { padding: "7px 14px", backgroundColor: "#2563eb", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer", fontSize: 13 },
  catForm: { display: "flex", gap: 8, marginBottom: 12 },
  catList: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 },
  catChip: { display: "flex", alignItems: "center", gap: 6, backgroundColor: "#eff6ff", border: "1.5px solid #bfdbfe", borderRadius: 20, padding: "4px 10px" },
  catName: { fontSize: 13, fontWeight: 600, color: "#2563eb" },
  catCount: { fontSize: 11, color: "#93c5fd" },
  catDel: { background: "none", border: "none", cursor: "pointer", fontSize: 13, color: "#93c5fd", fontWeight: 700, padding: "0 2px" },
  formBox: { backgroundColor: "#fff", borderRadius: 12, padding: "16px", border: "1.5px solid #e5e7eb", marginBottom: 20 },
  formTitle: { fontSize: 15, fontWeight: 700, marginBottom: 14, color: "#111" },
  label: { display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 4 },
  input: { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, marginBottom: 12, boxSizing: "border-box", outline: "none" },
  formActions: { display: "flex", gap: 10, justifyContent: "flex-end" },
  cancelBtn: { padding: "8px 16px", backgroundColor: "#f3f4f6", border: "1.5px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontWeight: 600, fontSize: 14 },
  toggleRow: { marginBottom: 12 },
  toggleBtns: { display: "flex", gap: 8, marginTop: 6 },
  toggleBtn: { flex: 1, padding: "7px", borderRadius: 8, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 13 },
  calcPreview: { backgroundColor: "#f0fdf4", border: "1.5px solid #bbf7d0", borderRadius: 8, padding: "8px 12px", fontSize: 13, fontWeight: 700, color: "#16a34a", marginBottom: 12 },
  saveBtn: { padding: "8px 20px", backgroundColor: "#16a34a", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 14 },
  empty: { color: "#aaa", fontStyle: "italic", fontSize: 13, padding: "8px 0" },
  list: { backgroundColor: "#fff", borderRadius: 12, border: "1.5px solid #e5e7eb", overflow: "hidden" },
  listHeader: { display: "flex", alignItems: "center", padding: "10px 14px", backgroundColor: "#f3f4f6", fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 },
  listRow: { display: "flex", alignItems: "center", padding: "12px 14px", borderTop: "1px solid #f3f4f6", fontSize: 14, color: "#111" },
  categoryBadge: { fontSize: 11, fontWeight: 700, color: "#2563eb", backgroundColor: "#eff6ff", padding: "2px 8px", borderRadius: 10 },
  searchBar: { width: "100%", padding: "9px 12px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, marginBottom: 12, boxSizing: "border-box", outline: "none", backgroundColor: "#fff" },
  editBtn: { background: "none", border: "1px solid #d1d5db", borderRadius: 6, cursor: "pointer", fontSize: 16, padding: "3px 7px", color: "#555" },
  deleteBtn: { background: "none", border: "1px solid #fca5a5", borderRadius: 6, cursor: "pointer", fontSize: 16, padding: "3px 7px", color: "#ef4444" },
  expandBox: { backgroundColor: "#f9fafb", padding: "10px 16px 12px", borderTop: "1px solid #f3f4f6", display: "flex", flexDirection: "column", gap: 6 },
  expandRow: { display: "flex", justifyContent: "space-between", fontSize: 13 },
  expandLabel: { color: "#888", fontWeight: 500 },
  expandValue: { fontWeight: 600, color: "#111" },
};

export default MenuManager;