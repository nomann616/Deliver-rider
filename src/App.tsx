import React, { useState, useEffect, useMemo, useCallback } from "react";
import { BookOpen, TrendingUp, Sparkles, RotateCcw, FileSpreadsheet, Plus, HelpCircle, Activity, Menu, Printer, Palette, Check } from "lucide-react";
import SpreadsheetGrid from "./components/SpreadsheetGrid";
import SummarySection from "./components/SummarySection";
import AISuggestionsBox from "./components/AISuggestionsBox";
import { Category, DateCol, EntryGrid } from "./types";
import { 
  DEFAULT_CATEGORIES, 
  STORAGE_KEY_CATEGORIES, 
  STORAGE_KEY_DATES, 
  STORAGE_KEY_ENTRIES, 
  STORAGE_KEY_GAP_FILL,
  createDefaultDates,
  getGapDates,
  dateToId,
  formatDateMMDD
} from "./utils/localStorageUtils";

export const THEME_PRESETS = [
  {
    id: "emerald",
    name: "Classic Emerald",
    color: "emerald",
    badgeBg: "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200",
    btnBg: "bg-emerald-600 hover:bg-emerald-700 text-white",
    textAccent: "text-emerald-600",
    accentBadge: "bg-emerald-500/10 border-emerald-500/20 text-emerald-300",
    focusBorder: "border-emerald-500 ring-emerald-100",
    gridDot: "bg-emerald-500",
    bannerClass: "from-slate-900 to-emerald-950/80 border-emerald-950",
    cellHighlight: "bg-emerald-100/40 border-emerald-350 text-emerald-950 shadow-xs hover:bg-emerald-100/60 ring-1 ring-emerald-300/30",
    cellHighlightInput: "font-bold text-emerald-950 text-xs",
  },
  {
    id: "blue",
    name: "Ocean Sapphire",
    color: "blue",
    badgeBg: "bg-blue-100 text-blue-850 hover:bg-blue-200 border-blue-200",
    btnBg: "bg-blue-600 hover:bg-blue-700 text-white",
    textAccent: "text-blue-600",
    accentBadge: "bg-blue-500/10 border-blue-500/20 text-blue-300",
    focusBorder: "border-blue-500 ring-blue-100",
    gridDot: "bg-blue-550",
    bannerClass: "from-slate-900 to-blue-950/80 border-blue-950",
    cellHighlight: "bg-blue-100/40 border-blue-305 text-blue-950 shadow-xs hover:bg-blue-100/60 ring-1 ring-blue-300/30",
    cellHighlightInput: "font-bold text-blue-950 text-xs",
  },
  {
    id: "sunset",
    name: "Sunset Gold",
    color: "amber",
    badgeBg: "bg-amber-100 text-amber-850 hover:bg-amber-200 border-amber-200",
    btnBg: "bg-amber-600 hover:bg-amber-700 text-white",
    textAccent: "text-amber-600",
    accentBadge: "bg-amber-500/10 border-amber-500/20 text-amber-300",
    focusBorder: "border-amber-500 ring-amber-100",
    gridDot: "bg-amber-500",
    bannerClass: "from-slate-900 to-amber-950/80 border-amber-950",
    cellHighlight: "bg-amber-100/45 border-amber-305 text-amber-950 shadow-xs hover:bg-amber-100/65 ring-1 ring-amber-300/30",
    cellHighlightInput: "font-bold text-amber-950 text-xs",
  },
  {
    id: "purple",
    name: "Cosmic Lavender",
    color: "violet",
    badgeBg: "bg-violet-100 text-violet-850 hover:bg-violet-200 border-violet-200",
    btnBg: "bg-violet-600 hover:bg-violet-700 text-white",
    textAccent: "text-violet-600",
    accentBadge: "bg-violet-500/10 border-violet-500/20 text-violet-300",
    focusBorder: "border-violet-550 ring-violet-100",
    gridDot: "bg-violet-500",
    bannerClass: "from-slate-900 to-purple-950/80 border-purple-950",
    cellHighlight: "bg-violet-100/40 border-violet-305 text-violet-950 shadow-xs hover:bg-violet-100/60 ring-1 ring-violet-300/30",
    cellHighlightInput: "font-bold text-violet-950 text-xs",
  },
  {
    id: "nordic",
    name: "Slate Obsidian",
    color: "slate",
    badgeBg: "bg-slate-200 text-slate-800 hover:bg-slate-300 border-slate-300",
    btnBg: "bg-slate-800 hover:bg-slate-900 text-white",
    textAccent: "text-slate-800",
    accentBadge: "bg-slate-500/10 border-slate-500/25 text-slate-300",
    focusBorder: "border-slate-850 ring-slate-200",
    gridDot: "bg-slate-800",
    bannerClass: "from-slate-900 to-slate-950 border-slate-850",
    cellHighlight: "bg-slate-100 border-slate-350 text-slate-950 shadow-xs hover:bg-slate-150 ring-1 ring-slate-200",
    cellHighlightInput: "font-bold text-slate-900 text-xs",
  }
];

