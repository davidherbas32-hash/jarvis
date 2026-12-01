// DuckDuckGo's instant-answer API is keyless but only returns a curated
// "abstract" for topics it recognizes (mostly encyclopedic entities) — it is
// not a general web search index, so results can legitimately be empty.
export async function webSearch(query: string): Promise<string> {
  const trimmed = query.trim();
  if (!trimmed) {
    return "No search query was provided, so nothing could be looked up.";
  }

  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(trimmed)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      return `The search request failed (HTTP ${res.status}), so I could not retrieve results for "${trimmed}" right now.`;
    }

    const data = (await res.json()) as {
      AbstractText?: string;
      Heading?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{ Text?: string }>;
    };

    if (data.AbstractText) {
      const source = data.AbstractURL ? ` (source: ${data.AbstractURL})` : "";
      return `${data.Heading ? `${data.Heading}: ` : ""}${data.AbstractText}${source}`;
    }

    const related = data.RelatedTopics?.find((t) => t.Text)?.Text;
    if (related) {
      return `No direct summary was available, but a related result was found: ${related}`;
    }

    return `No search results could be found for "${trimmed}" via the available keyless search provider.`;
  } catch (err) {
    return `The search could not be completed right now (network error reaching the search provider: ${
      err instanceof Error ? err.message : String(err)
    }).`;
  }
}
