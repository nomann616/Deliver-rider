import { Category, DateCol, EntryGrid } from "../types";

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "tips", name: "Tips", unit: "PKR", isCustom: false, type: "income" },
  { id: "fuel_price", name: "Daily Fuel Price", unit: "PKR", isCustom: false, type: "expense" }
];

export const STORAGE_KEY_CATEGORIES = "finance_work_tracker_categories";
export const STORAGE_KEY_DATES = "finance_work_tracker_dates";
export const STORAGE_KEY_ENTRIES = "finance_work_tracker_entries";
export const STORAGE_KEY_GAP_FILL = "finance_work_tracker_gap_fill";

// Helper to get formatted date string MM/DD
export function formatDateMMDD(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}`;
}

// Get standardized YYYY-MM-DD
export function dateToId(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Generate past 2 days, today, and next 5 future days initially if nothing in store
export function createDefaultDates(): DateCol[] {
  const list: DateCol[] = [];
  const now = new Date();
  for (let i = -2; i <= 5; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const id = dateToId(d);
    list.push({
      id,
      dateStr: formatDateMMDD(d),
      overrideStatus: "auto",
    });
  }
  return list;
}

// Parse custom dates safely
export function parseDateFromId(id: string): Date {
  const parts = id.split("-");
  if (parts.length === 3) {
    return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  }
  return new Date();
}

/**
 * Checks for dates that are skipped in between the sorted list of entered dates.
 * E.g. If user has May 24, May 25, and May 27, May 26 is returned as a gap day.
 */
export function getGapDates(existingDates: DateCol[]): DateCol[] {
  if (existingDates.length < 2) return [];
  
  // Sort dates chronologically
  const sorted = [...existingDates].sort((a, b) => a.id.localeCompare(b.id));
  const gaps: DateCol[] = [];
  
  for (let i = 0; i < sorted.length - 1; i++) {
    const current = parseDateFromId(sorted[i].id);
    const next = parseDateFromId(sorted[i + 1].id);
    
    // Calculate difference in days
    const diffTime = Math.abs(next.getTime() - current.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays > 1) {
      // We have a gap, insert the intermediate dates
      for (let j = 1; j < diffDays; j++) {
        const gapDate = new Date(current);
        gapDate.setDate(current.getDate() + j);
        const id = dateToId(gapDate);
        gaps.push({
          id,
          dateStr: formatDateMMDD(gapDate) + " (Gap)",
          overrideStatus: "off", // default to day-off status for auto detected gaps
          note: "Auto-detected skipped calendar day",
        });
      }
    }
  }
  
  return gaps;
}

// Check if a specific column should be categorized as a Day Off
export function isColumnDayOff(
  dateCol: DateCol,
  entries: Record<string, string> | undefined,
  categories: Category[]
): boolean {
  if (dateCol.overrideStatus === "off") return true;
  if (dateCol.overrideStatus === "worked") return false;
  
  // Under 'auto' mode: check if any value is registered for any category
  if (!entries) return true;
  
  const hasValidEntry = categories.some((cat) => {
    const val = entries[cat.id];
    return val !== undefined && val !== null && val.trim() !== "";
  });
  
  return !hasValidEntry;
}
