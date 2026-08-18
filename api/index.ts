import { createServer } from "../server";

const app = createServer();

export default function handler(req: any, res: any) {
  try {
    // If Vercel strips /api prefix from req.url, prepend /api so Express routes match
    if (req.url && !req.url.startsWith("/api")) {
      req.url = `/api${req.url.startsWith("/") ? "" : "/"}${req.url}`;
    }
    return app(req, res);
  } catch (error: any) {
    console.error("Vercel Serverless Function Error:", error);
    return res.status(500).json({
      error: "Internal server error",
      details: error?.message || String(error),
    });
  }
}
