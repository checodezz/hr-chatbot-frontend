export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const messages = (body?.messages ?? []) as { role: "user" | "assistant"; content: string }[]
    const lastUser = [...messages].reverse().find((m) => m.role === "user")
    const query = lastUser?.content?.trim() || ""

    // Call your upstream RAG service
    const upstreamRes = await fetch("http://localhost:8000/query", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query }),
    })

    if (!upstreamRes.ok) {
      const text = await upstreamRes.text().catch(() => "")
      throw new Error(`Upstream error (${upstreamRes.status}): ${text}`)
    }

    const payload = (await upstreamRes.json()) as {
      query: string
      llm_response: string
      sources?: string[]
    }

    // Parse candidates from llm_response and sources
    const { mergeCandidates, parseLLMResponse, parseSources } = await import("@/lib/parsers")
    const fromLLM = parseLLMResponse(payload.llm_response || "")
    const fromSources = parseSources(payload.sources ?? [])
    const merged = mergeCandidates(fromLLM, fromSources)

    return new Response(
      JSON.stringify({
        answer: payload.llm_response || "No response text returned.",
        candidates: merged,
        trace: {
          query: payload.query ?? query,
          sources: payload.sources ?? [],
          rawLLM: payload.llm_response ?? "",
        },
      }),
      { headers: { "content-type": "application/json" } },
    )
  } catch (err) {
    return new Response(
      JSON.stringify({
        answer: "Sorry, something went wrong calling the retrieval service.",
        candidates: [],
        trace: null,
      }),
      { headers: { "content-type": "application/json" }, status: 500 },
    )
  }
}
