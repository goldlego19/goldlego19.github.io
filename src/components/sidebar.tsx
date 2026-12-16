import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Palette,
  Settings,
  LogIn,
  LogOut,
  Menu,
  X,
  Lock,
  Wallet,
  NotebookPen,
} from "lucide-react";
import type { User } from "firebase/auth";
import type { AccentColor } from "../theme";

export type SidebarWidget = {
  id: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
};

const accentStyles: Record<
  AccentColor,
  { pill: string; text: string; dot: string; badge: string }
> = {
  blue: {
    pill: "bg-blue-500/80 shadow-[0_0_18px_rgba(59,130,246,0.45)]",
    text: "text-blue-300",
    dot: "bg-blue-400",
    badge: "bg-blue-500/20 text-blue-200",
  },
  green: {
    pill: "bg-emerald-500/80 shadow-[0_0_18px_rgba(16,185,129,0.45)]",
    text: "text-emerald-300",
    dot: "bg-emerald-400",
    badge: "bg-emerald-500/20 text-emerald-200",
  },
  purple: {
    pill: "bg-violet-500/80 shadow-[0_0_18px_rgba(139,92,246,0.45)]",
    text: "text-violet-300",
    dot: "bg-violet-400",
    badge: "bg-violet-500/20 text-violet-200",
  },
  orange: {
    pill: "bg-amber-500/80 shadow-[0_0_18px_rgba(245,158,11,0.45)]",
    text: "text-amber-300",
    dot: "bg-amber-400",
    badge: "bg-amber-500/20 text-amber-200",
  },
  pink: {
    pill: "bg-rose-500/80 shadow-[0_0_18px_rgba(244,63,94,0.45)]",
    text: "text-rose-300",
    dot: "bg-rose-400",
    badge: "bg-rose-500/20 text-rose-200",
  },
  red: {
    pill: "bg-red-500/80 shadow-[0_0_18px_rgba(239,68,68,0.45)]",
    text: "text-red-300",
    dot: "bg-red-400",
    badge: "bg-red-500/20 text-red-200",
  },
};

// Collapsed: a thin divider stands in for the section label.
const SectionLabel = ({
  children,
  collapsed,
}: {
  children: ReactNode;
  collapsed: boolean;
}) =>
  collapsed ? (
    <div className="mx-3 my-3 h-px bg-white/10" />
  ) : (
    <p className="px-3 pt-5 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">
      {children}
    </p>
  );

const itemClass = (collapsed: boolean) =>
  `group flex w-full items-center rounded-xl py-2 text-sm transition-colors ${
    collapsed ? "justify-center px-0" : "gap-3 px-3"
  }`;

export type DashboardView = "overview" | "finance" | "notes";

type SidebarProps = {
  widgets: SidebarWidget[];
  widgetOrder: string[];
  visibleWidgets: Record<string, boolean>;
  toggleWidget: (id: string) => void;
  moveWidget: (index: number, direction: "up" | "down") => void;
  accentColor: AccentColor;
  user: User | null;
  onCustomize: () => void;
  onLogin: () => void;
  onLogout: () => void;
  view: DashboardView;
  onShowOverview: () => void;
  onShowNotes: () => void;
  // Finance section content; rendered only when signed in. `afterNavigate`
  // closes the mobile drawer.
  financeSlot?: (collapsed: boolean, afterNavigate: () => void) => ReactNode;
};

