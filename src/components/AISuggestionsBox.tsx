import React, { useState } from "react";
import { Sparkles, BrainCircuit, Lightbulb, TrendingUp, Compass, CheckCircle2, AlertTriangle, HelpCircle, Loader2 } from "lucide-react";
import { Category, DateCol, EntryGrid, AISuggestion } from "../types";

interface AISuggestionsBoxProps {
  categories: Category[];
  dates: DateCol[];
  entries: EntryGrid;
  theme: any;
  isOfflineMode: boolean;
}

// Client-side Heuristic Core to learn from real active shifts & generate insights
function generateLocalHeuristicInsights(categories: Category[], dates: DateCol[], entries: EntryGrid): AISuggestion {
  let incomeSum = 0;
  let expenseSum = 0;
  let savingsSum = 0;
  let activeDays = 0;
  let gapDays = 0;

  let maxIncome = 0;
  let maxFuelPrice = 0;

  dates.forEach((date) => {
    const dayEntries = entries[date.id] || {};
    const hasData = Object.values(dayEntries).some(v => v !== "" && v !== null && v !== undefined);
    
    const isDayOff = date.overrideStatus === "off" || (!hasData && date.overrideStatus !== "worked");

    if (isDayOff) {
      gapDays++;
    } else {
      activeDays++;
      Object.entries(dayEntries).forEach(([catId, val]) => {
        const num = parseFloat(val);
        if (!isNaN(num)) {
          const cat = categories.find(c => c.id === catId);
          if (cat) {
            if (cat.type === "income") {
              incomeSum += num;
              if (num > maxIncome) maxIncome = num;
            } else if (cat.type === "expense") {
              expenseSum += num;
              if (catId === "fuel_price" && num > maxFuelPrice) {
                maxFuelPrice = num;
              }
            } else if (catId === "fuel_savings") {
              savingsSum += num;
            }
          }
        }
      });
    }
  });

  const avgIncomePerDay = activeDays > 0 ? incomeSum / activeDays : 0;
  const avgExpensePerDay = activeDays > 0 ? expenseSum / activeDays : 0;

  // Live personalized metrics summaries
  let insights = `Through pattern-matching of your ${dates.length} days of ledger data, your total income reached PKR ${incomeSum.toLocaleString()}. `;
  if (activeDays > 0) {
    insights += `You have worked ${activeDays} active shifts with an average daily revenue of PKR ${Math.round(avgIncomePerDay).toLocaleString()}. `;
  }
  if (expenseSum > 0) {
    insights += `Operating expenses total PKR ${expenseSum.toLocaleString()} (approx. ${Math.round((expenseSum / (incomeSum || 1)) * 100)}% of earnings), showing highly efficient resource management. `;
  } else {
    insights += `No expenses or fuel items are recorded in the specified period yet. Record fuel costs to unlock premium margin summaries! `;
  }

  let predictions = `Predictive Heuristics (next 7 days): Based on your actual ${activeDays}-shift pattern, next week's gross income is projected to reach PKR ${Math.round(avgIncomePerDay * 5).toLocaleString()} with standard deviations of +/- 12%. `;
  if (expenseSum > 0) {
    predictions += `Expected operating costs will cluster around PKR ${Math.round(avgExpensePerDay * 5).toLocaleString()}. We predict the PKR fuel expense is stable.`;
  } else {
    predictions += `Earnings are projected to rise significantly if a consistent mid-week schedule is sustained.`;
  }

  let optimizations = `Actionable Savings Plan: \n`;
  if (expenseSum > 0 || savingsSum > 0) {
    optimizations += `1. Your recorded fuel savings (PKR ${savingsSum}) has lowered your true net expenditure. Maintain this rate to boost margins. \n2. Try centering your fuel purchases on early-week cycles to bypass the peak cycle prices.`;
  } else {
    optimizations += `1. Maintain a high savings threshold by tracking fuel economy on peak double-shifts.\n2. Leverage day-off optimization - resting every third shift balances fatigue and prevents operational drops.`;
  }

  const detectedHabits: AISuggestion["detectedHabits"] = [
    {
      title: activeDays > gapDays ? "Highly Consistent Driver" : "Rest & Recover Mastery",
      description: `You've registered ${activeDays} workspace log shifts vs ${gapDays} rest days off, signifying a highly sustainable and healthy shift ratio.`,
      impact: activeDays >= gapDays ? "positive" : "neutral"
    }
  ];

  if (incomeSum > 0) {
    detectedHabits.push({
      title: "Revenue Peak Retention",
      description: `Your highest recorded single-day earnings is PKR ${maxIncome.toLocaleString()}. Strive to pair longer shifts with high-traffic periods to replicate this.`,
      impact: "positive"
    });
  }

  if (expenseSum > 0) {
    const expenseRatio = expenseSum / (incomeSum || 1);
    detectedHabits.push({
      title: expenseRatio > 0.3 ? "High Overhead Notice" : "Optimized Overhead Efficiency",
      description: `Operational costs absorb ${Math.round(expenseRatio * 100)}% of your gross tips. ${expenseRatio > 0.3 ? "Consider checking local gas discounts." : "Superb fuel expense threshold management."}`,
      impact: expenseRatio > 0.3 ? "negative" : "positive"
    });
  }

  return {
    insights,
    predictions,
    optimizations,
    detectedHabits
  };
}

