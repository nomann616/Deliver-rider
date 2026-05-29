import React, { useState } from "react";
import { Category, DateCol, EntryGrid } from "../types";
import { TrendingUp, TrendingDown, DollarSign, Activity, Calendar } from "lucide-react";

interface SummarySectionProps {
  categories: Category[];
  dates: DateCol[];
  entries: EntryGrid;
  theme: any;
}

// Convert "MM/DD" format string into a comparable numerical value (e.g., "05/29" -> 529)
function dateStrCompareVal(dateStr: string): number {
  const clean = dateStr.replace(/\s*\(Gap\)/i, "").trim();
  const parts = clean.split("/");
  if (parts.length === 2) {
    const month = parseInt(parts[0], 10);
    const day = parseInt(parts[1], 10);
    if (!isNaN(month) && !isNaN(day)) {
      return month * 100 + day;
    }
  }
  return 0;
}

export default function SummarySection({ categories, dates, entries, theme }: SummarySectionProps) {
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTill, setFilterTill] = useState("");
  const [focusedCategoryId, setFocusedCategoryId] = useState("");

  const formatWithUnit = (val: number, unit?: string): string => {
    const formattedVal = val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (!unit) return formattedVal;
    if (["PKR", "$", "€", "£", "¥"].includes(unit)) {
      return `${unit} ${formattedVal}`;
    }
    return `${formattedVal} ${unit}`;
  };

  // Filter dates down to the selected bounds
  const filteredDates = dates.filter((dateCol) => {
    if (filterFrom.trim().length === 5) {
      if (dateStrCompareVal(dateCol.dateStr) < dateStrCompareVal(filterFrom)) {
        return false;
      }
    }
    if (filterTill.trim().length === 5) {
      if (dateStrCompareVal(dateCol.dateStr) > dateStrCompareVal(filterTill)) {
        return false;
      }
    }
    return true;
  });

  // Calculate summary metrics for each category over filtered dates
  const summaryMap = categories.map((category) => {
    let totalSum = 0;
    let validCount = 0;
    let maxValue = -Infinity;

    filteredDates.forEach((dateCol) => {
      const valStr = entries[dateCol.id]?.[category.id];
      if (valStr && valStr.trim() !== "") {
        const num = parseFloat(valStr);
        if (!isNaN(num)) {
          totalSum += num;
          validCount++;
          if (num > maxValue) maxValue = num;
        }
      }
    });

    const average = validCount > 0 ? totalSum / validCount : 0;
    const finalMax = maxValue === -Infinity ? 0 : maxValue;

    return {
      category,
      totalSum,
      average,
      max: finalMax,
      count: validCount,
    };
  });

  // Calculate distinct grouped metrics for quick summary boxes
  const totalIncome = summaryMap
    .filter((s) => s.category.type === "income")
    .reduce((acc, curr) => acc + curr.totalSum, 0);

  const totalExpense = summaryMap
    .filter((s) => s.category.type === "expense")
    .reduce((acc, curr) => acc + curr.totalSum, 0);

  const totalSavings = summaryMap
    .filter((s) => s.category.id === "fuel_savings")
    .reduce((acc, curr) => acc + curr.totalSum, 0);

  const netMargins = totalIncome - totalExpense;

  // Resolve active category for single-category spotlight focus
  const activeCategoryId = categories.some((c) => c.id === focusedCategoryId)
    ? focusedCategoryId
    : categories.length > 0
    ? categories[0].id
    : "";

  const activeCat = categories.find((c) => c.id === activeCategoryId);

  let focusedTotal = 0;
  let focusedCount = 0;
  const targetedEntries: { date: string; value: number; formattedValue: string }[] = [];

  if (activeCat) {
    filteredDates.forEach((dateCol) => {
      const valStr = entries[dateCol.id]?.[activeCategoryId];
      if (valStr && valStr.trim() !== "") {
        const num = parseFloat(valStr);
        if (!isNaN(num)) {
          focusedTotal += num;
          focusedCount++;
          targetedEntries.push({
            date: dateCol.dateStr,
            value: num,
            formattedValue: formatWithUnit(num, activeCat.unit),
          });
        }
      }
    });
  }

  // Calculate percentage of target overall type
  let percentage: number | null = null;
  let percentLabel = "";
  if (activeCat && activeCat.type === "income") {
    percentage = totalIncome > 0 ? (focusedTotal / totalIncome) * 100 : 0;
    percentLabel = "of total income";
  } else if (activeCat && activeCat.type === "expense") {
    percentage = totalExpense > 0 ? (focusedTotal / totalExpense) * 100 : 0;
    percentLabel = "of total expenses";
  }

  // Map theme name to simple tailwind bg color prefixes
  const getThemeBgStyle = () => {
    const key = theme?.id || "emerald";
    if (key === "blue") return "bg-blue-105 text-blue-800";
    if (key === "sunset") return "bg-amber-105 text-amber-800";
    if (key === "purple") return "bg-purple-105 text-purple-800";
    if (key === "nordic") return "bg-slate-105 text-slate-800";
    return "bg-emerald-105 text-emerald-800"; // classic
  };

  const getThemeTextStyle = () => {
    const key = theme?.id || "emerald";
    if (key === "blue") return "text-blue-800";
    if (key === "sunset") return "text-amber-800";
    if (key === "purple") return "text-purple-800";
    if (key === "nordic") return "text-slate-800";
    return "text-emerald-800"; // classic
  };

  const getThemeProgressStyle = () => {
    const key = theme?.id || "emerald";
    if (key === "blue") return "bg-blue-500";
    if (key === "sunset") return "bg-amber-500";
    if (key === "purple") return "bg-purple-500";
    if (key === "nordic") return "bg-slate-700";
    return "bg-emerald-500"; // classic
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-6" id="summary-section">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950 font-sans tracking-tight">Ledger Summaries & Financial Analytics</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time balances calculated aggregates {filteredDates.length !== dates.length ? `(Filtered: ${filteredDates.length} of ${dates.length} days)` : `across all ${dates.length} days`}.
          </p>
        </div>

        {/* Date-Range Filter Inputs */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-50 border border-slate-200 p-2 rounded-xl no-print">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">From</span>
            <input
              type="text"
              maxLength={5}
              placeholder={dates[0]?.dateStr.slice(0, 5) || "MM/DD"}
              value={filterFrom}
              onChange={(e) => {
                let v = e.target.value;
                if (v.length === 2 && !v.includes("/")) {
                  v = v + "/";
                }
                setFilterFrom(v);
              }}
              className="w-16 bg-white border border-slate-200 text-slate-800 text-xs font-mono text-center py-1 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-slate-400 placeholder-slate-300 shadow-2xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">Till</span>
            <input
              type="text"
              maxLength={5}
              placeholder={dates[dates.length - 1]?.dateStr.slice(0, 5) || "MM/DD"}
              value={filterTill}
              onChange={(e) => {
                let v = e.target.value;
                if (v.length === 2 && !v.includes("/")) {
                  v = v + "/";
                }
                setFilterTill(v);
              }}
              className="w-16 bg-white border border-slate-200 text-slate-800 text-xs font-mono text-center py-1 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-slate-400 placeholder-slate-300 shadow-2xs"
            />
          </div>

          {(filterFrom || filterTill) && (
            <button
              onClick={() => {
                setFilterFrom("");
                setFilterTill("");
              }}
              className="text-[10px] bg-slate-200 hover:bg-slate-300 text-slate-700 px-2.5 py-1 rounded-md font-mono cursor-pointer transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Grid of high level metric aggregates */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Total Tips Counter */}
        <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-100 flex items-center gap-4">
          <div className={`rounded-xl p-3 ${getThemeBgStyle()}`}>
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 font-semibold text-slate-502">Total Income / Tips</span>
            <div className={`text-xl font-bold font-mono mt-0.5 ${getThemeTextStyle()}`}>
              PKR {totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Total Expenses Counter */}
        <div className="bg-slate-50/50 rounded-xl p-4 border border-slate-100 flex items-center gap-4 border-l-rose-500/20">
          <div className="rounded-xl bg-rose-100 text-rose-700 p-3">
            <TrendingDown className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-slate-400 font-semibold text-slate-502">Total Expenses</span>
            <div className="text-xl font-bold font-mono text-rose-800 mt-0.5">
              PKR {totalExpense.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Net Profit Balance */}
        <div className={`bg-slate-50/50 rounded-xl p-4 border flex items-center gap-4 ${netMargins >= 0 ? "border-emerald-500/10 bg-emerald-50/5" : "border-red-500/10"}`}>
          <div className={`rounded-xl p-3 ${netMargins >= 0 ? getThemeBgStyle() : "bg-red-100 text-red-700"}`}>
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-semibold">Net Profit / Margin</span>
            <div className={`text-xl font-bold font-mono mt-0.5 ${netMargins >= 0 ? getThemeTextStyle() : "text-amber-800"}`}>
              PKR {netMargins.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Saved Expenses */}
        <div className="bg-slate-50/50 rounded-xl p-4 border border-violet-500/15 bg-violet-50/5 flex items-center gap-4">
          <div className="rounded-xl bg-violet-100 text-violet-700 p-3">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-mono tracking-wider text-slate-500 font-semibold">Fuel Savings Saved</span>
            <div className="text-xl font-bold font-mono text-violet-800 mt-0.5">
              PKR {totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Single Category Spotlight Section */}
      <div className="border-t border-slate-100 pt-6 mt-6 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-950 flex items-center gap-2">
              <span className="p-1 px-1.5 bg-slate-100 rounded-lg text-slate-700 text-xs font-mono">🎯 Category Spotlight</span>
              Single Category Focused Calculator
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose any category below to calculate its absolute sum, daily break-up, and exact contribution in your active timeframe.
            </p>
          </div>

          {/* Selector Box */}
          <div className="flex items-center gap-2">
            <label htmlFor="inspector-cat-select" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
              Category to Display:
            </label>
            <select
              id="inspector-cat-select"
              value={activeCategoryId}
              onChange={(e) => setFocusedCategoryId(e.target.value)}
              className="bg-white border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl px-4 py-2 focus:ring-1 focus:ring-slate-400 focus:outline-hidden shadow-2xs transition-colors cursor-pointer"
            >
              <option value="" disabled>Select a category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeCat ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Total Indicators */}
            <div className="lg:col-span-1 bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md font-mono ${
                    activeCat.type === 'income' 
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' 
                      : activeCat.type === 'expense'
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : 'bg-violet-100 text-violet-800 border border-violet-200'
                  }`}>
                    {activeCat.type}
                  </span>
                  {percentage !== null && percentage > 0 && (
                    <span className="text-[10px] font-mono text-slate-400 font-bold">
                      {percentage.toFixed(1)}% {percentLabel}
                    </span>
                  )}
                </div>

                <div className="mt-4">
                  <h4 className="text-xs text-slate-400 uppercase font-mono tracking-wide font-bold">Focused Category Total</h4>
                  <div className="text-3xl font-extrabold font-mono text-slate-900 mt-1 select-all" title="Category Total Value">
                    {formatWithUnit(focusedTotal, activeCat.unit)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-200/60 pt-4 mt-4">
                <div className="flex justify-between text-xs text-slate-500 font-sans">
                  <span>Recorded Days:</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    {focusedCount} / {filteredDates.length} days
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-500 font-sans">
                  <span>Average value:</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    {focusedCount > 0 ? formatWithUnit(focusedTotal / focusedCount, activeCat.unit) : formatWithUnit(0, activeCat.unit)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-500 font-sans">
                  <span>Single-day Peak:</span>
                  <span className="font-semibold text-slate-800 font-mono">
                    {targetedEntries.length > 0 
                      ? formatWithUnit(Math.max(...targetedEntries.map(e => e.value)), activeCat.unit) 
                      : formatWithUnit(0, activeCat.unit)}
                  </span>
                </div>
              </div>
            </div>

            {/* List breakdown block */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div className="w-full">
                <h4 className="text-xs text-slate-500 uppercase font-mono font-bold tracking-wide border-b border-slate-100 pb-2 mb-3">
                  Recorded Break-up Over selected time range
                </h4>

                {targetedEntries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-6 text-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                    <span className="text-lg">📭</span>
                    <span className="text-xs text-slate-400 font-medium mt-1">No values recorded for this category yet</span>
                    <p className="text-[10px] text-slate-400 max-w-[280px] mt-0.5">
                      Change the selected date filter range or fill in values for this category on the table grid.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[160px] overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
                    {targetedEntries.map((item, idx) => (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50/30 transition-all font-sans text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 flex items-center justify-center font-mono text-[9px] bg-slate-100 text-slate-600 rounded font-bold">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-slate-700 font-mono">{item.date}</span>
                        </div>
                        <div className="font-bold text-slate-900 font-mono text-right">
                          {item.formattedValue}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {targetedEntries.length > 0 && (
                <div className="text-[10px] text-slate-400 font-sans italic pt-3 border-t border-slate-100 mt-4 flex items-center gap-1.5">
                  <span>💡</span>
                  <span>Totals are automatically reactive. They update as soon as you type new values into the ledger above.</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-6 text-xs text-slate-400 font-medium">
            Please configure or create some categories to view specific focus spotlight trackers.
          </div>
        )}
      </div>
    </div>
  );
}