export default function App() {
  // Offline State Setup
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("tracker_is_offline");
    return saved === "true";
  });

  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() => 
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => setIsBrowserOnline(true);
    const handleOffline = () => setIsBrowserOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("tracker_is_offline", String(isOfflineMode));
  }, [isOfflineMode]);

  // 1. Core Spreadsheet State
  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_CATEGORIES);
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });

  const [dates, setDates] = useState<DateCol[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_DATES);
    return saved ? JSON.parse(saved) : createDefaultDates();
  });

  const [entries, setEntries] = useState<EntryGrid>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ENTRIES);
    return saved ? JSON.parse(saved) : {};
  });

  const [showGapFill, setShowGapFill] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_GAP_FILL);
    return saved ? saved === "true" : true;
  });

  // Theme selection states (persistent)
  const [activeThemeId, setActiveThemeId] = useState<string>(() => {
    return localStorage.getItem("tracker_active_theme") || "emerald";
  });

  // Hamburger Menu open toggle
  const [menuOpen, setMenuOpen] = useState(false);

  // Active theme helper config
  const currentTheme = useMemo(() => {
    return THEME_PRESETS.find((t) => t.id === activeThemeId) || THEME_PRESETS[0];
  }, [activeThemeId]);

  // State persistence effects
  useEffect(() => {
    localStorage.setItem("tracker_active_theme", activeThemeId);
  }, [activeThemeId]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_DATES, JSON.stringify(dates));
  }, [dates]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_ENTRIES, JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_GAP_FILL, String(showGapFill));
  }, [showGapFill]);

  // Filter out past dates (older than 2 days ago) and ensure today, 2 days ago, and next 5 future days are listed
  useEffect(() => {
    const today = new Date();
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(today.getDate() - 2);
    const thresholdId = dateToId(twoDaysAgo);
    
    setDates((prev) => {
      // 1. Remove past dates older than 2 days ago, unless they are custom-added list columns
      const cleaned = prev.filter((d) => d.id >= thresholdId || d.isCustom);
      
      // 2. Add two days ago, yesterday, today, and next 5 future days if they aren't already present
      const updated = [...cleaned];
      for (let i = -2; i <= 5; i++) {
        const nextD = new Date(today);
        nextD.setDate(today.getDate() + i);
        const nextId = dateToId(nextD);
        const nextStr = formatDateMMDD(nextD);
        
        if (!updated.some((d) => d.id === nextId)) {
          updated.push({
            id: nextId,
            dateStr: nextStr,
            overrideStatus: "auto",
          });
        }
      }
      
      return updated.sort((a, b) => a.id.localeCompare(b.id));
    });
  }, []);

  // Combined dates listing (User dates + Optional auto detected gaps)
  const displayedDates = useMemo(() => {
    const today = new Date();
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(today.getDate() - 2);
    const thresholdId = dateToId(twoDaysAgo);
    
    // Ensure 2 previous days, today, future dates, and any user-custom dates are displayed on screen
    const visibleDates = dates.filter((d) => d.id >= thresholdId || d.isCustom);

    if (!showGapFill) {
      return [...visibleDates].sort((a, b) => a.id.localeCompare(b.id));
    }
    const gaps = getGapDates(visibleDates);
    const combined = [...visibleDates, ...gaps];
    // Sort chronologically by date ID
    return combined.sort((a, b) => a.id.localeCompare(b.id));
  }, [dates, showGapFill]);

  // 2. Cell update callback
  const handleUpdateEntry = useCallback((dateId: string, categoryId: string, value: string) => {
    setEntries((prev) => {
      const nextDateEntries = { ...(prev[dateId] || {}) };
      
      // Clean string input: check for numbers or allow generic notes
      nextDateEntries[categoryId] = value;
      
      return {
        ...prev,
        [dateId]: nextDateEntries,
      };
    });
  }, []);

  // 3. Category addition callback
  const handleAddCategory = useCallback((name: string, unit: string, type: 'income' | 'expense' | 'metrics') => {
    setCategories((prev) => {
      const newId = `custom_${type}_${Date.now()}`;
      return [
        ...prev,
        {
          id: newId,
          name,
          unit,
          isCustom: true,
          type,
        },
      ];
    });
  }, []);

  const handleDeleteCategory = useCallback((id: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    // Optionally clean entries
    setEntries((prev) => {
      const copy = { ...prev };
      Object.keys(copy).forEach((dateId) => {
        if (copy[dateId]) {
          const nextVal = { ...copy[dateId] };
          delete nextVal[id];
          copy[dateId] = nextVal;
        }
      });
      return copy;
    });
  }, []);

  const handleEditCategory = useCallback((id: string, newName: string, newUnit: string, newType: 'income' | 'expense' | 'metrics') => {
    setCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, name: newName, unit: newUnit, type: newType } : c))
    );
  }, []);

  // 4. Columns handling
  const handleAddDateCol = useCallback((dateStr: string, customId?: string) => {
    setDates((prev) => {
      const id = customId || `date_${Date.now()}`;
      
      // Prevent duplicate dates
      if (prev.some((d) => d.id === id)) {
        alert("This date column already exists on the ledger.");
        return prev;
      }
      
      return [
        ...prev,
        {
          id,
          dateStr,
          overrideStatus: "auto",
          isCustom: true,
        },
      ].sort((a, b) => a.id.localeCompare(b.id));
    });
  }, []);

  const handleRemoveDateCol = useCallback((id: string) => {
    setDates((prev) => prev.filter((d) => d.id !== id));
    setEntries((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }, []);

  const handleToggleStatus = useCallback((dateId: string) => {
    setDates((prev) =>
      prev.map((d) => {
        if (d.id === dateId) {
          const nextStatus = 
            d.overrideStatus === "auto" 
              ? "worked" 
              : d.overrideStatus === "worked" 
              ? "off" 
              : "auto";
          return { ...d, overrideStatus: nextStatus };
        }
        return d;
      })
    );
  }, []);

  // Utility to seed spreadsheet with fully populated sample historical entries
  const handleSeedDemodata = () => {
    if (confirm("Would you like to auto-populate future mock data to preview Excel tracker grids and AI summaries? This will replace your current entries.")) {
      const categoriesList: Category[] = [ ...DEFAULT_CATEGORIES ];
      
      const today = new Date();
      const d0 = new Date(today);
      const d1 = new Date(today); d1.setDate(today.getDate() + 1);
      // Skip the 2nd day to represent an auto-detected rest day gap
      const d3 = new Date(today); d3.setDate(today.getDate() + 3);
      const d4 = new Date(today); d4.setDate(today.getDate() + 4);
      const d5 = new Date(today); d5.setDate(today.getDate() + 5);

      const id0 = dateToId(d0);
      const id1 = dateToId(d1);
      const id3 = dateToId(d3);
      const id4 = dateToId(d4);
      const id5 = dateToId(d5);

      const referenceDates = [
        { id: id0, dateStr: formatDateMMDD(d0), overrideStatus: "worked" as const },
        { id: id1, dateStr: formatDateMMDD(d1), overrideStatus: "worked" as const },
        // Skip d2 for rest gap
        { id: id3, dateStr: formatDateMMDD(d3), overrideStatus: "worked" as const },
        { id: id4, dateStr: formatDateMMDD(d4), overrideStatus: "worked" as const },
        { id: id5, dateStr: formatDateMMDD(d5), overrideStatus: "worked" as const }
      ];

      const demoEntries: EntryGrid = {
        [id0]: {
          "tips": "120.50",
          "fuel_price": "283.00",
          "fuel_savings": "54.00",
          "hours_worked": "6.5",
          "mileage": "62"
        },
        [id1]: {
          "tips": "145.00",
          "fuel_price": "320.00",
          "fuel_savings": "81.00",
          "hours_worked": "8.0",
          "mileage": "85"
        },
        [id3]: {
          "tips": "180.00",
          "fuel_price": "225.00",
          "fuel_savings": "62.00",
          "hours_worked": "9.5",
          "mileage": "110"
        },
        [id4]: {
          "tips": "95.20",
          "fuel_price": "180.00",
          "fuel_savings": "45.00",
          "hours_worked": "5.0",
          "mileage": "45"
        },
        [id5]: {
          "tips": "210.00",
          "fuel_price": "402.00",
          "fuel_savings": "120.00",
          "hours_worked": "10.0",
          "mileage": "130"
        }
      };

      setCategories(categoriesList);
      setDates(referenceDates);
      setEntries(demoEntries);
    }
  };

  const handleResetLedger = () => {
    if (confirm("Are you sure you want to reset all custom categories, daily columns, and entry metrics back to pristine defaults?")) {
      setCategories(DEFAULT_CATEGORIES);
      setDates(createDefaultDates());
      setEntries({});
    }
  };

  return (
    <div className={`min-h-screen bg-slate-50/50 pb-16 text-slate-800 theme-${activeThemeId} w-full`} id="applet-viewport">
      {/* 
        Inject dynamically formatted PDF/Print stylesheets on runtime to hide UI clutter 
        and scale the spreadsheet into pristine publication-quality layouts
      */}
      <style>{`
        html, body {
          max-width: 100%;
          overflow-x: hidden;
        }
        #applet-viewport {
          max-width: 100%;
          overflow-x: hidden;
        }
        @media print {
          header,
          #welcome-banner,
          #toggle-gap-fill,
          #open-add-date-modal,
          #ai-insight-box,
          .menu-dropdown-container,
          .no-print,
          button,
          th button,
          td button {
            display: none !important;
          }
          
          body, #applet-viewport {
            background: white !important;
            color: black !important;
            font-size: 11px !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          
          main {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
          }
          
          #main-spreadsheet-grid {
            border: 1px solid #cbd5e1 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            margin-bottom: 20px !important;
          }

          table {
            width: 100% !important;
            border-collapse: collapse !important;
          }

          th, td {
            border: 1px solid #94a3b8 !important;
            padding: 8px !important;
            font-size: 10px !important;
            background: transparent !important;
            color: black !important;
          }

          input {
            border: none !important;
            background: transparent !important;
            text-align: center !important;
            font-size: 10px !important;
          }

          #summary-section {
            border: 1px solid #94a3b8 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            page-break-inside: avoid;
          }

          .print-only-header {
            display: block !important;
          }
        }
      `}</style>

      {/* Visual Navigation Bar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-30 shadow-xs no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center ${currentTheme.textAccent}`}>
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 tracking-tight leading-none">Smart Financial Spreadsheet</h1>
              <span className="text-[10px] text-slate-400 font-mono mt-1 block">Work Logs & Habits Ledger v1.3</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Interactive Connected Offline Controller */}
            <button
              onClick={() => setIsOfflineMode(!isOfflineMode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                isOfflineMode
                  ? "bg-amber-500/10 text-amber-700 border-amber-300 hover:bg-amber-500/20"
                  : isBrowserOnline
                  ? "bg-emerald-500/10 text-emerald-700 border-emerald-300 hover:bg-emerald-500/20"
                  : "bg-rose-500/10 text-rose-700 border-rose-300 hover:bg-rose-500/20"
              }`}
              title={
                isOfflineMode
                  ? "Complete Offline Mode active. All analysis runs 100% locally."
                  : isBrowserOnline
                  ? "Connected! Accessing cloud sync and server-side features."
                  : "No browser network connection. Acting offline."
              }
            >
              <span className={`w-2 h-2 rounded-full ${
                isOfflineMode
                  ? "bg-amber-500 animate-pulse"
                  : isBrowserOnline
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-rose-500 animate-pulse"
              }`} />
              <span className="hidden sm:inline font-mono">
                {isOfflineMode
                  ? "Offline"
                  : isBrowserOnline
                  ? "Online"
                  : "Disconnected"}
              </span>
            </button>

            {/* 3-line Option Menu Button instead of standard headers */}
            <div className="relative menu-dropdown-container">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-2 w-10 h-10 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center transition-all cursor-pointer bg-white"
                title="Menu Options"
                id="three-line-menu-btn"
              >
                <Menu className="w-5 h-5 focus:animate-pulse" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-4 space-y-4 text-left">
                    <div className="border-b border-slate-100 pb-2">
                      <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wider block">Ledger Options Console</span>
                    </div>

                    {/* Themes section */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-slate-400" />
                        Select Core Theme
                      </span>
                      <div className="grid grid-cols-1 gap-1">
                        {THEME_PRESETS.map((t) => {
                          const isSel = t.id === activeThemeId;
                          return (
                            <button
                              key={t.id}
                              onClick={() => {
                                setActiveThemeId(t.id);
                                setMenuOpen(false);
                              }}
                              className={`w-full text-left flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                                isSel 
                                  ? "bg-slate-100/80 font-bold text-slate-905 border border-slate-200" 
                                  : "text-slate-600 hover:bg-slate-50/50"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                {/* Circle representing the theme's core accent dot */}
                                <span className={`w-3 h-3 rounded-full ${t.gridDot}`} />
                                <span>{t.name}</span>
                              </div>
                              {isSel && <Check className="w-4 h-4 text-slate-800" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Actions list */}
                    <div className="border-t border-slate-100 pt-3 space-y-1">
                      <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wider block mb-1">Sheet Actions</span>
                      
                      {/* Connection switcher to easily toggle offline manually from options menu */}
                      <button
                        onClick={() => {
                          setIsOfflineMode(!isOfflineMode);
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-xl transition-colors cursor-pointer text-left"
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${isOfflineMode ? "bg-amber-500" : "bg-emerald-500"}`} />
                        <span>Toggle Online/Offline Mode</span>
                      </button>

                      {/* Export PDF Button */}
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setTimeout(() => {
                            window.print();
                          }, 250);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-xl transition-colors cursor-pointer text-left"
                      >
                        <Printer className="w-4 h-4 text-slate-500" />
                        Export Spreadsheet to PDF
                      </button>

                      {/* Populate entries */}
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          handleSeedDemodata();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-emerald-50/30 text-xs font-semibold text-slate-700 rounded-xl transition-colors cursor-pointer text-left"
                      >
                        <Plus className="w-4 h-4 text-emerald-600" />
                        Seed / Demo Entries
                      </button>

                      {/* Reset button */}
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          handleResetLedger();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 hover:bg-rose-50 text-xs font-semibold text-rose-600 rounded-xl transition-colors cursor-pointer text-left"
                      >
                        <RotateCcw className="w-4 h-4 text-red-500" />
                        Reset Ledger Sheet
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        
        {/* Print-Only Title block built dynamically */}
        <div className="hidden print-only-header border-b pb-4 mb-4">
          <h1 className="text-xl font-bold font-sans text-slate-900">Financial Spreadsheet & Work Log</h1>
          <p className="text-xs text-slate-400 font-mono">
            Sheet Generated: {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} • Active Theme: {currentTheme.name}
          </p>
        </div>

        {/* 1. Main Data Entry Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between no-print">
            <span className="text-xs uppercase tracking-wider font-mono text-slate-400 font-bold">Ledger Editor</span>
          </div>
          <SpreadsheetGrid
            categories={categories}
            dates={displayedDates}
            entries={entries}
            onUpdateEntry={handleUpdateEntry}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onEditCategory={handleEditCategory}
            onAddDateCol={handleAddDateCol}
            onRemoveDateCol={handleRemoveDateCol}
            onToggleStatus={handleToggleStatus}
            showGapFill={showGapFill}
            onToggleGapFill={() => setShowGapFill(!showGapFill)}
            theme={currentTheme}
            onReorderCategories={setCategories}
          />
        </section>

        {/* 2. Structured Summaries Section */}
        <section className="space-y-3">
          <span className="text-xs uppercase tracking-wider font-mono text-slate-400 font-bold no-print">Consolidation Engine</span>
          <SummarySection
            categories={categories}
            dates={displayedDates}
            entries={entries}
            theme={currentTheme}
          />
        </section>

        {/* 3. AI Predictive Insights Section */}
        <section className="space-y-3 no-print" id="ai-insights-block">
          <span className="text-xs uppercase tracking-wider font-mono text-slate-400 font-bold">Intelligence Module</span>
          <AISuggestionsBox
            categories={categories}
            dates={dates}
            entries={entries}
            theme={currentTheme}
            isOfflineMode={isOfflineMode}
          />
        </section>

      </main>
    </div>
  );
}