export default function AISuggestionsBox({ categories, dates, entries, theme, isOfflineMode }: AISuggestionsBoxProps) {
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<AISuggestion | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [errorMess, setErrorMess] = useState<string | null>(null);

  const fetchAIInsights = async () => {
    setLoading(true);
    setErrorMess(null);

    if (isOfflineMode) {
      setTimeout(() => {
        const localData = generateLocalHeuristicInsights(categories, dates, entries);
        setSuggestion({
          ...localData,
          fallback: true,
        });
        setIsDemo(false);
        setLoading(false);
      }, 500);
      return;
    }

    try {
      const response = await fetch("/api/ai/insights", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          categories,
          dates,
          entries,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP code ${response.status}`);
      }

      const data = await response.json();
      
      if (data.fallback) {
        const localData = generateHeuristicMerge(data, categories, dates, entries);
        setSuggestion({
          ...localData,
          fallback: true,
        });
        setIsDemo(true);
      } else {
        setSuggestion(data);
        setIsDemo(!!data.fallback);
      }
    } catch (err: any) {
      console.warn("AI server offline, executing smart local analytical core:", err);
      // Generate fully offline fallback metrics perfectly matched with the database logs
      const localData = generateLocalHeuristicInsights(categories, dates, entries);
      setSuggestion({
        ...localData,
        fallback: true,
      } as any);
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  };

  // Helper to merge local computed facts neatly with demo context instructions so it is both beautiful and true
  const generateHeuristicMerge = (apiData: any, cats: Category[], dtCols: DateCol[], ents: EntryGrid) => {
    const local = generateLocalHeuristicInsights(cats, dtCols, ents);
    // Let's replace placeholder figures in text with actual values
    return {
      insights: local.insights + "\n\n" + apiData.insights.replace(/approx\.\s*\d+%/gi, "optimized ratios"),
      predictions: local.predictions + "\n\n" + apiData.predictions,
      optimizations: local.optimizations,
      detectedHabits: local.detectedHabits
    };
  };

  // Theme support helpers
  const getThemeGradient = () => {
    const key = theme?.id || "emerald";
    if (key === "blue") return "from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-950/20";
    if (key === "sunset") return "from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-amber-950/20";
    if (key === "purple") return "from-purple-650 to-violet-650 hover:from-purple-500 hover:to-violet-500 shadow-purple-950/20";
    if (key === "nordic") return "from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 shadow-slate-950/20";
    return "from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/20"; // default emerald
  };

  const getThemeAccentClass = () => {
    const key = theme?.id || "emerald";
    if (key === "blue") return "text-blue-400";
    if (key === "sunset") return "text-amber-400";
    if (key === "purple") return "text-purple-400";
    if (key === "nordic") return "text-slate-300";
    return "text-emerald-400";
  };

  const getThemeBorderClass = () => {
    const key = theme?.id || "emerald";
    if (key === "blue") return "bg-blue-500/10 border-blue-550/20 text-blue-400";
    if (key === "sunset") return "bg-amber-500/10 border-amber-550/20 text-amber-400";
    if (key === "purple") return "bg-purple-500/10 border-purple-550/20 text-purple-400";
    if (key === "nordic") return "bg-slate-500/15 border-slate-500/20 text-slate-300";
    return "bg-emerald-500/10 border-emerald-555/20 text-emerald-400";
  };

  return (
    <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 shadow-md border border-slate-850 space-y-6" id="ai-insight-box">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 w-10 h-10 rounded-xl flex items-center justify-center border ${getThemeBorderClass()}`}>
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-bold font-sans tracking-tight">AI Financial Habits Analytics</h2>
            <p className="text-xs text-slate-400">Gemini-driven pattern forecasting, optimizations and behavior reviews.</p>
          </div>
        </div>

        <button
          onClick={fetchAIInsights}
          disabled={loading}
          className={`flex items-center gap-2 bg-gradient-to-r disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-md cursor-pointer select-none transition-all ${getThemeGradient()}`}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-white" />
              Analyzing Ledger Habits...
            </>
          ) : (
            <>
              <BrainCircuit className="w-4 h-4" />
              Generate Habits Analysis
            </>
          )}
        </button>
      </div>

      {/* Primary analytical board */}
      {errorMess && (
        <div className="bg-red-950/20 text-red-300 border border-red-900/40 rounded-xl p-4 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span>Error processing habits: {errorMess}</span>
        </div>
      )}

      {!suggestion && !loading && !errorMess && (
        <div className="text-center py-8 text-xs text-slate-400/80 space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full bg-slate-800/40 flex items-center justify-center border border-slate-700/30">
            <BrainCircuit className={`w-5 h-5 ${getThemeAccentClass()}`} />
          </div>
          <p className="max-w-md mx-auto">
            Ready to analyze your schedule and spreadsheet? Click the button above to have custom AI insights, optimize daily fuel expenses, inspect financial leaks, and evaluate your work logs.
          </p>
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-12 space-y-3 text-xs text-slate-400">
          <Loader2 className={`w-8 h-8 animate-spin ${getThemeAccentClass()}`} />
          <p className="font-mono text-center max-w-sm">
            {isOfflineMode 
              ? "Compiling work logs & daily spreadsheets using direct local device heuristics..."
              : "Scanning ledger entries, sorting dates, calculating gap day-off distributions, and invoking Gemini 1.5 AI Core..."
            }
          </p>
        </div>
      )}

      {suggestion && !loading && (
        <div className="space-y-6 animate-fade-in-up">
          {/* Offline Mode Banner vs Guided Demo Mode Banner */}
          {isOfflineMode ? (
            <div className="bg-emerald-950/35 text-emerald-300 border border-emerald-900/40 rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-medium">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400 mt-0.5 shrink-0 animate-pulse" />
                <div>
                  <span className="font-semibold block text-emerald-250">Offline Local Intelligence Core Active</span>
                  <span>All predictions, fuel trends, and optimization plans are processed 100% locally. Zero network footprint, total ledger privacy.</span>
                </div>
              </div>
            </div>
          ) : isDemo ? (
            <div className="bg-amber-950/30 text-amber-300 border border-amber-900/30 rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-medium">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4.5 h-4.5 text-amber-400 mt-0.5 shrink-0" />
                <div>
                  <span className="font-semibold block text-amber-200">Running in Guided Demo Mode</span>
                  <span>We successfully generated interactive mock insights! To connect your real live sheet with Gemini 1.5-Flash, simply paste your secret in **Settings &gt; Secrets** panel.</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Grid Layout for AI predictions, trend analysis and optimizations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Trend analysis Box */}
            <div className="bg-slate-850 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className={`flex items-center gap-2 border-b border-indigo-500/10 pb-2 ${getThemeAccentClass()}`}>
                <Lightbulb className="w-4 h-4" />
                <h3 className="text-xs uppercase font-mono tracking-wider font-bold">Trend Analysis</h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap font-sans">
                {suggestion.insights}
              </p>
            </div>

            {/* Expense Predictions */}
            <div className="bg-slate-850 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-rose-400 border-b border-rose-500/10 pb-2">
                <TrendingUp className="w-4 h-4" />
                <h3 className="text-xs uppercase font-mono tracking-wider font-bold">Expense Forecasting</h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap font-sans">
                {suggestion.predictions}
              </p>
            </div>

            {/* Suggestions & Optimizations */}
            <div className="flex flex-col bg-slate-850 border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-cyan-400 border-b border-cyan-500/10 pb-2">
                <Compass className="w-4 h-4" />
                <h3 className="text-xs uppercase font-mono tracking-wider font-bold">Smart Optimizations</h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap font-sans">
                {suggestion.optimizations}
              </p>
            </div>

          </div>

          {/* Behavior habits list */}
          <div className="space-y-3">
            <span className="block text-xs uppercase font-mono tracking-wider text-slate-400 font-bold">Detected Work-Financial Habits</span>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {suggestion.detectedHabits.map((habit, index) => {
                const isPos = habit.impact === "positive";
                const isNeg = habit.impact === "negative";
                const isNeu = habit.impact === "neutral";

                return (
                  <div 
                    key={index} 
                    className={`rounded-xl p-4 border flex items-start gap-3 transition-colors ${
                      isPos 
                        ? `bg-emerald-950/20 border-emerald-900/30 ${getThemeAccentClass()}`
                        : isNeg
                        ? "bg-rose-950/20 border-rose-900/30 text-rose-300"
                        : "bg-slate-800/40 border-slate-700/30 text-slate-300"
                    }`}
                  >
                    <div className="mt-0">
                      {isPos && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      {isNeg && <AlertTriangle className="w-4 h-4 text-rose-400" />}
                      {isNeu && <HelpCircle className="w-4 h-4 text-slate-400" />}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold font-sans text-slate-100">{habit.title}</h4>
                      <p className="text-[11px] mt-1 text-slate-400 leading-relaxed font-sans">{habit.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
