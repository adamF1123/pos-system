import { useState, useEffect } from "react";
import { db } from "./firebase";
import { collection, addDoc, onSnapshot, doc, updateDoc } from "firebase/firestore";

function App() {
  const [menu, setMenu] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [cart, setCart] = useState({});
  const [saving, setSaving] = useState(false);
  const [activeCategory, setActiveCategory] = useState("Semua");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "menu"),
      (snapshot) => {
        const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setMenu(items);
        setMenuLoading(false);
      },
      (err) => { console.error("Menu error:", err); setMenuLoading(false); }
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
      (err) => { console.error("Categories error:", err); }
    );
    return () => unsub();
  }, []);

  const filteredMenu = activeCategory === "Semua"
    ? menu
    : menu.filter((item) => item.category === activeCategory);

  const addItem = (item) => {
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: existing
          ? { ...existing, qty: existing.qty + 1 }
          : { ...item, qty: 1 },
      };
    });
  };

  const removeItem = (itemId) => {
    setCart((prev) => {
      const existing = prev[itemId];
      if (!existing) return prev;
      if (existing.qty === 1) {
        const updated = { ...prev };
        delete updated[itemId];
        return updated;
      }
      return { ...prev, [itemId]: { ...existing, qty: existing.qty - 1 } };
    });
  };

  const cartItems = Object.values(cart);
  const total = cartItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const totalCost = cartItems.reduce((sum, i) => sum + i.costPrice * i.qty, 0);
  const profit = total - totalCost;

  const handleBayar = async () => {
    if (cartItems.length === 0) return;

    // Check stok before proceeding
    const stockWarnings = cartItems.filter((i) => {
      const menuItem = menu.find((m) => m.id === i.id);
      if (!menuItem || menuItem.stock === undefined || menuItem.stock === null) return false;
      return menuItem.stock < i.qty;
    });

    if (stockWarnings.length > 0) {
      const names = stockWarnings.map((i) => {
        const menuItem = menu.find((m) => m.id === i.id);
        const stok = menuItem?.stock ?? 0;
        return "• " + i.name + " (stok: " + stok + ", nak: " + i.qty + ")";
      }).join("\n");
      const proceed = window.confirm("\u26a0\ufe0f Stok tidak mencukupi:\n\n" + names + "\n\nNak teruskan jugak?");
      if (!proceed) return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, "orders"), {
        items: cartItems.map((i) => ({
          name: i.name,
          price: i.price,
          costPrice: i.costPrice,
          qty: i.qty,
        })),
        total,
        totalCost,
        profit,
        date: new Date(),
      });

      // Deduct stock for each item
      await Promise.all(
        cartItems.map(async (i) => {
          const menuItem = menu.find((m) => m.id === i.id);
          if (menuItem && menuItem.stock !== undefined && menuItem.stock !== null) {
            const newStock = Math.max(0, menuItem.stock - i.qty);
            await updateDoc(doc(db, "menu", i.id), { stock: newStock });
          }
        })
      );

      alert("Pesanan disimpan!");
      setCart({});
    } catch (error) {
      console.error(error);
      alert("Alamak, ada ralat. Cuba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const allTabs = ["Semua", ...categories.map((c) => c.name)];

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Kedai Maksu</h1>

      {/* CATEGORY TABS */}
      <div style={styles.tabsWrapper}>
        {allTabs.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            style={{
              ...styles.tabBtn,
              backgroundColor: activeCategory === cat ? "#2563eb" : "#fff",
              color: activeCategory === cat ? "#fff" : "#555",
              border: activeCategory === cat ? "1.5px solid #2563eb" : "1.5px solid #e5e7eb",
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* MENU */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Menu</h2>
        {menuLoading ? (
          <p style={styles.empty}>Tunggu sekejap...</p>
        ) : filteredMenu.length === 0 ? (
          <p style={styles.empty}>Takde item dalam kategori ni.</p>
        ) : (
          <div style={styles.menuGrid}>
            {filteredMenu.map((item) => {
              const outOfStock = item.stock !== undefined && item.stock !== null && item.stock <= 0;
              const lowStock = item.stock !== undefined && item.stock !== null && item.stock > 0 && item.stock <= 3;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (outOfStock) return;
                    addItem(item);
                    alert("Dah letak " + item.name + " dalam bakul!");
                  }}
                  
                  style={{
                    ...styles.menuBtn,
                    opacity: outOfStock ? 0.5 : 1,
                    cursor: outOfStock ? "not-allowed" : "pointer",
                    position: "relative",
                  }}
                >
                  {item.category && (
                    <span style={styles.menuCategory}>{item.category}</span>
                  )}
                  <span style={styles.menuName}>{item.name}</span>
                  <span style={styles.menuPrice}>RM{Number(item.price).toFixed(2)}</span>
                  {outOfStock && (
                    <span style={styles.outOfStockBadge}>Habis</span>
                  )}
                  {lowStock && (
                    <span style={styles.lowStockBadge}>Stok: {item.stock}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* CART */}
      <section style={styles.section}>
        <h2 style={styles.sectionTitle}>Cart</h2>
        {cartItems.length === 0 ? (
          <p style={styles.empty}>Bakul kosong lagi ni.</p>
        ) : (
          <div style={styles.cartList}>
            {cartItems.map((item) => (
              <div key={item.id} style={styles.cartRow}>
                <span style={styles.cartName}>{item.name}</span>
                <div style={styles.qtyControls}>
                  <button style={styles.qtyBtn} onClick={() => removeItem(item.id)}>-</button>
                  <span style={styles.qtyNum}>{item.qty}</span>
                  <button style={styles.qtyBtn} onClick={() => addItem(item)}>+</button>
                </div>
                <span style={styles.cartPrice}>RM{(item.price * item.qty).toFixed(2)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SUMMARY */}
      <section style={styles.summaryBox}>
        <div style={styles.summaryRow}><span>Total</span><span>RM{total.toFixed(2)}</span></div>
        <div style={{...styles.summaryRow, color: "#888", fontSize: 13}}><span>Modal</span><span>RM{totalCost.toFixed(2)}</span></div>
        <div style={{...styles.summaryRow, color: profit >= 0 ? "#22c55e" : "#ef4444", fontWeight: 700}}>
          <span>Untung</span><span>RM{profit.toFixed(2)}</span>
        </div>
      </section>

      <button
        onClick={handleBayar}
        disabled={cartItems.length === 0 || saving}
        style={{...styles.payBtn, opacity: cartItems.length === 0 || saving ? 0.5 : 1}}
      >
        {saving ? "Simpan..." : "Dah Bayar"}
      </button>
    </div>
  );
}

const styles = {
  container: { maxWidth: 480, margin: "0 auto", padding: "20px 16px", fontFamily: "sans-serif", backgroundColor: "#f9fafb", minHeight: "100vh" },
  title: { fontSize: 26, fontWeight: 800, marginBottom: 12, color: "#111" },
  tabsWrapper: { display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10, marginBottom: 8 },
  tabBtn: { padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.15s" },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: "#555", textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 },
  menuGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  menuBtn: { display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "12px 14px", backgroundColor: "#fff", border: "1.5px solid #e5e7eb", borderRadius: 10, cursor: "pointer" },
  menuCategory: { fontSize: 10, fontWeight: 700, color: "#2563eb", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 },
  menuName: { fontWeight: 600, fontSize: 14, color: "#111" },
  menuPrice: { marginTop: 4, fontSize: 13, color: "#6b7280" },
  empty: { color: "#aaa", fontStyle: "italic", fontSize: 14 },
  cartList: { display: "flex", flexDirection: "column", gap: 8 },
  cartRow: { display: "flex", alignItems: "center", justifyContent: "space-between", backgroundColor: "#fff", borderRadius: 10, padding: "10px 14px", border: "1px solid #e5e7eb" },
  cartName: { flex: 1, fontSize: 14, fontWeight: 600, color: "#111" },
  qtyControls: { display: "flex", alignItems: "center", gap: 8, marginRight: 12 },
  qtyBtn: { width: 28, height: 28, borderRadius: 6, border: "1.5px solid #d1d5db", background: "#f3f4f6", cursor: "pointer", fontSize: 16, fontWeight: 700 },
  qtyNum: { minWidth: 20, textAlign: "center", fontWeight: 700, fontSize: 14 },
  cartPrice: { fontSize: 14, fontWeight: 600, color: "#374151", minWidth: 60, textAlign: "right" },
  summaryBox: { backgroundColor: "#fff", borderRadius: 12, padding: "14px 16px", border: "1.5px solid #e5e7eb", marginBottom: 16, display: "flex", flexDirection: "column", gap: 8 },
  summaryRow: { display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 600 },
  payBtn: { width: "100%", padding: "14px", backgroundColor: "#16a34a", color: "#fff", border: "none", borderRadius: 12, fontSize: 16, fontWeight: 700, cursor: "pointer" },
  outOfStockBadge: { marginTop: 4, fontSize: 10, fontWeight: 700, color: "#ef4444", backgroundColor: "#fef2f2", padding: "2px 6px", borderRadius: 6, alignSelf: "flex-start" },
  lowStockBadge: { marginTop: 4, fontSize: 10, fontWeight: 700, color: "#f59e0b", backgroundColor: "#fffbeb", padding: "2px 6px", borderRadius: 6, alignSelf: "flex-start" },
};

export default App;