import "dotenv/config";
import path from "path";
import fs from "fs";
import express from "express";
import cors from "cors";
import { chatHandler } from "./routes/chat";

const app = express();
const PORT = Number(process.env.PORT) || 8787;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.post("/api/chat", chatHandler);

// Desktop (Electron) packaging serves the built client from this same
// server so the app is self-contained. Guarded by an existence check so
// plain `npm run dev` (no client build yet) stays silent and unaffected.
const clientDist = path.join(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`Jarvis server online, standing by on port ${PORT}.`);
});
