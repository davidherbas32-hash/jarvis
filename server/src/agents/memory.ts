import fs from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.join(__dirname, "..", "..", "data");
const MEMORY_FILE = path.join(DATA_DIR, "memory.json");

type MemoryStore = Record<string, string>;

async function ensureStore(): Promise<MemoryStore> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(MEMORY_FILE, "utf-8");
    return JSON.parse(raw) as MemoryStore;
  } catch {
    return {};
  }
}

async function saveStore(store: MemoryStore): Promise<void> {
  await fs.writeFile(MEMORY_FILE, JSON.stringify(store, null, 2), "utf-8");
}

export async function remember(key: string, value: string): Promise<string> {
  const store = await ensureStore();
  store[key] = value;
  await saveStore(store);
  return `Noted. I'll remember that "${key}" is: ${value}`;
}

export async function recall(key?: string): Promise<string> {
  const store = await ensureStore();

  if (key) {
    const value = store[key];
    return value !== undefined
      ? `"${key}": ${value}`
      : `I don't have anything stored under "${key}", sir.`;
  }

  const entries = Object.entries(store);
  if (entries.length === 0) {
    return "My memory is currently empty.";
  }
  return entries.map(([k, v]) => `"${k}": ${v}`).join("\n");
}

export async function memoryTool(
  action: "remember" | "recall",
  key?: string,
  value?: string
): Promise<string> {
  if (action === "remember") {
    if (!key || value === undefined) {
      return "Both a key and a value are required to remember something.";
    }
    return remember(key, value);
  }

  if (action === "recall") {
    return recall(key);
  }

  return `Unknown memory action: ${action}`;
}
