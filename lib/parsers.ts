export type Candidate = {
  id: string
  name: string
  title?: string
  yearsExperience?: number
  skills: string[]
  industries: string[]
  availability?: boolean
  publications?: number
  projects: { name: string; description: string }[]
  location?: string
}

function norm(str: string) {
  return str.trim().replace(/\s+/g, " ")
}

function toProjects(names: string[]): { name: string; description: string }[] {
  return names
    .map(norm)
    .filter(Boolean)
    .map((n) => ({
      name: n,
      description: `Worked on "${n}"`,
    }))
}

function inferIndustriesFromText(text: string) {
  const t = text.toLowerCase()
  const inds: string[] = []
  if (/(healthcare|medical|medtech|clinical|ehr|hipaa|radiology|x[- ]?ray)/.test(t)) inds.push("Healthcare")
  if (/(e[- ]?commerce|retail|shop|marketplace)/.test(t)) inds.push("E-commerce")
  if (/(fintech|bank|payment|pci)/.test(t)) inds.push("Fintech")
  return Array.from(new Set(inds))
}

export function parseLLMResponse(text: string): Candidate[] {
  if (!text) return []
  const lines = text.split("\n")

  // Detect numbered candidate sections: "1. Name", "2. Name"
  const sections: { name: string; lines: string[] }[] = []
  let current: { name: string; lines: string[] } | null = null

  for (const raw of lines) {
    const line = raw.trim()
    const m = line.match(/^\d+\.\s*(.+)$/)
    if (m) {
      if (current) sections.push(current)
      current = { name: norm(m[1]), lines: [] }
    } else if (current) {
      current.lines.push(line)
    }
  }
  if (current) sections.push(current)

  const candidates: Candidate[] = sections.map((sec) => {
    const block = sec.lines.join(" ")
    const cand: Candidate = {
      id: sec.name,
      name: sec.name,
      title: "Developer",
      skills: [],
      industries: inferIndustriesFromText(block),
      projects: [],
    }

    const exp = block.match(/Years?\s+of\s+experience:\s*(\d+)/i)
    if (exp) cand.yearsExperience = Number(exp[1])

    const skills = block.match(/Key\s+technical\s+skills:\s*([^.]+)\.?/i)
    if (skills) {
      cand.skills = skills[1]
        .split(/,|·|\|/g)
        .map((s) => s.trim())
        .filter(Boolean)
    }

    const avail = block.match(/Availability:\s*([^.\n]+)/i)
    if (avail) cand.availability = /available/i.test(avail[1])

    const pubs = block.match(/(\d+)\s+(paper|publication)/i)
    if (pubs) cand.publications = Number(pubs[1])

    // Try to pull project names from phrases like "worked on ... X and Y"
    const worked = block.match(/(worked\s+on|development\s+of)\s+([^.]+)\.?/i)
    if (worked) {
      const projectsStr = worked[2]
      const split = projectsStr.split(/,| and /i).map((s) => s.replace(/^(an|a|the)\s+/i, ""))
      cand.projects = toProjects(split)
    }

    return cand
  })

  return candidates
}

export function parseSources(sources: string[]): Candidate[] {
  const out: Candidate[] = []

  for (const src of sources || []) {
    const name = src.match(/Employee:\s*([^.]+)\./i)?.[1]?.trim()
    if (!name) continue

    const exp = src.match(/Experience:\s*(\d+)\s*years?/i)
    const skills =
      src
        .match(/Skills:\s*([^.]+)\./i)?.[1]
        ?.split(/,|·|\|/g)
        .map((s) => s.trim())
        .filter(Boolean) ?? []

    const projectsStr = src.match(/Projects:\s*([^.]+)\./i)?.[1] ?? ""
    const projects = toProjects(projectsStr.split(/,|·|\|/g))

    const availability = src.match(/Availability:\s*([^.\n]+)/i)?.[1]
    const isAvailable = availability ? /available/i.test(availability) : undefined

    const cand: Candidate = {
      id: name,
      name,
      title: "Developer",
      yearsExperience: exp ? Number(exp[1]) : undefined,
      skills,
      industries: inferIndustriesFromText(src),
      availability: isAvailable,
      projects,
    }

    out.push(cand)
  }

  return out
}

export function mergeCandidates(a: Candidate[], b: Candidate[]): Candidate[] {
  const map = new Map<string, Candidate>()
  const upsert = (c: Candidate) => {
    const key = c.name || c.id
    const prev = map.get(key)
    if (!prev) {
      map.set(key, { ...c, id: key })
      return
    }
    // Merge fields with preference for defined/non-empty values
    map.set(key, {
      id: prev.id || c.id,
      name: prev.name || c.name,
      title: prev.title || c.title,
      yearsExperience: prev.yearsExperience ?? c.yearsExperience,
      skills: Array.from(new Set([...(prev.skills || []), ...(c.skills || [])])),
      industries: Array.from(new Set([...(prev.industries || []), ...(c.industries || [])])),
      availability: prev.availability ?? c.availability,
      publications: prev.publications ?? c.publications,
      projects:
        (prev.projects?.length ? prev.projects : []).length >= (c.projects?.length ?? 0)
          ? (prev.projects ?? [])
          : (c.projects ?? []),
      location: prev.location || c.location,
    })
  }
  ;[...(a || []), ...(b || [])].forEach(upsert)
  return Array.from(map.values())
}
