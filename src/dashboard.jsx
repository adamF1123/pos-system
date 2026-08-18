import { useState, useEffect } from "react";
import { db } from "./firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import emailjs from "@emailjs/browser";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from "recharts";

// ── helpers ──────────────────────────────────────────────────────────────────

const EMAILJS_SERVICE = "service_j91pyak";
const EMAILJS_TEMPLATE = "template_2uymzia";
const EMAILJS_PUBLIC_KEY = "cppuhegSinkHI4lvT";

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

// ── main component ────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [expenses, setPerbelanjaan] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingExp, setLoadingExp] = useState(true);

  // expense form
  const [expForm, setExpForm] = useState({ description: "", amount: "", month: monthKey(new Date()) });
  const [savingExp, setSavingExp] = useState(false);
  const [showExpForm, setShowExpForm] = useState(false);

  // selected month for detail view
  const [selectedMonth, setSelectedMonth] = useState(monthKey(new Date()));
  const [sendingEmail, setSendingEmail] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null); // { id, description, amount }

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "orders"),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => toDate(b.date) - toDate(a.date));
        setOrders(items);
        setLoadingOrders(false);
      },
      (err) => {
        console.error("Orders listener error:", err);
        setLoadingOrders(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "expenses"),
      (snap) => {
        setPerbelanjaan(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoadingExp(false);
      },
      (err) => {
        console.error("Perbelanjaan listener error:", err);
        setLoadingExp(false);
      }
    );
    return () => unsub();
  }, []);

  // ── derived data ────────────────────────────────────────────────────────────

  // group orders by month
  const ordersByMonth = {};
  orders.forEach((o) => {
    const key = monthKey(toDate(o.date));
    if (!ordersByMonth[key]) ordersByMonth[key] = [];
    ordersByMonth[key].push(o);
  });

  // group expenses by month
  const expensesByMonth = {};
  expenses.forEach((e) => {
    if (!expensesByMonth[e.month]) expensesByMonth[e.month] = [];
    expensesByMonth[e.month].push(e);
  });

  // all months that have data
  const allMonths = Array.from(
    new Set([...Object.keys(ordersByMonth), ...Object.keys(expensesByMonth)])
  ).sort();

  // chart data: monthly revenue, cost, expenses, net profit
  const chartData = allMonths.map((key) => {
    const monthOrders = ordersByMonth[key] || [];
    const revenue = monthOrders.reduce((s, o) => s + (o.total || 0), 0);
    const cogs = monthOrders.reduce((s, o) => s + (o.totalCost || 0), 0);
    const expTotal = (expensesByMonth[key] || []).reduce((s, e) => s + (e.amount || 0), 0);
    const netProfit = revenue - cogs - expTotal;
    return {
      month: monthLabel(key),
      key,
      Jualan: parseFloat(revenue.toFixed(2)),
      "Modal": parseFloat(cogs.toFixed(2)),
      Perbelanjaan: parseFloat(expTotal.toFixed(2)),
      "Untung Bersih": parseFloat(netProfit.toFixed(2)),
    };
  });

  // selected month detail
  const selOrders = ordersByMonth[selectedMonth] || [];
  const selPerbelanjaan = expensesByMonth[selectedMonth] || [];
  const selJualan = selOrders.reduce((s, o) => s + (o.total || 0), 0);
  const selCogs = selOrders.reduce((s, o) => s + (o.totalCost || 0), 0);
  const selExpTotal = selPerbelanjaan.reduce((s, e) => s + (e.amount || 0), 0);
  const selNetProfit = selJualan - selCogs - selExpTotal;

  // top items for selected month
  const itemMap = {};
  selOrders.forEach((o) => {
    (o.items || []).forEach((item) => {
      if (!itemMap[item.name]) itemMap[item.name] = { name: item.name, qty: 0, revenue: 0, profit: 0 };
      itemMap[item.name].qty += item.qty || 1;
      itemMap[item.name].revenue += (item.price || 0) * (item.qty || 1);
      itemMap[item.name].profit += ((item.price || 0) - (item.costPrice || 0)) * (item.qty || 1);
    });
  });
  const topItems = Object.values(itemMap).sort((a, b) => b.revenue - a.revenue);

  // ── expense handlers ────────────────────────────────────────────────────────

  const handleAddExpense = async () => {
    const desc = expForm.description.trim();
    const amount = parseFloat(expForm.amount);
    if (!desc || isNaN(amount) || amount <= 0) {
      alert("Sila isi description dan amount yang betul.");
      return;
    }
    setSavingExp(true);
    try {
      await addDoc(collection(db, "expenses"), {
        description: desc,
        amount,
        month: expForm.month,
        date: new Date(),
      });
      setExpForm({ description: "", amount: "", month: expForm.month });
      setShowExpForm(false);
    } catch (err) {
      console.error(err);
      alert("Error saving expense.");
    } finally {
      setSavingExp(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm("Delete expense ini?")) return;
    await deleteDoc(doc(db, "expenses", id));
  };

  // ── render ──────────────────────────────────────────────────────────────────

  if (loadingOrders || loadingExp) {
    return <div style={styles.loading}>Tunggu sekejap...</div>;
  }

  const handleEditExpense = (exp) => {
    setEditingExpense({ id: exp.id, description: exp.description, amount: String(exp.amount) });
  };

  const handleUpdateExpense = async () => {
    if (!editingExpense) return;
    const description = editingExpense.description.trim();
    const amount = parseFloat(editingExpense.amount);
    if (!description || isNaN(amount) || amount <= 0) {
      alert("Isi semua bahagian dengan betul ye.");
      return;
    }
    try {
      await updateDoc(doc(db, "expenses", editingExpense.id), { description, amount });
      setEditingExpense(null);
    } catch (err) {
      console.error(err);
      alert("Alamak, gagal kemaskini. Cuba lagi.");
    }
  };

  const handleSendEmail = async () => {
    setSendingEmail(true);
    try {
      const params = {
        month: monthLabel(selectedMonth),
        total_orders: String(selOrders.length),
        revenue: selJualan.toFixed(2),
        cogs: selCogs.toFixed(2),
        expenses: selExpTotal.toFixed(2),
        net_profit: selNetProfit.toFixed(2),
        profit_status: selNetProfit >= 0
          ? `Tahniah! Untung sebanyak RM${selNetProfit.toFixed(2)} bulan ini.`
          : `Rugi sebanyak RM${Math.abs(selNetProfit).toFixed(2)} bulan ini. Semoga bulan depan lebih baik!`,
      };
      await emailjs.send(EMAILJS_SERVICE, EMAILJS_TEMPLATE, params, EMAILJS_PUBLIC_KEY);
      alert("Berjaya! Email dah dihantar.");
    } catch (err) {
      console.error(err);
      alert("Alamak, email tak berjaya. Semak balik tetapan EmailJS.");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>📊 Laporan</h1>

      {/* MONTH SELECTOR */}
      <div style={styles.monthRow}>
        <label style={styles.label}>Tengok bulan:</label>
        <select
          style={styles.select}
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
        >
          {allMonths.length === 0 && (
            <option value={monthKey(new Date())}>{monthLabel(monthKey(new Date()))}</option>
          )}
          {allMonths.map((m) => (
            <option key={m} value={m}>{monthLabel(m)}</option>
          ))}
        </select>
      </div>

      {/* STAT CARDS */}
      <div style={styles.cardGrid}>
        <StatCard label="Jualan" value={`RM${selJualan.toFixed(2)}`} color="#2563eb" />
        <StatCard label="Modal" value={`RM${selCogs.toFixed(2)}`} color="#f59e0b" />
        <StatCard label="Perbelanjaan" value={`RM${selExpTotal.toFixed(2)}`} color="#ef4444" />
        <StatCard
          label="Untung Bersih"
          value={`RM${selNetProfit.toFixed(2)}`}
          color={selNetProfit >= 0 ? "#16a34a" : "#ef4444"}
          big
        />
      </div>

      {/* SEND REPORT BUTTON */}
      <button
        onClick={handleSendEmail}
        disabled={sendingEmail || selOrders.length === 0}
        style={{
          ...styles.emailBtn,
          opacity: sendingEmail || selOrders.length === 0 ? 0.5 : 1,
          marginBottom: 16,
        }}
      >
        {sendingEmail ? "Menghantar..." : "📧 Hantar Laporan ke Email"}
      </button>

      {/* MONTHLY TREND CHART */}
      {chartData.length > 0 && (
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Trend Bulanan</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `RM${v.toFixed(2)}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="Jualan" stroke="#2563eb" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Untung Bersih" stroke="#16a34a" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="Perbelanjaan" stroke="#ef4444" strokeWidth={2} dot={false} strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* TOP ITEMS CHART */}
      {topItems.length > 0 && (
        <div style={styles.card}>
          <h2 style={styles.cardTitle}>Item Paling Laris — {monthLabel(selectedMonth)}</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={topItems} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `RM${v.toFixed(2)}`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Jualan" fill="#2563eb" radius={[4, 4, 0, 0]} />
              <Bar dataKey="profit" name="Untung" fill="#16a34a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>

          {/* Item breakdown table */}
          <div style={styles.tableWrap}>
            <div style={styles.tableHeader}>
              <span style={{ flex: 2 }}>Item</span>
              <span style={{ flex: 1, textAlign: "center" }}>Qty</span>
              <span style={{ flex: 1, textAlign: "right" }}>Jualan</span>
              <span style={{ flex: 1, textAlign: "right" }}>Untung</span>
            </div>
            {topItems.map((item) => (
              <div key={item.name} style={styles.tableRow}>
                <span style={{ flex: 2, fontWeight: 600 }}>{item.name}</span>
                <span style={{ flex: 1, textAlign: "center", color: "#555" }}>{item.qty}x</span>
                <span style={{ flex: 1, textAlign: "right" }}>RM{item.revenue.toFixed(2)}</span>
                <span style={{ flex: 1, textAlign: "right", color: item.profit >= 0 ? "#16a34a" : "#ef4444", fontWeight: 700 }}>
                  RM{item.profit.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EXPENSES SECTION */}
      <div style={styles.card}>
        <div style={styles.expHeader}>
          <h2 style={{ ...styles.cardTitle, margin: 0 }}>
            💸 Perbelanjaan — {monthLabel(selectedMonth)}
          </h2>
          <button style={styles.addBtn} onClick={() => setShowExpForm((v) => !v)}>
            {showExpForm ? "Tutup" : "+ Tambah"}
          </button>
        </div>

        {showExpForm && (
          <div style={styles.expForm}>
            <input
              style={styles.input}
              placeholder="Keterangan (cth: Gas, Bahan, Plastik)"
              value={expForm.description}
              onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
            />
            <div style={{ display: "flex", gap: 8 }}>
              <input
                style={{ ...styles.input, flex: 1 }}
                type="number"
                placeholder="Jumlah (RM)"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
              />
              <select
                style={{ ...styles.input, flex: 1 }}
                value={expForm.month}
                onChange={(e) => setExpForm({ ...expForm, month: e.target.value })}
              >
                {allMonths.map((m) => (
                  <option key={m} value={m}>{monthLabel(m)}</option>
                ))}
                {!allMonths.includes(monthKey(new Date())) && (
                  <option value={monthKey(new Date())}>{monthLabel(monthKey(new Date()))}</option>
                )}
              </select>
            </div>
            <button
              style={{ ...styles.saveBtn, opacity: savingExp ? 0.6 : 1 }}
              onClick={handleAddExpense}
              disabled={savingExp}
            >
              {savingExp ? "Saving..." : "Simpan"}
            </button>
          </div>
        )}

        {selPerbelanjaan.length === 0 ? (
          <p style={styles.empty}>Takde perbelanjaan untuk bulan ni.</p>
        ) : (
          <div style={{ marginTop: 8 }}>
            {selPerbelanjaan.map((exp) => (
              <div key={exp.id}>
                {editingExpense && editingExpense.id === exp.id ? (
                  // INLINE EDIT FORM
                  <div style={{ ...styles.expRow, flexDirection: "column", alignItems: "stretch", gap: 8, padding: "10px 4px" }}>
                    <input
                      style={styles.inlineInput}
                      value={editingExpense.description}
                      onChange={(e) => setEditingExpense({ ...editingExpense, description: e.target.value })}
                      placeholder="Keterangan"
                    />
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        style={{ ...styles.inlineInput, flex: 1 }}
                        type="number"
                        value={editingExpense.amount}
                        onChange={(e) => setEditingExpense({ ...editingExpense, amount: e.target.value })}
                        placeholder="Jumlah (RM)"
                      />
                      <button style={styles.saveInlineBtn} onClick={handleUpdateExpense}>✓ Simpan</button>
                      <button style={styles.cancelInlineBtn} onClick={() => setEditingExpense(null)}>✕</button>
                    </div>
                  </div>
                ) : (
                  // NORMAL ROW
                  <div style={styles.expRow}>
                    <span style={{ flex: 2 }}>{exp.description}</span>
                    <span style={{ flex: 1, textAlign: "right", fontWeight: 700, color: "#ef4444" }}>
                      RM{Number(exp.amount).toFixed(2)}
                    </span>
                    <button style={styles.editExpBtn} onClick={() => handleEditExpense(exp)}>✏️</button>
                    <button style={styles.delBtn} onClick={() => handleDeleteExpense(exp.id)}>🗑️</button>
                  </div>
                )}
              </div>
            ))}
            <div style={{ ...styles.expRow, borderTop: "2px solid #f3f4f6", fontWeight: 700 }}>
              <span style={{ flex: 2 }}>JUMLAH</span>
              <span style={{ flex: 1, textAlign: "right", color: "#ef4444" }}>
                RM{selExpTotal.toFixed(2)}
              </span>
              <span style={{ width: 32 }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, color, big }) {
  return (
    <div style={{
      backgroundColor: "#fff",
      borderRadius: 12,
      padding: big ? "16px 14px" : "12px 14px",
      border: `1.5px solid ${color}22`,
      borderLeft: `4px solid ${color}`,
      display: "flex",
      flexDirection: "column",
      gap: 4,
    }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 }}>
        {label}
      </span>
      <span style={{ fontSize: big ? 22 : 18, fontWeight: 800, color }}>
        {value}
      </span>
    </div>
  );
}

const styles = {
  container: { maxWidth: 600, margin: "0 auto", padding: "20px 16px", fontFamily: "sans-serif", backgroundColor: "#f9fafb", minHeight: "100vh" },
  loading: { textAlign: "center", padding: 60, color: "#aaa", fontFamily: "sans-serif" },
  title: { fontSize: 24, fontWeight: 800, color: "#111", marginBottom: 16 },
  monthRow: { display: "flex", alignItems: "center", gap: 10, marginBottom: 16 },
  label: { fontSize: 13, fontWeight: 600, color: "#555" },
  select: { padding: "7px 10px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, backgroundColor: "#fff", cursor: "pointer" },
  cardGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 },
  card: { backgroundColor: "#fff", borderRadius: 12, padding: "16px", border: "1.5px solid #e5e7eb", marginBottom: 16 },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#111", marginBottom: 14 },
  tableWrap: { marginTop: 14, borderRadius: 8, overflow: "hidden", border: "1px solid #f3f4f6" },
  tableHeader: { display: "flex", padding: "8px 12px", backgroundColor: "#f9fafb", fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 },
  tableRow: { display: "flex", padding: "9px 12px", borderTop: "1px solid #f3f4f6", fontSize: 13, color: "#111" },
  expHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  addBtn: { padding: "6px 14px", backgroundColor: "#2563eb", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer", fontSize: 13 },
  expForm: { backgroundColor: "#f9fafb", borderRadius: 10, padding: 12, marginBottom: 12, display: "flex", flexDirection: "column", gap: 8 },
  input: { padding: "8px 10px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, outline: "none", boxSizing: "border-box", width: "100%" },
  saveBtn: { padding: "9px", backgroundColor: "#16a34a", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer", fontSize: 14 },
  empty: { color: "#aaa", fontStyle: "italic", fontSize: 13, textAlign: "center", padding: "12px 0" },
  expRow: { display: "flex", alignItems: "center", padding: "9px 4px", borderTop: "1px solid #f3f4f6", fontSize: 13, color: "#111", gap: 8 },
  delBtn: { background: "none", border: "none", cursor: "pointer", fontSize: 15, width: 32 },
  emailBtn: { width: "100%", padding: "12px", backgroundColor: "#7c3aed", color: "#fff", border: "none", borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: "pointer" },
  editExpBtn: { background: "none", border: "none", cursor: "pointer", fontSize: 15, padding: "2px 4px" },
  inlineInput: { padding: "7px 10px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 13, outline: "none", boxSizing: "border-box", width: "100%" },
  saveInlineBtn: { padding: "7px 12px", backgroundColor: "#16a34a", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 13, whiteSpace: "nowrap" },
  cancelInlineBtn: { padding: "7px 10px", backgroundColor: "#f3f4f6", border: "1.5px solid #d1d5db", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 13 },
};