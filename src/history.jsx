import { useState, useEffect } from "react";
import { db } from "./firebase";
import { collection, onSnapshot, deleteDoc, doc } from "firebase/firestore";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key) {
  const [y, m] = key.split("-");
  return `${MONTHS[parseInt(m) - 1]} ${y}`;
}

function toDate(val) {
  if (!val) return new Date(0);
  if (val.toDate) return val.toDate();
  return new Date(val);
}

function formatTime(val) {
  const d = toDate(val);
  return d.toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(val) {
  const d = toDate(val);
  return d.toLocaleDateString("ms-MY", { day: "numeric", month: "short", year: "numeric" });
}

export default function History() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(monthKey(new Date()));
  const [expandedId, setExpandedId] = useState(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "orders"),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => toDate(b.date) - toDate(a.date));
        setOrders(items);
        setLoading(false);
      },
      (err) => {
        console.error("Orders error:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // All months that have orders
  const allMonths = Array.from(
    new Set(orders.map((o) => monthKey(toDate(o.date))))
  ).sort().reverse();

  // Filter by month + search
  const filtered = orders.filter((o) => {
    const inMonth = monthKey(toDate(o.date)) === selectedMonth;
    if (!inMonth) return false;
    if (!search.trim()) return true;
    // search by item name
    return (o.items || []).some((i) =>
      i.name.toLowerCase().includes(search.toLowerCase())
    );
  });

  // Summary for selected month
  const monthTotal = filtered.reduce((s, o) => s + (o.total || 0), 0);
  const monthProfit = filtered.reduce((s, o) => s + (o.profit || 0), 0);

  const handleDelete = async (id) => {
    if (!window.confirm("Nak padam pesanan ni? Tak boleh undo tau!")) return;
    try {
      await deleteDoc(doc(db, "orders", id));
      if (expandedId === id) setExpandedId(null);
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal padam. Cuba lagi.");
    }
  };

  if (loading) return <div style={styles.loading}>Tunggu sekejap...</div>;

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>🧾 Sejarah Pesanan</h1>

      {/* FILTERS */}
      <div style={styles.filterRow}>
        <select
          style={styles.select}
          value={selectedMonth}
          onChange={(e) => { setSelectedMonth(e.target.value); setExpandedId(null); }}
        >
          {allMonths.length === 0 && (
            <option value={monthKey(new Date())}>{monthLabel(monthKey(new Date()))}</option>
          )}
          {allMonths.map((m) => (
            <option key={m} value={m}>{monthLabel(m)}</option>
          ))}
        </select>

        <input
          style={styles.search}
          placeholder="🔍 Cari nama item..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* MONTH SUMMARY */}
      <div style={styles.summaryRow}>
        <div style={styles.summaryChip}>
          <span style={styles.chipLabel}>Jumlah Pesanan</span>
          <span style={styles.chipValue}>{filtered.length}</span>
        </div>
        <div style={styles.summaryChip}>
          <span style={styles.chipLabel}>Jualan</span>
          <span style={styles.chipValue}>RM{monthTotal.toFixed(2)}</span>
        </div>
        <div style={{ ...styles.summaryChip, borderColor: monthProfit >= 0 ? "#16a34a33" : "#ef444433" }}>
          <span style={styles.chipLabel}>Untung</span>
          <span style={{ ...styles.chipValue, color: monthProfit >= 0 ? "#16a34a" : "#ef4444" }}>
            RM{monthProfit.toFixed(2)}
          </span>
        </div>
      </div>

      {/* ORDER LIST */}
      {filtered.length === 0 ? (
        <p style={styles.empty}>Takde pesanan untuk bulan ni.</p>
      ) : (
        <div style={styles.list}>
          {filtered.map((order, idx) => {
            const isExpanded = expandedId === order.id;
            const orderProfit = order.profit || 0;

            return (
              <div key={order.id} style={styles.orderCard}>
                {/* ORDER HEADER ROW */}
                <div
                  style={styles.orderHeader}
                  onClick={() => setExpandedId(isExpanded ? null : order.id)}
                >
                  <div style={styles.orderLeft}>
                    <span style={styles.orderNum}>#{filtered.length - idx}</span>
                    <div>
                      <div style={styles.orderDate}>{formatDate(order.date)}</div>
                      <div style={styles.orderTime}>{formatTime(order.date)}</div>
                    </div>
                  </div>

                  <div style={styles.orderRight}>
                    <div style={styles.orderTotal}>RM{(order.total || 0).toFixed(2)}</div>
                    <div style={{
                      ...styles.orderProfit,
                      color: orderProfit >= 0 ? "#16a34a" : "#ef4444"
                    }}>
                      {orderProfit >= 0 ? "+" : ""}RM{orderProfit.toFixed(2)}
                    </div>
                  </div>

                  <span style={styles.chevron}>{isExpanded ? "▲" : "▼"}</span>
                </div>

                {/* EXPANDED DETAIL */}
                {isExpanded && (
                  <div style={styles.orderDetail}>
                    <div style={styles.detailHeader}>
                      <span style={{ flex: 2 }}>Item</span>
                      <span style={{ textAlign: "center", width: 40 }}>Qty</span>
                      <span style={{ textAlign: "right", flex: 1 }}>Harga</span>
                      <span style={{ textAlign: "right", flex: 1 }}>Jumlah</span>
                    </div>

                    {(order.items || []).map((item, i) => (
                      <div key={i} style={styles.detailRow}>
                        <span style={{ flex: 2 }}>{item.name}</span>
                        <span style={{ textAlign: "center", width: 40, color: "#888" }}>
                          {item.qty || 1}x
                        </span>
                        <span style={{ textAlign: "right", flex: 1, color: "#555" }}>
                          RM{Number(item.price).toFixed(2)}
                        </span>
                        <span style={{ textAlign: "right", flex: 1, fontWeight: 600 }}>
                          RM{(Number(item.price) * (item.qty || 1)).toFixed(2)}
                        </span>
                      </div>
                    ))}

                    <div style={styles.detailFooter}>
                      <div style={styles.footerRow}>
                        <span style={{ color: "#888" }}>Modal</span>
                        <span style={{ color: "#888" }}>RM{(order.totalCost || 0).toFixed(2)}</span>
                      </div>
                      <div style={styles.footerRow}>
                        <span style={{ fontWeight: 700 }}>Jumlah Bayar</span>
                        <span style={{ fontWeight: 700 }}>RM{(order.total || 0).toFixed(2)}</span>
                      </div>
                      <div style={styles.footerRow}>
                        <span style={{ color: orderProfit >= 0 ? "#16a34a" : "#ef4444", fontWeight: 700 }}>
                          Untung
                        </span>
                        <span style={{ color: orderProfit >= 0 ? "#16a34a" : "#ef4444", fontWeight: 700 }}>
                          RM{orderProfit.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      style={styles.deleteBtn}
                      onClick={() => handleDelete(order.id)}
                    >
                      🗑️ Padam Pesanan
                    </button>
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
  loading: { textAlign: "center", padding: 60, color: "#aaa", fontFamily: "sans-serif" },
  title: { fontSize: 24, fontWeight: 800, color: "#111", marginBottom: 16 },
  filterRow: { display: "flex", gap: 10, marginBottom: 14 },
  select: { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, backgroundColor: "#fff", cursor: "pointer" },
  search: { flex: 1, padding: "8px 12px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, outline: "none" },
  summaryRow: { display: "flex", gap: 10, marginBottom: 16 },
  summaryChip: { flex: 1, backgroundColor: "#fff", borderRadius: 10, padding: "10px 12px", border: "1.5px solid #e5e7eb", display: "flex", flexDirection: "column", gap: 2 },
  chipLabel: { fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: 0.5 },
  chipValue: { fontSize: 16, fontWeight: 800, color: "#111" },
  empty: { color: "#aaa", fontStyle: "italic", textAlign: "center", marginTop: 40 },
  list: { display: "flex", flexDirection: "column", gap: 8 },
  orderCard: { backgroundColor: "#fff", borderRadius: 12, border: "1.5px solid #e5e7eb", overflow: "hidden" },
  orderHeader: { display: "flex", alignItems: "center", padding: "12px 14px", cursor: "pointer", gap: 10 },
  orderLeft: { display: "flex", alignItems: "center", gap: 10, flex: 1 },
  orderNum: { fontSize: 12, fontWeight: 700, color: "#aaa", minWidth: 28 },
  orderDate: { fontSize: 13, fontWeight: 600, color: "#111" },
  orderTime: { fontSize: 11, color: "#aaa", marginTop: 1 },
  orderRight: { textAlign: "right", marginRight: 8 },
  orderTotal: { fontSize: 14, fontWeight: 700, color: "#111" },
  orderProfit: { fontSize: 12, fontWeight: 600, marginTop: 1 },
  chevron: { fontSize: 10, color: "#aaa" },
  orderDetail: { borderTop: "1.5px solid #f3f4f6", padding: "12px 14px" },
  detailHeader: { display: "flex", alignItems: "center", fontSize: 11, fontWeight: 700, color: "#aaa", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  detailRow: { display: "flex", alignItems: "center", fontSize: 13, color: "#111", paddingBottom: 6, marginBottom: 6, borderBottom: "1px solid #f9fafb" },
  detailFooter: { marginTop: 10, paddingTop: 10, borderTop: "1.5px solid #f3f4f6", display: "flex", flexDirection: "column", gap: 6 },
  footerRow: { display: "flex", justifyContent: "space-between", fontSize: 13 },
  deleteBtn: { marginTop: 12, width: "100%", padding: "8px", backgroundColor: "#fff", border: "1.5px solid #fca5a5", borderRadius: 8, color: "#ef4444", fontWeight: 700, fontSize: 13, cursor: "pointer" },
};