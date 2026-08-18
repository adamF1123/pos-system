import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import App from "./App";
import MenuManager from "./MenuManager";
import Dashboard from "./dashboard";
import History from "./history";
import Stock from "./stock";

function NavBar() {
  const location = useLocation();

  const linkStyle = (path) => ({
    padding: "12px 16px",
    fontWeight: 700,
    fontSize: 14,
    textDecoration: "none",
    color: location.pathname === path ? "#2563eb" : "#888",
    borderBottom: location.pathname === path ? "2.5px solid #2563eb" : "2.5px solid transparent",
    transition: "color 0.15s",
  });

  return (
    <nav style={{ backgroundColor: "#fff", borderBottom: "1.5px solid #e5e7eb" }}>
      <div style={{ display: "flex", gap: 0, maxWidth: 600, margin: "0 auto", padding: "0 16px" }}>
        <Link to="/" style={linkStyle("/")}>🍽️ POS</Link>
        <Link to="/menu" style={linkStyle("/menu")}>⚙️ Menu</Link>
        <Link to="/dashboard" style={linkStyle("/dashboard")}>📊 Laporan</Link>
        <Link to="/history" style={linkStyle("/history")}>🧾 Sejarah</Link>
        <Link to="/stock" style={linkStyle("/stock")}>📦 Stok</Link>
      </div>
    </nav>
  );
}

function Root() {
  return (
    <BrowserRouter>
      <NavBar />
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/menu" element={<MenuManager />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/history" element={<History />} />
        <Route path="/stock" element={<Stock />} />
      </Routes>
    </BrowserRouter>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);