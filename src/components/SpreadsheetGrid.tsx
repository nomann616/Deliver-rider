import React, { useState, useRef, useEffect } from "react";
import { Plus, Calendar, AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import { Category, DateCol, EntryGrid } from "../types";
import { isColumnDayOff } from "../utils/localStorageUtils";

interface SpreadsheetGridProps {
  categories: Category[];
  dates: DateCol[];
  entries: EntryGrid;
  onUpdateEntry: (dateId: string, categoryId: string, value: string) => void;
  onAddCategory: (name: string, unit: string, type: 'income' | 'expense' | 'metrics') => void;
  onDeleteCategory: (id: string) => void;
  onEditCategory: (id: string, name: string, unit: string, type: 'income' | 'expense' | 'metrics') => void;
  onAddDateCol: (dateStr: string, customId?: string) => void;
  onRemoveDateCol: (id: string) => void;
  onToggleStatus: (dateId: string) => void;
  showGapFill: boolean;
  onToggleGapFill: () => void;
  theme: any;
  onReorderCategories: (categories: Category[]) => void;
}

export default function SpreadsheetGrid({
  categories,
  dates,
  entries,
  onUpdateEntry,
  onAddCategory,
  onDeleteCategory,
  onEditCategory,
  onAddDateCol,
  onRemoveDateCol,
  onToggleStatus,
  showGapFill,
  onToggleGapFill,
  theme,
  onReorderCategories,
}: SpreadsheetGridProps) {
  // Modal states
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatUnit, setNewCatUnit] = useState("PKR");
  const [newCatType, setNewCatType] = useState<'income' | 'expense' | 'metrics'>("income");

  const [showDateModal, setShowDateModal] = useState(false);
  const [newDateVal, setNewDateVal] = useState("");

  // States for category details editing modal (long-press triggers or gear options)
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState("");
  const [editUnit, setEditUnit] = useState("PKR");
  const [editType, setEditType] = useState<'income' | 'expense' | 'metrics'>("income");
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Reset confirmation state whenever the modal closes
  useEffect(() => {
    if (!showEditModal) {
      setIsConfirmingDelete(false);
    }
  }, [showEditModal]);

  // Grid editing tracking
  const [focusedCell, setFocusedCell] = useState<{ dateId: string; catId: string } | null>(null);
  const [isDateColMinimized, setIsDateColMinimized] = useState(false);
  const [confirmingDeleteDateId, setConfirmingDeleteDateId] = useState<string | null>(null);

  // Ref container for scrolling auto-focus
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Press & hold setup for arranging (reordering) categories horizontally via headers
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [isReorderingMode, setIsReorderingMode] = useState(false);
  const reorderTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleCategoryPressStart = (cat: Category, e: React.MouseEvent | React.TouchEvent) => {
    // If clicking a button, input, or other control inside category, don't initiate drag
    if ((e.target as HTMLElement).closest("button, input, select")) {
      return;
    }

    if (reorderTimeoutRef.current) {
      clearTimeout(reorderTimeoutRef.current);
    }

    // Trigger reorder mode quickly on 200ms hold
    reorderTimeoutRef.current = setTimeout(() => {
      setActiveDragId(cat.id);
      setIsReorderingMode(true);
      if (navigator.vibrate) {
        navigator.vibrate(50);
      }
    }, 200); 
  };

  const handleCategoryPressEnd = () => {
    if (reorderTimeoutRef.current) {
      clearTimeout(reorderTimeoutRef.current);
      reorderTimeoutRef.current = null;
    }
    setActiveDragId(null);
    setIsReorderingMode(false);
  };

  const handleCategoryMove = (clientX: number, clientY: number) => {
    if (!activeDragId) return;

    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return;

    const colHeader = el.closest("[data-col-cat-id]");
    if (!colHeader) return;

    const targetCatId = colHeader.getAttribute("data-col-cat-id");
    if (targetCatId && targetCatId !== activeDragId) {
      const fromIndex = categories.findIndex((c) => c.id === activeDragId);
      const toIndex = categories.findIndex((c) => c.id === targetCatId);

      if (fromIndex !== -1 && toIndex !== -1) {
        const reordered = [...categories];
        const [movedItem] = reordered.splice(fromIndex, 1);
        reordered.splice(toIndex, 0, movedItem);
        
        onReorderCategories(reordered);
      }
    }
  };

  // Listen to global mouse & touch moves to reorder categories dynamically
  useEffect(() => {
    if (!activeDragId || !isReorderingMode) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      handleCategoryMove(e.clientX, e.clientY);
    };

    const handleGlobalTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        handleCategoryMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleGlobalUp = () => {
      handleCategoryPressEnd();
    };

    window.addEventListener("mousemove", handleGlobalMouseMove);
    window.addEventListener("touchmove", handleGlobalTouchMove, { passive: true });
    window.addEventListener("mouseup", handleGlobalUp);
    window.addEventListener("touchend", handleGlobalUp);

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("touchmove", handleGlobalTouchMove);
      window.removeEventListener("mouseup", handleGlobalUp);
      window.removeEventListener("touchend", handleGlobalUp);
    };
  }, [activeDragId, isReorderingMode, categories]);

  // Auto scroll to today's row vertically on load
  useEffect(() => {
    if (scrollContainerRef.current) {
      const today = new Date();
      const todayId = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      
      const todayRow = scrollContainerRef.current.querySelector(`[data-date-row-id="${todayId}"]`) as HTMLElement;
      if (todayRow) {
        setTimeout(() => {
          if (scrollContainerRef.current) {
            const container = scrollContainerRef.current;
            const containerRect = container.getBoundingClientRect();
            const todayRect = todayRow.getBoundingClientRect();
            const currentScrollTop = container.scrollTop;
            
            // Centers today's row vertically inside scroll container with cozy 110px padding offset
            const targetScroll = currentScrollTop + (todayRect.top - containerRect.top) - 110;
            
            container.scrollTo({
              top: Math.max(0, targetScroll),
              behavior: "smooth"
            });
          }
        }, 300);
      } else {
        // Fallback: Scroll to top of list softly
        setTimeout(() => {
          if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTo({
              top: 0,
              behavior: "smooth"
            });
          }
        }, 400);
      }
    }
  }, [dates.length]);

  const triggerAddCategoryManual = () => {
    setShowCatModal(true);
  };

  const handleCatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    onAddCategory(newCatName.trim(), newCatUnit || "", newCatType);
    setNewCatName("");
    setNewCatUnit("PKR");
    setShowCatModal(false);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCat || !editName.trim()) return;
    onEditCategory(selectedCat.id, editName.trim(), editUnit, editType);
    setShowEditModal(false);
    setSelectedCat(null);
  };

  const handleDateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDateVal) return;
    
    // Format YYYY-MM-DD input to MM/DD date label
    const parts = newDateVal.split("-");
    let label = newDateVal;
    if (parts.length === 3) {
      label = `${parts[1]}/${parts[2]}`;
    }
    onAddDateCol(label, newDateVal);
    setNewDateVal("");
    setShowDateModal(false);
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm" id="main-spreadsheet-grid">
      {/* Control ribbon above sheet */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-b border-slate-105 bg-slate-50/75 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`flex h-2.5 w-2.5 rounded-full ${theme.gridDot || "bg-emerald-500"} animate-pulse`} />
          <span className="font-mono text-xs uppercase tracking-wider text-slate-500 font-semibold">Active Ledger Sheets</span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-150 text-slate-800 text-[11px] font-mono border border-slate-250 font-bold shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            Today: {new Date().toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' })}
          </span>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          {/* Automatic Gap Detection Option Toggle */}
          <button
            id="toggle-gap-fill"
            onClick={onToggleGapFill}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all duration-200 ${
              showGapFill 
                ? "bg-slate-905 text-white shadow-xs" 
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Auto-Detect Calendar Days Off: <span className="font-bold">{showGapFill ? "ON" : "OFF"}</span>
          </button>

          {/* New Category creation trigger inside ribbon */}
          <button
            id="open-add-cat-modal"
            onClick={triggerAddCategoryManual}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer shadow-xs transition-all"
            title="Create a new column metric in this sheet"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            Add Category
          </button>

          <button
            id="open-add-date-modal"
            onClick={() => setShowDateModal(true)}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all shadow-xs ${theme.btnBg}`}
            title="Add a custom date row"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Custom Date
          </button>
        </div>
      </div>

      {/* Grid container with scrolling */}
      <div 
        ref={scrollContainerRef} 
        className="overflow-auto w-full relative max-h-[580px] scrollbar-thin rounded-b-2xl border-t border-slate-100"
      >
        <table className="w-full border-collapse text-left min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {/* Sticky Top-Left Corner cell */}
              <th className={`p-3.5 font-bold font-mono text-[11px] tracking-wider text-slate-500 border-r border-slate-200 bg-slate-100 sticky left-0 top-0 z-30 shadow-sm select-none transition-all duration-200 ${
                isDateColMinimized ? "min-w-[70px] max-w-[70px] w-[70px] p-2 text-center" : "min-w-[170px]"
              }`}>
                <div className="flex items-center justify-between gap-1">
                  {!isDateColMinimized ? (
                    <>
                      <span className="truncate">📅 LEDGER DATE</span>
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => setShowDateModal(true)}
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                          title="Click to append new custom Date row"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => setIsDateColMinimized(true)}
                          className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-900 transition-colors cursor-pointer font-bold text-xs"
                          title="Minimize Date Column"
                          type="button"
                        >
                          ◀
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center w-full gap-1">
                      <span className="text-[10px] text-slate-500" title="Date (Minimized)">📅</span>
                      <button 
                        onClick={() => setIsDateColMinimized(false)}
                        className="p-1.5 hover:bg-slate-200 rounded text-slate-600 hover:text-slate-900 transition-colors cursor-pointer font-extrabold text-xs h-6 w-6 flex items-center justify-center bg-slate-200/50"
                        title="Expand Date Column"
                        type="button"
                      >
                        ▶
                      </button>
                    </div>
                  )}
                </div>
              </th>

              {/* Category columns listed horizontally */}
              {categories.map((category) => {
                const isDraggingThis = activeDragId === category.id;
                return (
                  <th 
                    key={category.id}
                    data-col-cat-id={category.id}
                    className={`p-3.5 border-r border-slate-200 text-center min-w-[160px] select-none transition-all duration-100 sticky top-0 z-20 ${
                      isDraggingThis
                        ? "bg-slate-200 shadow-inner scale-[0.98] cursor-grabbing"
                        : "bg-white hover:bg-slate-50 cursor-grab group/cat"
                    }`}
                    onMouseDown={(e) => handleCategoryPressStart(category, e)}
                    onTouchStart={(e) => handleCategoryPressStart(category, e)}
                    onDoubleClick={() => {
                      setSelectedCat(category);
                      setEditName(category.name);
                      setEditUnit(category.unit || "");
                      setEditType(category.type);
                      setShowEditModal(true);
                    }}
                    title="Press & hold to drag, arrange or reorder columns. Double-click or click gear ⚙️ to Edit / Delete options."
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        {/* Drag handle visual indicator */}
                        <div className="text-slate-400 font-bold select-none text-[9px] opacity-30 group-hover/cat:opacity-100 pr-1">
                          ░░
                        </div>
                        <div className="flex flex-col items-start text-left">
                          <span className="text-slate-900 font-bold text-xs leading-tight">{category.name}</span>
                          <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tighter mt-0.5">
                            {category.type} {category.unit ? `(${category.unit})` : ""}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCat(category);
                          setEditName(category.name);
                          setEditUnit(category.unit || "");
                          setEditType(category.type);
                          setShowEditModal(true);
                        }}
                        className="opacity-70 md:opacity-20 group-hover/cat:opacity-100 hover:text-slate-850 hover:bg-slate-200/50 text-slate-500 p-1.5 rounded-lg transition-all cursor-pointer text-xs flex items-center justify-center border border-transparent hover:border-slate-300"
                        title="Click to Edit / Delete Category options"
                      >
                        ⚙️
                      </button>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {dates.map((dateCol) => {
              const dayOff = isColumnDayOff(dateCol, entries[dateCol.id], categories);
              return (
                <tr 
                  key={dateCol.id}
                  data-date-row-id={dateCol.id}
                  className={`border-b border-slate-100 transition-colors ${
                    dayOff 
                      ? "bg-amber-50/15 hover:bg-amber-155/25" 
                      : "hover:bg-slate-50/40"
                  }`}
                >
                  {/* Left Sticky Column displaying Date and Status */}
                  <td 
                    className={`p-3 border-r border-slate-200 font-mono font-bold text-xs sticky left-0 z-10 transition-all duration-200 shadow-2xs select-none ${
                      isDateColMinimized ? "min-w-[70px] max-w-[70px] w-[70px] p-2 text-center" : ""
                    } ${
                      dayOff 
                        ? "bg-amber-50/95 text-amber-900" 
                        : "bg-slate-50/95 text-slate-800"
                    }`}
                  >
                    {isDateColMinimized ? (
                      <div className="flex flex-col items-center justify-center w-full" title={`${dateCol.dateStr} (${dayOff ? "Day Off" : "Working"})`}>
                        <span className="text-slate-900 font-bold text-xs tracking-tighter">
                          {dateCol.dateStr}
                        </span>
                        {dayOff ? (
                          <span className="w-2 h-2 rounded-full bg-amber-500 mt-1 inline-block" title="Day Off" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 inline-block" title="Working" />
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <div className="flex flex-col">
                          <span className="text-slate-900 font-bold text-[13px]">{dateCol.dateStr}</span>
                          {dayOff ? (
                            <span className="text-[8px] text-amber-700 font-sans tracking-tight uppercase font-extrabold mt-0.5">Day Off</span>
                          ) : (
                            <span className="text-[8px] text-emerald-600 font-sans tracking-tight uppercase font-extrabold mt-0.5">Working</span>
                          )}
                                  {/* Inline Quick Action Buttons for Date Management */}
                        <div className="flex items-center gap-1.5 no-print">
                          {/* Status Toggle Button and Label */}
                          <button
                            onClick={() => onToggleStatus(dateCol.id)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center justify-center cursor-pointer transition-colors shadow-2xs border ${
                              dayOff 
                                ? "bg-amber-150 hover:bg-amber-200 text-amber-800 border-amber-300" 
                                : "bg-white hover:bg-slate-50 text-slate-605 border-slate-200"
                            }`}
                            title="Toggle status manually (Worked vs Day Off)"
                          >
                            {dayOff ? "Off" : "On"}
                          </button>
                          
                          {/* Remove date row directly without confirmation */}
                          <button
                            onClick={() => {
                              onRemoveDateCol(dateCol.id);
                            }}
                            className="text-slate-400 hover:text-red-500 hover:bg-rose-50 p-1 rounded transition-colors cursor-pointer"
                            title="Remove this Date row from grid"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>                </div>
                      </div>
                    )}
                  </td>

                  {/* Pricing/Logging input entries per Category */}
                  {categories.map((category) => {
                    const value = entries[dateCol.id]?.[category.id] || "";
                    const isFocused = focusedCell?.dateId === dateCol.id && focusedCell?.catId === category.id;
                    const hasValue = value.trim() !== "";

                    return (
                      <td 
                        key={category.id}
                        className={`p-1.5 border-r border-slate-200 transition-colors text-center ${
                          dayOff ? "bg-amber-50/10" : "bg-white"
                        }`}
                      >
                        <div 
                          className={`relative flex items-center rounded-lg border px-2 py-1 transition-all ${
                            isFocused 
                              ? `${theme.focusBorder} ring-2 bg-white` 
                              : hasValue
                              ? theme.cellHighlight || "bg-emerald-50 border-emerald-300 font-bold"
                              : "border-slate-105 focus-within:border-slate-300"
                          } ${dayOff ? "opacity-75" : ""}`}
                        >
                          {category.unit === "PKR" && (
                            <span className={`text-[11px] mr-0.5 select-none font-bold transition-all ${
                              hasValue ? "text-slate-800 font-extrabold" : "text-slate-400"
                            }`}>PKR </span>
                          )}
                          <input
                            type="text"
                            inputMode="decimal"
                            value={value}
                            onChange={(e) => onUpdateEntry(dateCol.id, category.id, e.target.value)}
                            onFocus={() => setFocusedCell({ dateId: dateCol.id, catId: category.id })}
                            onBlur={() => setFocusedCell(null)}
                            placeholder="—"
                            className={`w-full text-center bg-transparent border-none outline-hidden text-xs font-mono transition-all ${
                              hasValue 
                                ? `${theme.cellHighlightInput || "font-bold text-slate-900"} font-bold` 
                                : "text-slate-850"
                            }`}
                          />
                          {category.unit && category.unit !== "PKR" && (
                            <span className={`text-[10px] ml-0.5 select-none font-semibold transition-all ${
                              hasValue ? "text-slate-800 font-bold" : "text-slate-400"
                            }`}>{category.unit}</span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modals & Dialogs */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-105 animation-scale-up">
            <h3 className="font-sans text-base font-bold text-slate-900 mb-2">Create Custom Category</h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter details below to auto-append a new work metric or financial column to the ledger.
            </p>
            <form onSubmit={handleCatSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Daily Fuel Price, Tolls, Tips"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shorthand Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. $, hrs, mi, gal"
                    value={newCatUnit}
                    onChange={(e) => setNewCatUnit(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Impact Type</label>
                  <select
                    value={newCatType}
                    onChange={(e) => setNewCatType(e.target.value as any)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden bg-white"
                  >
                    <option value="income">💰 Income</option>
                    <option value="expense">💸 Expense</option>
                    <option value="metrics">⚙️ General Metric</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowCatModal(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 text-white rounded-xl text-xs font-semibold cursor-pointer ${theme.btnBg}`}
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-105">
            <h3 className="font-sans text-base font-bold text-slate-905 mb-2">Add Date Column</h3>
            <p className="text-xs text-slate-500 mb-4">
              Select or type a calendar date entry.
            </p>
            <form onSubmit={handleDateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Calendar Date</label>
                <input
                  type="date"
                  required
                  value={newDateVal}
                  onChange={(e) => setNewDateVal(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowDateModal(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 text-white rounded-xl text-xs font-semibold cursor-pointer ${theme.btnBg}`}
                >
                  Add Column
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && selectedCat && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl border border-slate-105 animate-scale-up">
            <h3 className="font-sans text-base font-bold text-slate-900 mb-2">Edit Category Options</h3>
            <p className="text-xs text-slate-500 mb-4">
              Update category values or permanently delete it from this sheet.
            </p>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category Title</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shorthand Unit</label>
                  <input
                    type="text"
                    placeholder="e.g. PKR, hrs, mi"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Impact Type</label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as any)}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-slate-300 outline-hidden bg-white"
                  >
                    <option value="income">💰 Income</option>
                    <option value="expense">💸 Expense</option>
                    <option value="metrics">⚙️ General Metric</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                {isConfirmingDelete ? (
                  <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 p-2.5 rounded-xl w-full justify-between animate-fade-in animate-duration-150">
                    <span className="text-[11.5px] font-bold text-rose-700">Confirm Deletion?</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCategory(selectedCat.id);
                          setShowEditModal(false);
                          setSelectedCat(null);
                        }}
                        className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                      >
                        Yes, Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsConfirmingDelete(false)}
                        className="px-3.5 py-1.5 border border-slate-250 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 justify-between w-full">
                    <button
                      type="button"
                      onClick={() => setIsConfirmingDelete(true)}
                      className="px-3.5 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl text-xs font-semibold cursor-pointer border border-rose-200 transition-colors"
                    >
                      🗑️ Delete Category
                    </button>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowEditModal(false);
                          setSelectedCat(null);
                        }}
                        className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className={`px-3.5 py-2 text-white rounded-xl text-xs font-semibold cursor-pointer ${theme.btnBg}`}
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
