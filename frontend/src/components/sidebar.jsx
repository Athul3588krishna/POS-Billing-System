import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FileText, BarChart2, BarChart3, LayoutDashboard, LogOut, Menu, X, Package, History, Settings, Store } from "lucide-react";
import { clearSession, readSession } from "../api/client";
import { useSettings } from "../context/SettingsContext";
import "./sidebar.css";

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { settings } = useSettings();
  const session = readSession();
  const role = session?.user?.role || localStorage.getItem("userRole");
  const username = session?.user?.name || session?.user?.email || localStorage.getItem("username") || "User";
  const isOwner = role === "owner";
  const [mobileOpen, setMobileOpen] = useState(false);

  const shopName = settings?.shopName || "POS Billing";
  const logoSrc = settings?.logoDataUrl || "";

  const handleLogout = async () => {
    try {
      if (window.posApi?.isElectron) {
        await window.posApi.logout();
      }
    } catch {
      // ignore logout ipc errors
    }
    clearSession();
    window.dispatchEvent(new Event("pos-session-cleared"));
    navigate("/");
  };

  const ownerNavItems = [
    { label: "Dashboard",       icon: <LayoutDashboard size={17}/>, path: "/dashboard"      },
    { label: "Invoice Entry",   icon: <FileText size={17}/>,        path: "/invoice"        },
    { label: "Products",        icon: <Package size={17}/>,         path: "/products"       },
    { label: "Invoice History", icon: <History size={17}/>,         path: "/invoices"       },
    { label: "Daily Report",    icon: <BarChart2 size={17}/>,       path: "/daily-report"   },
    { label: "Monthly Report",  icon: <BarChart3 size={17}/>,       path: "/monthly-report" },
    { label: "Shop Settings",   icon: <Settings size={17}/>,        path: "/settings"       },
  ];

  const staffNavItems = [
    { label: "Invoice Entry",   icon: <FileText size={17}/>,        path: "/invoice"        },
    { label: "Invoice History", icon: <History size={17}/>,         path: "/invoices"       },
    { label: "Daily Report",    icon: <BarChart2 size={17}/>,       path: "/daily-report"   },
  ];

  const navItems = isOwner ? ownerNavItems : staffNavItems;

  const handleNav = (path) => {
    navigate(path);
    setMobileOpen(false);
  };

  return (
    <>
      <div className="mobile-topbar">
        <div className="mobile-brand">
          {logoSrc ? <img src={logoSrc} alt="logo" className="mobile-logo" /> : <Store size={20} color="#2563eb" />}
          <span>{shopName}</span>
        </div>
        <button className="mobile-hamburger" onClick={() => setMobileOpen(true)} aria-label="Open menu">
          <Menu size={22} />
        </button>
      </div>

      {mobileOpen && <div className="sb-overlay" onClick={() => setMobileOpen(false)} />}

      <div className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <button className="sb-close-btn" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X size={20} />
        </button>

        <div className="sb-brand">
          {logoSrc ? <img src={logoSrc} alt="logo" className="sb-logo" /> : <Store size={24} color="#2563eb" />}
          <span>{shopName}</span>
        </div>

        <div className={`sb-role-badge ${isOwner ? "owner" : "staff"}`}>
          {isOwner ? "Owner" : "Staff"} — {username}
        </div>

        <nav className="sb-nav">
          {navItems.map((item) => (
            <button key={item.path}
              className={`sb-btn ${location.pathname === item.path ? "active" : ""}`}
              onClick={() => handleNav(item.path)}>
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          <div className="sb-logout-divider" />
          <button className="sb-btn sb-logout" onClick={handleLogout}>
            <LogOut size={17} />
            <span>Logout</span>
          </button>
        </nav>
      </div>
    </>
  );
};

export default Sidebar;
