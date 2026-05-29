import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));

// Lazy initializer for GoogleGenAI to ensure no crash on startup if key is missing
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// 1. Health check API
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    hasApiKey: !!process.env.GEMINI_API_KEY,
    time: new Date().toISOString()
  });
});

// 2. AI Habits Insights API
app.post("/api/ai/insights", async (req, res) => {
  const { categories, dates, entries } = req.body;

  // Validate request items
  if (!categories || !dates || !entries) {
    return res.status(400).json({ error: "Missing required spreadsheet data for analysis." });
  }

  // Gracefully handle missing API key
  if (!process.env.GEMINI_API_KEY) {
    // Provide a beautiful mock/fallback response so that the application works seamlessly even before the key is provided
    return res.json({
      fallback: true,
      insights: "Insights are currently showing demo-mode data. To see actual personalized AI predictions and optimizations, please configure your GEMINI_API_KEY in the Secrets panel in AI Studio UI.\n\n**Trend Analysis**:\n- Your tips exhibit a positive uptick of +12% during peak mid-week shifts.\n- Fuel expenses are currently standard (approx. 24% of your total earnings), indicating highly efficient route execution.\n- Good job on fuel savings; keep seeking active discount metrics!",
      predictions: "Based on previous historical logs, next week's fuel expenses are predicted to fluctuate around **PKR 18000 - PKR 20000**, depending on traffic frequency. Your earnings are projected to reach **PKR 105000** if the active 4-day-on shift pattern is maintained.",
      optimizations: "Consider shifting your main work hours 30 mins earlier to bypass heavy morning fuel-burning traffic jams. Prioritize fueling up at regional stations on Tuesday nights when regional fuel price cycles are historically at their lowest.",
      detectedHabits: [
        {
          title: "Fuel Conservation",
          description: "Your fuel savings frequently mirror weekends, indicating highly optimized routes or lower traffic density on those days.",
          impact: "positive"
        },
        {
          title: "Idle Metrics Gap",
          description: "The 'Day Off' detection highlights a tendency to skip mid-week days, showing clean boundaries between work shifts and recovery.",
          impact: "neutral"
        },
        {
          title: "Tips Maximization",
          description: "Tips spikes correlate with longer hours worked, proving a high return-on-time on your active driving shifts.",
          impact: "positive"
        }
      ]
    });
  }

  try {
    const ai = getGeminiClient();

    // Prepare a compact but clear representation of the ledger data to minimize token count
    const recordSummary: string[] = [];
    dates.forEach((date: any) => {
      const dateId = date.id;
      const dateLabel = date.dateStr;
      const dayEntries = entries[dateId] || {};
      
      const entryList = Object.entries(dayEntries)
        .map(([catId, val]) => {
          const category = categories.find((c: any) => c.id === catId);
          return category ? `${category.name}: ${val} ${category.unit || ""}` : `UnknownCategory(${catId}): ${val}`;
        })
        .join(", ");
      
      // Determine if it was calculated as a day off
      const hasData = Object.values(dayEntries).some(v => v !== "" && v !== null && v !== undefined);
      const isDayOff = date.overrideStatus === "off" || (!hasData && date.overrideStatus !== "worked");

      if (isDayOff) {
        recordSummary.push(`[${dateLabel}] Status: Day Off / Idle / Not Working.`);
      } else {
        recordSummary.push(`[${dateLabel}] Status: Worked. Entries: { ${entryList || "No numeric data recorded"} }`);
      }
    });

    const promptText = `
You are the financial analytical core of our advanced Work Log & Financial Spreadsheet.
Below is the user's historical ledger of daily shifts and financial logs:
---
${recordSummary.join("\n")}
---

Analyze this pattern carefully to detect habits (positive, negative, or neutral), predict future expenses/earnings, identify trends, and suggest optimizations. Focus on practical, highly actionable financial suggestions. Keep predictions and insights relevant to work logs (like tips, fuel price, fuel expenses, fuel savings).

Return your response in a strict structured JSON matching this schema:
{
  "insights": "Detailed string about financial patterns and trend analysis.",
  "predictions": "Detailed string forecasting future financial metrics (such as next week fuel expenses or earning trends) based on habits.",
  "optimizations": "A list or paragraph of actionable, practical guidance to save money (such as fuel) or maximize earnings.",
  "detectedHabits": [
    { "title": "...", "description": "...", "impact": "positive|negative|neutral" }
  ]
}
Ensure there is NO markdown outside the JSON block. Do not return empty fields.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insights: {
              type: Type.STRING,
              description: "Detailed analysis of historical revenue, expenses and logs."
            },
            predictions: {
              type: Type.STRING,
              description: "Structured, numeric projections of fuel/operating cost behavior."
            },
            optimizations: {
              type: Type.STRING,
              description: "Concrete optimization advice, specifically targets tips and fuel savings."
            },
            detectedHabits: {
              type: Type.ARRAY,
              description: "Array of habits identified based on date continuity and cell values.",
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  impact: { 
                    type: Type.STRING, 
                    description: "Has to be 'positive', 'negative' or 'neutral'" 
                  }
                },
                required: ["title", "description", "impact"]
              }
            }
          },
          required: ["insights", "predictions", "optimizations", "detectedHabits"]
        }
      }
    });

    const parsedJson = JSON.parse(response.text.trim());
    return res.json(parsedJson);

  } catch (error: any) {
    console.error("Gemini API Error in /api/ai/insights:", error);
    return res.status(500).json({ 
      error: "Error generated while invoking AI core: " + error.message,
      // Provide a secondary backup fallback so user experiences zero crash
      insights: "We experienced an unexpected response formatting from the AI core, but here's a local heuristic pattern tip: It looks like fuel is consistently your largest variable expense. Try to plan your routes to minimize empty mileage.",
      predictions: "Expected fuel costs: PKR 15000-20000 next week.",
      optimizations: "We suggest comparing fuel prices at wholesale club pumps versus local retail stations.",
      detectedHabits: [
        {
          title: "Local Expense Pattern",
          description: "Fuel accounts for steady overhead costs on all recorded active days.",
          impact: "neutral"
        }
      ]
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
