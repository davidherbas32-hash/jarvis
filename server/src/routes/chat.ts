import { Request, Response } from "express";
import { z } from "zod";
import { runOrchestrator } from "../orchestrator";

const chatRequestSchema = z.object({
  message: z.string().min(1, "message is required"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
});

export async function chatHandler(req: Request, res: Response): Promise<void> {
  const parsed = chatRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join("; ") });
    return;
  }

  try {
    const { message, history } = parsed.data;
    const result = await runOrchestrator(message, history);
    res.status(200).json(result);
  } catch (err) {
    const statusCode = err instanceof Error && /API key/i.test(err.message) ? 503 : 500;
    res
      .status(statusCode)
      .json({ error: err instanceof Error ? err.message : "An unexpected error occurred." });
  }
}
