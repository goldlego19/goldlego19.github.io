import { useState, useEffect, type ComponentType } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import {
  X,
  Palette,
  LogIn,
  Loader2,
  Activity,
  Wallet,
  Globe,
  CalendarDays,
  Bookmark,
  ImagePlus,
  Trash2,
} from "lucide-react";
import { auth } from "../firebase";
import { signInFinance, signOutFinance } from "../financeFirebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import Sidebar, { type DashboardView } from "../components/sidebar";
import GoogleSearch from "../components/searchbar";
import { type AccentColor } from "../theme";
import StatusWidget from "../components/status-widget";
import BookmarksWidget from "../components/bookmarks";
import MoneyWidget from "../components/money-widget";
import { NotesPage } from "../components/notes-page";
import TimezonesWidget from "../components/timezones";
import CalendarWidget from "../components/calendar-widget";
import { FinanceNav, FinancePage } from "../components/finance-page";
import { FinanceContext, useFinanceData } from "../hooks/useFinanceData";
import {
  MAX_CUSTOM_WALLPAPERS,
  useWallpapers,
  type CustomWallpaper,
  type WallpaperKey,
} from "../hooks/useWallpapers";

// --- CONFIGURATION ---
const bgModules = import.meta.glob<{ default: string }>(
  "../assets/backgrounds/*.{png,jpg,jpeg,webp}",
  { eager: true },
);
type BuiltinWallpaper = { key: WallpaperKey; url: string };
const defaultBg =
  "https://images.unsplash.com/photo-1477346611705-65d1883cee1e?q=80&w=2070&auto=format&fit=crop";
const localBackgrounds: BuiltinWallpaper[] = Object.entries(bgModules).map(
  ([path, mod]) => ({
    key: `builtin:${path.split("/").pop()}`,
    url: mod.default,
  }),
);
const builtinWallpapers: BuiltinWallpaper[] =
  localBackgrounds.length > 0
    ? localBackgrounds
    : [{ key: "builtin:default", url: defaultBg }];

// The last wallpaper shown, cached in this browser so a reload paints it
// straight away. Older versions stored a raw URL; map it to its key.
const WALLPAPER_KEY = "wallpaper";
const WALLPAPER_DATA_KEY = "wallpaperData";
const readStoredWallpaperKey = (): WallpaperKey => {
  const saved = localStorage.getItem(WALLPAPER_KEY) || "";
  if (saved.startsWith("builtin:") || saved.startsWith("custom:"))
    return saved as WallpaperKey;
  return (
    builtinWallpapers.find((b) => b.url === saved)?.key ??
    builtinWallpapers[0].key
  );
};

// WIDGET CONFIGURATION
type WidgetConfig = {
  id: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  label: string;
  component: ComponentType<{ accentColor: AccentColor }>;
  width: string;
};

const ALL_WIDGETS_CONFIG: WidgetConfig[] = [
  {
    id: "status",
    icon: Activity,
    label: "Status",
    component: StatusWidget,
    width: "xl:w-[400px]",
  },
  {
    id: "money",
    icon: Wallet,
    label: "Money & Pay",
    component: MoneyWidget,
    width: "xl:w-[400px]",
  },
  {
    id: "timezones",
    icon: Globe,
    label: "World Times",
    component: TimezonesWidget,
    width: "xl:w-[400px]",
  },
  {
    id: "calendar",
    icon: CalendarDays,
    label: "Calendar",
    component: CalendarWidget,
    width: "xl:w-[600px]",
  },

  {
    id: "bookmarks",
    icon: Bookmark,
    label: "Bookmarks",
    component: BookmarksWidget,
    width: "xl:w-[400px]",
  },
];

const getDisplayWidgetOrder = (
  widgetOrder: string[],
  visibleWidgets: Record<string, boolean>,
) =>
  [...widgetOrder].sort((a, b) => {
    const aVisible = visibleWidgets[a] ? 0 : 1;
    const bVisible = visibleWidgets[b] ? 0 : 1;
    if (aVisible !== bVisible) return aVisible - bVisible;
    return widgetOrder.indexOf(a) - widgetOrder.indexOf(b);
  });

// --- MODALS ---

