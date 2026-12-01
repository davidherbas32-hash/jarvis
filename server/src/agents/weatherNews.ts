const NEWS_KEYWORDS = ["news", "headline", "headlines", "happening", "current events"];

function looksLikeNewsQuery(query: string): boolean {
  const lower = query.toLowerCase();
  return NEWS_KEYWORDS.some((kw) => lower.includes(kw));
}

export async function weatherNews(query: string): Promise<string> {
  const trimmed = query.trim();
  if (!trimmed) {
    return "No location or topic was provided for the weather/news lookup.";
  }

  if (looksLikeNewsQuery(trimmed)) {
    return "Live news retrieval isn't wired to a provider yet (no API key configured), so I can't fetch real headlines right now, sir.";
  }

  try {
    // wttr.in's one-line format is a free, keyless endpoint; it infers the
    // city from the given string directly, so no separate geocoding step is needed.
    const city = encodeURIComponent(trimmed);
    const res = await fetch(`https://wttr.in/${city}?format=3`, {
      headers: { "User-Agent": "curl" },
    });

    if (!res.ok) {
      return `The weather request failed (HTTP ${res.status}), so I could not retrieve conditions for "${trimmed}" right now.`;
    }

    const text = (await res.text()).trim();
    if (!text || text.toLowerCase().includes("unknown location")) {
      return `I couldn't find weather data for "${trimmed}".`;
    }

    return text;
  } catch (err) {
    return `The weather lookup could not be completed right now (network error: ${
      err instanceof Error ? err.message : String(err)
    }).`;
  }
}
