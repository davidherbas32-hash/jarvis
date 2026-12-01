import "dotenv/config";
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

app.listen(PORT, () => {
  console.log(`Jarvis server online, standing by on port ${PORT}.`);
});
