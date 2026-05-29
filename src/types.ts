export interface Category {
  id: string;
  name: string;
  unit: string;
  isCustom: boolean;
  type: 'income' | 'expense' | 'metrics'; // to classify metrics
}

export interface DateCol {
  id: string; // date string representation like "2026-05-25"
  dateStr: string; // formatted date (e.g. "05/25" or "May 25")
  note?: string;
  overrideStatus?: 'worked' | 'off' | 'auto'; // manually toggle Status
  isCustom?: boolean;
}

// Nested record mapping: entries[dateId][categoryId] = value (stored as string but parsed as number/text)
export type EntryGrid = Record<string, Record<string, string>>;

export interface AISuggestion {
  insights: string;
  predictions: string;
  optimizations: string;
  detectedHabits: {
    title: string;
    description: string;
    impact: 'positive' | 'negative' | 'neutral';
  }[];
}

export interface SpreadsheetState {
  categories: Category[];
  dates: DateCol[];
  entries: EntryGrid;
}