const LoginModal = ({ onClose }: { onClose: () => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const handleGoogleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      if (result.user.email?.toLowerCase() !== "gremblinu@gmail.com") {
        await signOut(auth);
        setError("Access Denied");
        return;
      }
      // Same Google account also signs into the finance app's project.
      await signInFinance(GoogleAuthProvider.credentialFromResult(result));
      onClose();
    } catch (err) {
      setError("Login failed");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <div className="relative z-10 w-full max-w-sm bg-gray-900/90 border border-white/10 p-8 rounded-3xl shadow-2xl backdrop-blur-xl text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white"
        >
          <X size={20} />
        </button>
        <div className="mb-6 flex justify-center text-blue-400">
          <LogIn size={48} />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Admin Access</h2>
        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border-red-500/50 rounded-xl text-red-200 text-xs font-bold">
            {error}
          </div>
        )}
        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full bg-white text-gray-900 hover:bg-gray-200 font-bold py-3 rounded-xl flex items-center justify-center gap-3"
        >
          {loading ? (
            <Loader2 className="animate-spin" />
          ) : (
            <span>Sign in with Google</span>
          )}
        </button>
      </div>
    </div>
  );
};

const CustomizationDrawer = ({
  currentKey,
  currentColor,
  custom,
  signedIn,
  onSelectBg,
  onUpload,
  onRemove,
  onSelectColor,
  onClose,
}: {
  currentKey: WallpaperKey;
  currentColor: AccentColor;
  custom: CustomWallpaper[];
  signedIn: boolean;
  onSelectBg: (key: WallpaperKey) => void;
  onUpload: (file: File) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onSelectColor: (c: AccentColor) => void;
  onClose: () => void;
}) => {
  const colors: AccentColor[] = [
    "blue",
    "green",
    "purple",
    "orange",
    "pink",
    "red",
  ];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await onUpload(file);
    } catch (err) {
      console.warn("Wallpaper upload failed", err);
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (id: string) => {
    if (!confirm("Delete this wallpaper?")) return;
    setError("");
    try {
      await onRemove(id);
    } catch (err) {
      console.warn("Wallpaper delete failed", err);
      setError("Couldn't delete that wallpaper.");
    }
  };

  const thumbClass = (active: boolean) =>
    `relative w-32 h-20 shrink-0 rounded-lg overflow-hidden border-2 ${
      active ? "border-white" : "border-transparent hover:border-white/30"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        className="relative z-10 w-full bg-gray-900/95 border-t border-gray-700 p-6 shadow-2xl"
      >
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-white font-semibold flex items-center gap-2">
              <Palette size={18} /> Customize
            </h3>
            <button onClick={onClose}>
              <X size={24} />
            </button>
          </div>
          <div className="flex gap-4">
            {colors.map((c) => (
              <button
                key={c}
                onClick={() => onSelectColor(c)}
                className={`w-12 h-12 rounded-full border-4 ${currentColor === c ? "border-white" : "border-transparent"} bg-${c === "blue" ? "blue" : c === "green" ? "emerald" : c === "purple" ? "violet" : c === "orange" ? "amber" : c === "pink" ? "rose" : "red"}-500`}
              />
            ))}
          </div>

          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">
              Wallpapers
            </p>
            <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-white/10">
              {signedIn && (
                <label
                  className={`w-32 h-20 shrink-0 rounded-lg border-2 border-dashed border-white/20 flex flex-col items-center justify-center gap-1 text-xs text-gray-400 transition-colors ${
                    busy || custom.length >= MAX_CUSTOM_WALLPAPERS
                      ? "opacity-50"
                      : "cursor-pointer hover:border-white/50 hover:text-white"
                  }`}
                  title={
                    custom.length >= MAX_CUSTOM_WALLPAPERS
                      ? `Up to ${MAX_CUSTOM_WALLPAPERS} uploads`
                      : "Upload an image"
                  }
                >
                  {busy ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <ImagePlus size={18} />
                  )}
                  {busy ? "Saving…" : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={busy || custom.length >= MAX_CUSTOM_WALLPAPERS}
                    onChange={(e) => {
                      handleFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
              {custom.map((w) => {
                const key: WallpaperKey = `custom:${w.id}`;
                return (
                  <div key={w.id} className="group relative shrink-0">
                    <button
                      onClick={() => onSelectBg(key)}
                      className={thumbClass(currentKey === key)}
                      title={w.name}
                    >
                      <img
                        src={w.data}
                        alt={w.name}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <button
                      onClick={() => handleRemove(w.id)}
                      className="absolute -right-1.5 -top-1.5 rounded-full border border-white/20 bg-gray-950 p-1 text-gray-300 opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-red-300"
                      title="Delete wallpaper"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
              {builtinWallpapers.map((b) => (
                <button
                  key={b.key}
                  onClick={() => onSelectBg(b.key)}
                  className={thumbClass(currentKey === b.key)}
                >
                  <img
                    src={b.url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
            {error && <p className="text-xs text-red-300">{error}</p>}
            {!signedIn && (
              <p className="text-xs text-gray-500">
                Sign in to upload your own wallpapers and keep your choice on
                every device.
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// --- MAIN COMPONENT ---

const Home = () => {
  const [localWallpaper, setLocalWallpaper] = useState<WallpaperKey>(
    readStoredWallpaperKey,
  );
  const [accent, setAccent] = useState<AccentColor>(
    () => (localStorage.getItem("themeColor") as AccentColor) || "blue",
  );

  const [widgetOrder, setWidgetOrder] = useState<string[]>(() => {
    const savedOrder = localStorage.getItem("widgetOrder");
    const defaultOrder = ALL_WIDGETS_CONFIG.map((w) => w.id);
    if (savedOrder) {
      const parsed = JSON.parse(savedOrder);
      const validSaved = parsed.filter((id: string) =>
        defaultOrder.includes(id),
      );
      const missing = defaultOrder.filter((id) => !validSaved.includes(id));
      return [...validSaved, ...missing];
    }
    return defaultOrder;
  });

  const [visibleWidgets, setVisibleWidgets] = useState<Record<string, boolean>>(
    () => {
      const defaults: Record<string, boolean> = ALL_WIDGETS_CONFIG.reduce(
        (acc, w) => ({ ...acc, [w.id]: true }),
        {},
      );
      const saved = localStorage.getItem("visibleWidgets");
      // Widgets added since the last save default to visible.
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    },
  );

  const [drawer, setDrawer] = useState(false);
  const [login, setLogin] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [greet, setGreet] = useState("");
  const finance = useFinanceData(Boolean(user));

  // Which page the main area shows; kept in the URL so back/refresh work.
  // Finance is only reachable while signed in.
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("view");
  const view: DashboardView =
    user && (requested === "finance" || requested === "notes")
      ? requested
      : "overview";
  const setView = (next: DashboardView) =>
    setSearchParams(next === "overview" ? {} : { view: next });

  const [authReady, setAuthReady] = useState(false);
  const wallpapers = useWallpapers(user);

  useEffect(() => {
    onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    const h = new Date().getHours();
    setGreet(
      h < 12 ? "Good Morning" : h < 18 ? "Good Afternoon" : "Good Evening",
    );
  }, []);

  const toggleWidget = (id: string) => {
    const newState = { ...visibleWidgets, [id]: !visibleWidgets[id] };
    setVisibleWidgets(newState);
    localStorage.setItem("visibleWidgets", JSON.stringify(newState));
  };

  const moveWidget = (index: number, direction: "up" | "down") => {
    const newOrder = getDisplayWidgetOrder(widgetOrder, visibleWidgets);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex >= 0 && swapIndex < newOrder.length) {
      [newOrder[index], newOrder[swapIndex]] = [
        newOrder[swapIndex],
        newOrder[index],
      ];
      setWidgetOrder(newOrder);
      localStorage.setItem("widgetOrder", JSON.stringify(newOrder));
    }
  };
  // Wallpaper: signed in, the user's saved choice wins; signed out, this
  // browser's choice (uploads are only available while signed in).
  const activeWallpaper: WallpaperKey =
    (user && wallpapers.selected) || localWallpaper;
  const resolvedWallpaper = activeWallpaper.startsWith("custom:")
    ? wallpapers.custom.find((w) => `custom:${w.id}` === activeWallpaper)?.data
    : builtinWallpapers.find((b) => b.key === activeWallpaper)?.url;
  const cachedWallpaper =
    activeWallpaper.startsWith("custom:") && (!authReady || user)
      ? localStorage.getItem(WALLPAPER_DATA_KEY)
      : null;
  const bg = resolvedWallpaper || cachedWallpaper || builtinWallpapers[0].url;

  // Remember what is showing so the next load paints it immediately.
  useEffect(() => {
    if (!resolvedWallpaper) return;
    try {
      localStorage.setItem(WALLPAPER_KEY, activeWallpaper);
      if (activeWallpaper.startsWith("custom:"))
        localStorage.setItem(WALLPAPER_DATA_KEY, resolvedWallpaper);
      else localStorage.removeItem(WALLPAPER_DATA_KEY);
    } catch {
      // Storage full: the wallpaper still loads from Firestore.
    }
  }, [activeWallpaper, resolvedWallpaper]);

  const selectWallpaper = (key: WallpaperKey) => {
    setLocalWallpaper(key);
    if (user)
      wallpapers
        .select(key)
        .catch((err) => console.warn("Saving wallpaper failed", err));
  };

  const displayedWidgetOrder = getDisplayWidgetOrder(
    widgetOrder,
    visibleWidgets,
  );

  return (
    // Changed to h-[100dvh] for better mobile browser support
    <FinanceContext.Provider value={finance}>
      <div className="relative flex h-[100dvh] text-white overflow-hidden font-sans">
        <div
          className="absolute inset-0 z-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${bg}')`, filter: "brightness(0.5)" }}
        />

        <Sidebar
          widgets={ALL_WIDGETS_CONFIG}
          widgetOrder={displayedWidgetOrder}
          visibleWidgets={visibleWidgets}
          toggleWidget={toggleWidget}
          moveWidget={moveWidget}
          accentColor={accent}
          user={user}
          onCustomize={() => setDrawer(true)}
          onLogin={() => setLogin(true)}
          onLogout={() => {
            signOut(auth);
            signOutFinance();
          }}
          view={view}
          onShowOverview={() => setView("overview")}
          onShowNotes={() => setView("notes")}
          financeSlot={(collapsed, afterNavigate) => (
            <FinanceNav
              accentColor={accent}
              collapsed={collapsed}
              active={view === "finance"}
              onOpen={() => {
                setView("finance");
                afterNavigate();
              }}
            />
          )}
        />

        {view === "notes" && user ? (
          <main
            key="notes"
            className="relative z-10 min-w-0 flex-1 overflow-y-auto px-4 pt-20 lg:px-6 lg:pt-6 scrollbar-thin"
          >
            <NotesPage accentColor={accent} user={user} />
          </main>
        ) : view === "finance" ? (
          // Finance page: fills the main area; the greeting moves into its
          // header and the search bar is hidden.
          <main
            key="finance"
            className="relative z-10 min-w-0 flex-1 overflow-y-auto px-4 pt-20 lg:px-6 lg:pt-6 scrollbar-thin"
          >
            <FinancePage
              accentColor={accent}
              greeting={greet}
              firstName={user?.displayName?.split(" ")[0]}
            />
          </main>
        ) : (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 min-w-0 flex-1 px-4 flex flex-col items-center pt-8 overflow-hidden"
          >
            <h1 className="mb-2 text-3xl md:text-5xl font-bold tracking-tight text-white drop-shadow-2xl text-center">
              {greet}
            </h1>
            <p className="mb-6 md:mb-8 text-base md:text-lg text-gray-200 font-light tracking-wide text-center">
              Stay focused.
            </p>
            <GoogleSearch />

            {/* --- DYNAMIC LAYOUT FIX --- */}
            {/* Added pb-8 for mobile padding, and xl:pb-32 so widgets don't hide under the pinned desktop bar */}
            <div className="mt-6 md:mt-8 w-full flex min-h-0 flex-1 justify-center px-4 pb-4">
              <div
                className="flex flex-col xl:flex-row items-center xl:items-start 
                       xl:overflow-x-auto xl:pb-6 scrollbar-thin 
                       xl:snap-x 
                       w-full xl:w-fit xl:max-w-full gap-6"
              >
                {displayedWidgetOrder.map((id) => {
                  const config = ALL_WIDGETS_CONFIG.find((w) => w.id === id);
                  const isVisible = visibleWidgets[id];
                  if (!config || !isVisible) return null;

                  const WidgetComponent = config.component;

                  return (
                    <div
                      key={id}
                      className={`w-full max-w-md xl:max-w-none ${config.width} xl:flex-shrink-0 xl:snap-center`}
                    >
                      <WidgetComponent accentColor={accent} />
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {drawer && (
            <CustomizationDrawer
              currentKey={activeWallpaper}
              currentColor={accent}
              custom={wallpapers.custom}
              signedIn={Boolean(user)}
              onSelectBg={selectWallpaper}
              onUpload={wallpapers.upload}
              onRemove={async (id) => {
                // Deleting the wallpaper in use falls back to a built-in one.
                if (activeWallpaper === `custom:${id}`) {
                  localStorage.removeItem(WALLPAPER_DATA_KEY);
                  selectWallpaper(builtinWallpapers[0].key);
                }
                await wallpapers.remove(id);
              }}
              onSelectColor={(c: AccentColor) => {
                setAccent(c);
                localStorage.setItem("themeColor", c);
              }}
              onClose={() => setDrawer(false)}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {login && <LoginModal onClose={() => setLogin(false)} />}
        </AnimatePresence>
      </div>
    </FinanceContext.Provider>
  );
};
export default Home;
