import { Link, NavLink, Navigate, Outlet, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, CircleHelp, Compass, HeartHandshake, LayoutDashboard, LogOut, Menu, ShieldCheck, Sparkles, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAuth } from "./auth";
import type { Role } from "./api";

export function Brand({ compact = false }: { compact?: boolean }) {
  return <Link to="/" className={`brand ${compact ? "brand-compact" : ""}`} aria-label="SafeCircle home">
    <span className="brand-mark"><HeartHandshake size={20} strokeWidth={2.1} /></span>
    <span className="brand-name">SafeCircle<span className="brand-country"> Ethiopia</span></span>
  </Link>;
}

export function Button({ children, variant = "primary", icon, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "quiet" | "danger"; icon?: ReactNode }) {
  return <button className={`button button-${variant}`} {...props}>{children}{icon}</button>;
}

export function Eyebrow({ children }: { children: ReactNode }) { return <div className="eyebrow">{children}</div>; }
export function SectionTitle({ eyebrow, title, detail, action }: { eyebrow?: string; title: string; detail?: string; action?: ReactNode }) {
  return <div className="section-title-row"><div>{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}<h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>;
}

export function Loader({ label = "Loading" }: { label?: string }) { return <div className="loader-wrap" role="status"><span className="spinner" /><span>{label}</span></div>; }
export function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="notice notice-error" role="alert"><div><strong>We couldn’t load this.</strong><span>{message}</span></div>{onRetry && <button className="text-button" onClick={onRetry}>Try again</button>}</div>;
}
export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon">{icon ?? <Compass size={22} />}</span><h3>{title}</h3><p>{message}</p>{action}</div>;
}
export function Toast({ children, tone = "success" }: { children: ReactNode; tone?: "success" | "error" | "info" }) { return <div className={`toast toast-${tone}`} role="status">{children}</div>; }
export function StatusPill({ children, tone }: { children: ReactNode; tone?: string }) { return <span className={`status-pill ${tone ? `status-${tone}` : ""}`}>{children}</span>; }

export function PublicLayout() {
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return <div className="site-shell">
    <header className="site-header"><div className="site-header-inner"><Brand />
      <button className="mobile-menu-toggle" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>{open ? <X size={21} /> : <Menu size={21} />}</button>
      <nav className={`public-nav ${open ? "nav-open" : ""}`} aria-label="Main navigation">
        <NavLink to="/learn/courses" onClick={close}>Learning centre</NavLink>
        <NavLink to="/learn/stories" onClick={close}>Stories</NavLink>
        <NavLink to="/campaigns" onClick={close}>Campaigns</NavLink>
        <NavLink to="/events" onClick={close}>Coffee Talk</NavLink>
        <NavLink to="/earlyshield" onClick={close}>EarlyShield</NavLink>
        <NavLink to="/support" onClick={close}>Find support</NavLink>
        <div className="nav-actions">{loading ? null : user ? <><Link className="button button-secondary nav-dashboard" to="/dashboard" onClick={close}><LayoutDashboard size={16} /> Dashboard</Link><button className="nav-logout" onClick={() => { close(); void logout(); navigate("/", { replace: true }); }}>Sign out</button></> : <><Link className="nav-signin" to="/login" onClick={close}>Sign in</Link><Link className="button button-primary nav-join" to="/register" onClick={close}>Create account <ArrowRight size={16} /></Link></>}</div>
      </nav>
    </div></header>
    <Outlet />
    <footer className="site-footer"><div className="footer-inner"><Brand compact /><span>Learn. Change. Protect.</span><nav><Link to="/support">Verified support directory</Link><Link to="/learn/courses">Learning centre</Link></nav><small>SafeCircle Ethiopia · Educational resources and support navigation</small></div></footer>
  </div>;
}