const SidebarContent = ({
  widgets,
  widgetOrder,
  visibleWidgets,
  toggleWidget,
  moveWidget,
  accentColor,
  user,
  onCustomize,
  onLogin,
  onLogout,
  financeSlot,
  view,
  onShowOverview,
  onShowNotes,
  onClose,
  collapsed = false,
  onToggleCollapsed,
  widgetsOpen,
  onToggleWidgets,
}: SidebarProps & {
  widgetsOpen: boolean;
  onToggleWidgets: () => void;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) => {
  const accent = accentStyles[accentColor];
  const shownCount = widgetOrder.filter((id) => visibleWidgets[id]).length;
  const item = itemClass(collapsed);

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div
        className={`flex items-center pb-4 border-b border-white/10 ${
          collapsed ? "flex-col gap-3" : "gap-3 px-2"
        }`}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
          <LayoutDashboard size={18} className={accent.text} />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              Home Dashboard
            </p>
            <p className="truncate text-[11px] text-white/45">
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "short",
              })}
            </p>
          </div>
        )}
        {onToggleCollapsed && (
          <button
            onClick={onToggleCollapsed}
            className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronsRight size={16} />
            ) : (
              <ChevronsLeft size={16} />
            )}
          </button>
        )}
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            title="Close menu"
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="-mx-1 flex-1 overflow-y-auto overflow-x-hidden px-1 scrollbar-thin scrollbar-thumb-white/10">
        <SectionLabel collapsed={collapsed}>Dashboard</SectionLabel>
        <button
          onClick={() => {
            onShowOverview();
            onClose?.();
          }}
          className={`${item} ${
            view === "overview"
              ? `${accent.pill} text-white font-medium`
              : "text-white/85 hover:bg-white/10"
          }`}
          title={collapsed ? `Overview · ${shownCount} widgets` : undefined}
        >
          <LayoutDashboard
            size={16}
            className={view === "overview" ? "" : accent.text}
          />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Overview</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                  view === "overview" ? "bg-black/20" : accent.badge
                }`}
              >
                {shownCount}
              </span>
            </>
          )}
        </button>

        {collapsed ? (
          <SectionLabel collapsed>Widgets</SectionLabel>
        ) : (
          <button
            onClick={onToggleWidgets}
            className="group flex w-full items-center gap-2 px-3 pt-5 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35 hover:text-white/60"
            aria-expanded={widgetsOpen}
          >
            <span className="flex-1 text-left">Widgets</span>
            <span className="normal-case tracking-normal">
              {shownCount}/{widgetOrder.length}
            </span>
            <ChevronDown
              size={12}
              className={`transition-transform ${widgetsOpen ? "" : "-rotate-90"}`}
            />
          </button>
        )}
        {/* The icon rail always lists the widgets: it has no header to
            reopen them from. */}
        {(collapsed || widgetsOpen) && (
          <ul className="space-y-0.5">
            {widgetOrder.map((id, index) => {
              const widget = widgets.find((w) => w.id === id);
              if (!widget) return null;
              const Icon = widget.icon;
              const visible = visibleWidgets[id];

              // Collapsed: the icon itself toggles visibility.
              if (collapsed) {
                return (
                  <li key={id}>
                    <button
                      onClick={() => toggleWidget(id)}
                      className={`${item} hover:bg-white/10 ${
                        visible ? accent.text : "text-white/25"
                      }`}
                      title={`${widget.label} · ${visible ? "click to hide" : "click to show"}`}
                    >
                      <Icon size={16} />
                    </button>
                  </li>
                );
              }

              return (
                <li
                  key={id}
                  className={`${item} hover:bg-white/10 ${
                    visible ? "text-white/85" : "text-white/35"
                  }`}
                >
                  <Icon size={16} className={visible ? accent.text : ""} />
                  <span className="flex-1 truncate">{widget.label}</span>
                  <span className="flex items-center opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => moveWidget(index, "up")}
                      disabled={index === 0}
                      className="rounded p-0.5 text-white/50 hover:text-white disabled:opacity-20"
                      title="Move earlier"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      onClick={() => moveWidget(index, "down")}
                      disabled={index === widgetOrder.length - 1}
                      className="rounded p-0.5 text-white/50 hover:text-white disabled:opacity-20"
                      title="Move later"
                    >
                      <ChevronDown size={14} />
                    </button>
                  </span>
                  <button
                    onClick={() => toggleWidget(id)}
                    className="rounded p-1 text-white/50 hover:bg-white/10 hover:text-white"
                    title={visible ? "Hide widget" : "Show widget"}
                  >
                    {visible ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <SectionLabel collapsed={collapsed}>Tabs</SectionLabel>
        {user ? (
          (financeSlot?.(collapsed, () => onClose?.()) ?? null)
        ) : (
          <button
            onClick={onLogin}
            className={`${item} text-white/40 hover:bg-white/10 hover:text-white/70`}
            title={collapsed ? "Sign in to see finances" : undefined}
          >
            {collapsed ? (
              <Lock size={16} />
            ) : (
              <>
                <Wallet size={16} />
                <span className="flex-1 text-left">Finance</span>
                <Lock size={13} />
              </>
            )}
          </button>
        )}

        {user ? (
          <button
            onClick={() => {
              onShowNotes();
              onClose?.();
            }}
            className={`${item} ${
              view === "notes"
                ? `${accent.pill} font-medium text-white`
                : "text-white/85 hover:bg-white/10"
            }`}
            title={collapsed ? "Notes" : undefined}
          >
            <NotebookPen
              size={16}
              className={view === "notes" ? "" : accent.text}
            />
            {!collapsed && <span className="flex-1 text-left">Notes</span>}
          </button>
        ) : (
          <button
            onClick={onLogin}
            className={`${item} text-white/40 hover:bg-white/10 hover:text-white/70`}
            title={collapsed ? "Sign in to see notes" : undefined}
          >
            {collapsed ? (
              <Lock size={16} />
            ) : (
              <>
                <NotebookPen size={16} />
                <span className="flex-1 text-left">Notes</span>
                <Lock size={13} />
              </>
            )}
          </button>
        )}

        <SectionLabel collapsed={collapsed}>System</SectionLabel>
        <button
          onClick={onCustomize}
          className={`${item} text-white/70 hover:bg-white/10 hover:text-white`}
          title={collapsed ? "Customize" : undefined}
        >
          <Palette size={16} />
          {!collapsed && <span>Customize</span>}
        </button>
        <Link
          to="/about"
          className={`${item} text-white/70 hover:bg-white/10 hover:text-white`}
          title={collapsed ? "Settings" : undefined}
        >
          <Settings size={16} />
          {!collapsed && <span>Settings</span>}
        </Link>
      </nav>

      {/* Account card, like the plan card at the bottom of the reference */}
      <div
        className={`mt-3 rounded-2xl border border-white/10 bg-white/[0.06] ${
          collapsed ? "p-1.5" : "p-3"
        }`}
      >
        {user ? (
          <div
            className={`flex items-center ${collapsed ? "flex-col gap-2" : "gap-3"}`}
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                title={collapsed ? (user.displayName ?? undefined) : undefined}
                className="h-9 w-9 shrink-0 rounded-full border border-white/20"
              />
            ) : (
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${accent.badge}`}
              >
                {(user.displayName ?? "?").slice(0, 1)}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {user.displayName}
                </p>
                <p className="flex items-center gap-1.5 text-[10px] text-white/45">
                  <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} />
                  Signed in
                </p>
              </div>
            )}
            <button
              onClick={onLogout}
              className="rounded-lg p-2 text-red-300/80 hover:bg-red-500/15 hover:text-red-200"
              title="Logout"
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <button
            onClick={onLogin}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/90 py-2 text-sm font-semibold text-gray-900 hover:bg-white"
            title={collapsed ? "Sign in" : undefined}
          >
            <LogIn size={15} />
            {!collapsed && "Sign in"}
          </button>
        )}
      </div>
    </div>
  );
};

