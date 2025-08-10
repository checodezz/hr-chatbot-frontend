"use client"

import type React from "react"

import { useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Loader2, Send, Bot, User, Sparkles, Search } from "lucide-react"
import { cn } from "@/lib/utils"

type Role = "user" | "assistant"
type Candidate = {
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
type Message = {
  id: string
  role: Role
  content: string
  candidates?: Candidate[]
  trace?: {
    query: string
    sources: string[]
    rawLLM?: string
  } | null
}

const starterMessages: Message[] = [
  {
    id: "m0",
    role: "assistant",
    content:
      "Hi! I'm your HR Talent Finder. Tell me what you’re looking for (skills, industry, availability), and I’ll surface the best candidates.",
  },
]

const suggestedPrompts = [
  "find 2 developers who has worked on healthcare projects or e commerce projects",
  "Find a backend engineer familiar with fintech and AWS",
  "Looking for a data analyst with SQL and BI tools who is available this month",
]

export default function Page() {
  const [messages, setMessages] = useState<Message[]>(starterMessages)
  const [input, setInput] = useState("")
  const [pending, setPending] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })
  }, [messages])

  async function sendPrompt(prompt: string) {
    if (!prompt.trim() || pending) return
    setPending(true)
    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: prompt }
    setMessages((prev) => [...prev, userMsg])

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [...messages, userMsg].map(({ role, content }) => ({ role, content })) }),
      })
      if (!res.ok) throw new Error("Request failed")
      const data = (await res.json()) as {
        answer: string
        candidates?: Candidate[]
        trace?: Message["trace"]
      }

      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.answer,
        candidates: data.candidates ?? [],
        trace: data.trace ?? null,
      }
      await new Promise((r) => setTimeout(r, 150))
      setMessages((prev) => [...prev, assistantMsg])
    } catch (err) {
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content:
          "Sorry, something went wrong. Make sure the service at http://localhost:8000/query is running and allows requests.",
      }
      setMessages((prev) => [...prev, assistantMsg])
    } finally {
      setPending(false)
      setInput("")
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    void sendPrompt(input)
  }

  const lastTrace = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].trace) return messages[i].trace
    }
    return undefined
  }, [messages])

  return (
    <main className="min-h-[100dvh] bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        <header className="mb-6 flex flex-col gap-3 md:mb-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            {/* <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-900 text-white">
              <Sparkles className="h-5 w-5" />
            </div> */}
            <div>
              <h1 className="text-xl font-semibold md:text-2xl">HR Talent Finder</h1>
              <p className="text-sm text-neutral-500">Modern RAG chatbot for candidate search</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="rounded-full">
              Live: External RAG API
            </Badge>
          </div>
        </header>

        <div className="grid gap-6 md:grid-cols-[1fr_360px]">
          {/* Chat Panel */}
          <Card className="border-neutral-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-base font-medium">Conversation</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-0">
              <div ref={listRef} className="h-[56vh] overflow-y-auto px-4 py-4 md:h-[60vh]">
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
                  {messages.map((m) => (
                    <ChatMessage key={m.id} message={m} />
                  ))}
                </div>
              </div>

              <Separator />
              <div className="p-3">
                {/* Suggestions */}
                <div className="mb-3 hidden gap-2 md:flex md:flex-wrap">
                  {suggestedPrompts.map((p) => (
                    <Button
                      key={p}
                      variant="secondary"
                      className="h-8 rounded-full border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
                      onClick={() => void sendPrompt(p)}
                    >
                      <Search className="mr-1.5 h-4 w-4" />
                      {p}
                    </Button>
                  ))}
                </div>

                {/* Input */}
                <form onSubmit={onSubmit} className="flex items-center gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Describe the role or skills you need..."
                    aria-label="Message"
                    className="h-11 flex-1 bg-white"
                    disabled={pending}
                  />
                  <Button
                    type="submit"
                    className="h-11 gap-1.5 bg-neutral-900 text-white hover:bg-neutral-800"
                    disabled={pending || !input.trim()}
                  >
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span className="hidden sm:inline">{pending ? "Searching" : "Send"}</span>
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>

          {/* RAG Trace Panel */}
          <Card className="border-neutral-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium">RAG Trace</CardTitle>
              <p className="text-sm text-neutral-500">Details returned by your RAG service.</p>
            </CardHeader>
            <Separator />
            <CardContent className="p-0">
              {lastTrace ? (
                <div className="p-4">
                  <div className="mb-4">
                    <div className="mb-1 text-xs font-medium text-neutral-500">Query</div>
                    <p className="rounded-md bg-neutral-100 p-3 text-sm text-neutral-800">{lastTrace.query}</p>
                  </div>

                  <div className="mb-4">
                    <div className="mb-2 text-xs font-medium text-neutral-500">Sources</div>
                    <div className="flex flex-col gap-2">
                      {lastTrace.sources.length > 0 ? (
                        lastTrace.sources.map((s, idx) => (
                          <div
                            key={`${idx}-${s.slice(0, 24)}`}
                            className="rounded-md border border-neutral-200 bg-white p-2 text-xs text-neutral-800"
                          >
                            {s}
                          </div>
                        ))
                      ) : (
                        <div className="rounded-md bg-neutral-50 p-2 text-xs text-neutral-500">
                          No sources returned.
                        </div>
                      )}
                    </div>
                  </div>

                  {lastTrace.rawLLM && (
                    <Accordion type="single" collapsible className="w-full">
                      <AccordionItem value="raw">
                        <AccordionTrigger>Raw LLM Response</AccordionTrigger>
                        <AccordionContent>
                          <pre className="whitespace-pre-wrap rounded-md bg-neutral-100 p-3 text-sm text-neutral-800">
                            {lastTrace.rawLLM}
                          </pre>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  )}
                </div>
              ) : (
                <div className="p-6 text-sm text-neutral-500">Send a query to see trace details.</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}

function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === "user"

  return (
    <div className={cn("flex items-start gap-3", isUser ? "flex-row-reverse" : "flex-row")}>
      <Avatar className="h-9 w-9 border border-neutral-200">
        <AvatarFallback className={cn(isUser ? "bg-neutral-900 text-white" : "bg-neutral-100 text-neutral-700")}>
          {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>
      <div className={cn("max-w-[85%] md:max-w-[70%]")}>
        <div
          className={cn(
            "rounded-2xl px-4 py-3 text-sm leading-relaxed",
            isUser
              ? "bg-neutral-900 text-white rounded-tr-sm"
              : "bg-white text-neutral-900 border border-neutral-200 rounded-tl-sm",
          )}
        >
          <div className="whitespace-pre-wrap break-words">
            {message.content.split('\n').map((line, index) => {
              let processedLine = line;
              
              // Highlight names (full names and single capitalized names)
              processedLine = processedLine.replace(
                /\b([A-Z][a-z]+ [A-Z][a-z]+)\b/g,
                '**$1**'
              );
              processedLine = processedLine.replace(
                /\b([A-Z][a-z]{2,})\b(?!\s+(?:is|was|has|had|will|can|should|would|could|may|might))/g,
                '**$1**'
              );
              
              // Highlight experience (years, experience keywords)
              processedLine = processedLine.replace(
                /\b(\d+)\s*(years?|yrs?|months?|days?)\b/gi,
                '**$1 $2**'
              );
              processedLine = processedLine.replace(
                /\b(experience|experienced|senior|junior|lead|manager|director)\b/gi,
                '**$1**'
              );
              
              // Highlight technologies (common tech terms)
              const techTerms = [
                'javascript', 'python', 'java', 'react', 'node', 'aws', 'docker', 'kubernetes',
                'sql', 'mongodb', 'postgresql', 'redis', 'elasticsearch', 'kafka', 'rabbitmq',
                'git', 'jenkins', 'terraform', 'ansible', 'nginx', 'apache', 'linux', 'unix',
                'html', 'css', 'typescript', 'angular', 'vue', 'django', 'flask', 'spring',
                'microservices', 'api', 'rest', 'graphql', 'websocket', 'oauth', 'jwt',
                'machine learning', 'ai', 'ml', 'data science', 'analytics', 'bi', 'etl'
              ];
              
              techTerms.forEach(term => {
                const regex = new RegExp(`\\b${term}\\b`, 'gi');
                processedLine = processedLine.replace(regex, `**${term}**`);
              });
              
              // Highlight project-related terms
              processedLine = processedLine.replace(
                /\b(project|projects|built|developed|created|implemented|designed)\b/gi,
                '**$1**'
              );
              
              // Check if line starts with ** and ends with ** (markdown bold)
              if (processedLine.trim().startsWith('**') && processedLine.trim().endsWith('**')) {
                const boldText = processedLine.trim().slice(2, -2);
                return (
                  <div key={index} className="font-bold text-base mb-2 text-neutral-800">
                    {boldText}
                  </div>
                );
              }
              
              // Check if line contains **text** pattern (inline bold)
              if (processedLine.includes('**')) {
                const parts = processedLine.split(/(\*\*.*?\*\*)/g);
                return (
                  <div key={index}>
                    {parts.map((part, partIndex) => {
                      if (part.startsWith('**') && part.endsWith('**')) {
                        const boldText = part.slice(2, -2);
                        return <span key={partIndex} className="font-bold text-neutral-800 bg-neutral-100 px-1 rounded">{boldText}</span>;
                      }
                      return part;
                    })}
                  </div>
                );
              }
              
              return <div key={index}>{processedLine}</div>;
            })}
          </div>
        </div>

        {/* Candidate Cards (assistant only) */}
        {!isUser && message.candidates && message.candidates.length > 0 && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {/* {message.candidates.map((c) => (
              <CandidateCard key={`${c.id}-${c.name}`} candidate={c} />
            ))} */}
          </div>
        )}
      </div>
    </div>
  )
}

function CandidateCard({ candidate }: { candidate: Candidate }) {
  const c = candidate
  const initials = c.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <Card className="border-neutral-200">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center gap-3">
          <Avatar className="h-9 w-9 border border-neutral-200">
            <AvatarFallback className="bg-neutral-100 text-neutral-700">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <div className="font-medium">{c.name}</div>
            <div className="text-xs text-neutral-500">
              {(c.title ?? "Developer") + (c.yearsExperience ? ` • ${c.yearsExperience} yrs` : "")}
            </div>
          </div>
          <div className="ml-auto">
            {typeof c.availability === "boolean" && (
              <Badge
                className={cn("rounded-full", c.availability ? "bg-emerald-100 text-emerald-700" : "")}
                variant="secondary"
              >
                {c.availability ? "Available" : "Unavailable"}
              </Badge>
            )}
          </div>
        </div>
        {c.skills?.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {c.skills.slice(0, 6).map((s) => (
              <Badge key={s} variant="secondary" className="rounded-full bg-neutral-100 text-neutral-700">
                {s}
              </Badge>
            ))}
          </div>
        )}
        {c.industries?.length > 0 && (
          <div className="mb-2 text-xs text-neutral-500">Industries: {c.industries.join(", ")}</div>
        )}
        {c.projects?.[0] && (
          <div className="rounded-md bg-neutral-50 p-2 text-xs text-neutral-700">
            <span className="font-medium">{c.projects[0].name}:</span> {c.projects[0].description}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