const roleLinks: Record<Role, { label: string; to: string; icon: ReactNode }[]> = {
  User: [{ label: "Overview", to: "/dashboard", icon: <LayoutDashboard size={18} /> }, { label: "My learning", to: "/dashboard/learning", icon: <BookOpen size={18} /> }, { label: "My profile", to: "/dashboard/profile", icon: <CircleHelp size={18} /> }],
  ProtectedCenter: [{ label: "Overview", to: "/dashboard", icon: <LayoutDashboard size={18} /> }, { label: "Organisation", to: "/dashboard/organisation", icon: <ShieldCheck size={18} /> }, { label: "Services & events", to: "/dashboard/management", icon: <HeartHandshake size={18} /> }],
  Admin: [{ label: "Overview", to: "/dashboard", icon: <LayoutDashboard size={18} /> }, { label: "Review queue", to: "/dashboard/review", icon: <ShieldCheck size={18} /> }, { label: "Users", to: "/dashboard/users", icon: <HeartHandshake size={18} /> }, { label: "Content", to: "/dashboard/content", icon: <BookOpen size={18} /> }, { label: "Campaigns", to: "/dashboard/campaigns", icon: <Compass size={18} /> }, { label: "HerCoins rules", to: "/dashboard/rewards", icon: <Sparkles size={18} /> }, { label: "Audit log", to: "/dashboard/audit", icon: <CircleHelp size={18} /> }],
};

export function DashboardLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  if (loading) return <Loader label="Checking your account" />;
  if (!user) return <Navigate to="/login" replace />;
  return <div className="dashboard-shell">
    <aside className="dashboard-sidebar"><Brand /><div className="sidebar-label">Workspace</div><nav>{roleLinks[user.role].map((item) => <NavLink key={item.to} to={item.to} end={item.to === "/dashboard"} className={({ isActive }) => isActive ? "sidebar-link is-active" : "sidebar-link"}>{item.icon}<span>{item.label}</span></NavLink>)}</nav><div className="sidebar-bottom"><Link className="sidebar-link" to="/"><Compass size={18} /><span>Explore SafeCircle</span></Link><button className="sidebar-link sidebar-signout" onClick={() => { void logout(); navigate("/", { replace: true }); }}><LogOut size={18} /><span>Sign out</span></button></div></aside>
    <div className="dashboard-main"><header className="dashboard-topbar"><div className="mobile-brand"><Brand compact /></div><div className="mobile-dashboard-menu"><button className="mobile-dashboard-toggle" onClick={() => setMobileOpen((open) => !open)} aria-expanded={mobileOpen}>{mobileOpen ? <X size={16} /> : <Menu size={16} />} Menu</button>{mobileOpen && <nav className="mobile-dashboard-links" aria-label="Workspace navigation">{roleLinks[user.role].map((item) => <NavLink key={item.to} to={item.to} end={item.to === "/dashboard"} onClick={() => setMobileOpen(false)}>{item.icon}{item.label}</NavLink>)}<Link to="/" onClick={() => setMobileOpen(false)}><Compass size={18} />Explore SafeCircle</Link></nav>}</div><span className="workspace-label">{user.role === "ProtectedCenter" ? "Partner workspace" : `${user.role} workspace`}</span><div className="account-chip"><span className="avatar">{user.displayName.slice(0, 1).toUpperCase()}</span><span>{user.displayName}</span><StatusPill>{user.role}</StatusPill></div></header><main className="dashboard-content"><Outlet /></main></div>
  </div>;
}

export function PageContainer({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) { return <main className={`page-container ${narrow ? "page-narrow" : ""}`}>{children}</main>; }
export function Field({ label, hint, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) { return <label className="field"><span>{label}</span><input {...props} />{hint && <small>{hint}</small>}</label>; }
export function SelectField({ label, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span><select {...props}>{children}</select></label>; }
export function TextAreaField({ label, hint, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) { return <label className="field"><span>{label}</span><textarea {...props} />{hint && <small>{hint}</small>}</label>; }