const panelClass = "glass-panel";

const COLLAPSED_KEY = "sidebarCollapsed";
const WIDGETS_OPEN_KEY = "sidebarWidgetsOpen";

const Sidebar = (props: SidebarProps) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSED_KEY) === "true",
  );

  const [widgetsOpen, setWidgetsOpen] = useState(
    () => localStorage.getItem(WIDGETS_OPEN_KEY) !== "false",
  );
  const toggleWidgets = () =>
    setWidgetsOpen((current) => {
      localStorage.setItem(WIDGETS_OPEN_KEY, String(!current));
      return !current;
    });

  const toggleCollapsed = () =>
    setCollapsed((current) => {
      localStorage.setItem(COLLAPSED_KEY, String(!current));
      return !current;
    });

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <>
      {/* Desktop: pinned panel, collapsible to an icon rail */}
      <aside
        className={`relative z-20 hidden lg:block shrink-0 m-4 mr-0 transition-[width,padding] duration-300 ease-out ${panelClass} ${
          collapsed ? "w-[76px] p-3" : "w-64 p-4"
        }`}
      >
        <SidebarContent
          {...props}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
          widgetsOpen={widgetsOpen}
          onToggleWidgets={toggleWidgets}
        />
      </aside>

      {/* Mobile: hamburger + slide-in drawer (always expanded) */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 lg:hidden h-11 w-11 inline-flex items-center justify-center rounded-full bg-black/35 hover:bg-black/55 text-gray-200 backdrop-blur-xl border border-white/10 shadow-2xl"
        title="Menu"
      >
        <Menu size={20} />
      </button>
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: "-105%" }}
              animate={{ x: 0 }}
              exit={{ x: "-105%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className={`absolute left-3 top-3 bottom-3 w-[min(18rem,calc(100vw-1.5rem))] bg-gray-950/70 p-4 ${panelClass}`}
            >
              <SidebarContent
                {...props}
                widgetsOpen={widgetsOpen}
                onToggleWidgets={toggleWidgets}
                onClose={() => setMobileOpen(false)}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Sidebar;
