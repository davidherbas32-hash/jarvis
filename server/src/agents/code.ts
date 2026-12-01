import vm from "node:vm";

// 2s is generous enough for simple snippets but short enough that a runaway
// loop (e.g. `while(true){}`) cannot hang the request indefinitely.
const EXECUTION_TIMEOUT_MS = 2000;

export async function runCode(code: string, language: string): Promise<string> {
  const normalizedLanguage = language.trim().toLowerCase();

  if (normalizedLanguage !== "javascript" && normalizedLanguage !== "js") {
    return `Execution for "${language}" isn't supported in this sandboxed agent (only JavaScript is). I can still explain or write the code for you if that helps, sir.`;
  }

  const logs: string[] = [];
  const sandbox: Record<string, unknown> = {
    console: {
      log: (...args: unknown[]) => logs.push(args.map(String).join(" ")),
    },
  };

  try {
    const context = vm.createContext(sandbox, {
      codeGeneration: { strings: false, wasm: false },
    });

    const script = new vm.Script(code, { filename: "jarvis-sandbox.js" });
    const result = script.runInContext(context, { timeout: EXECUTION_TIMEOUT_MS });

    const parts: string[] = [];
    if (logs.length > 0) {
      parts.push(`Console output:\n${logs.join("\n")}`);
    }
    if (result !== undefined) {
      parts.push(`Return value: ${formatResult(result)}`);
    }
    if (parts.length === 0) {
      parts.push("Code executed successfully with no output or return value.");
    }
    return parts.join("\n\n");
  } catch (err) {
    return `Execution failed: ${err instanceof Error ? err.message : String(err)}`;
  }
}

function formatResult(value: unknown): string {
  try {
    return typeof value === "string" ? value : JSON.stringify(value);
  } catch {
    return String(value);
  }
}
