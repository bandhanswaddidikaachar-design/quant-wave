import {PUBLIC_BSKY_SERVICE} from '#/lib/constants'
import {IS_WEB} from '#/env'

export type QuantyMode = 'ask' | 'deepsearch' | 'drafter' | 'pulse'

export interface QuantyHistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface QuantyPostContext {
  uri?: string
  text: string
  authorHandle?: string
  authorDisplayName?: string
  likeCount?: number
  repostCount?: number
  replyCount?: number
}

export interface QuantyTrendItem {
  topic: string
  displayName?: string
  category?: string
  postCount?: number
  status?: string
}

export interface QuantySourceCitation {
  uri: string
  handle: string
  displayName: string
  text: string
  likeCount: number
  repostCount: number
  replyCount: number
  indexedAt?: string
}

export type QuantyEngineOrigin = 'quant-router' | 'quant-ai' | 'local-atproto'

export interface QuantyAskRequest {
  prompt: string
  mode: QuantyMode
  ownerId?: string
  postContext?: QuantyPostContext
  history?: QuantyHistoryMessage[]
  trendingTopics?: QuantyTrendItem[]
}

export interface QuantyAskResponse {
  answer: string
  origin: QuantyEngineOrigin
  provider?: string
  billingMode?: string
  citations: QuantySourceCitation[]
  suggestedWaveDraft?: string
  latencyMs: number
}

export interface QuantOsServiceHealth {
  online: boolean
  service: 'quant-router' | 'quant-ai' | 'quant-pay'
  version?: string
  latencyMs?: number
  detail?: string
}

export interface QuantOsStatus {
  checkedAt: string
  router: QuantOsServiceHealth
  ai: QuantOsServiceHealth
  pay: QuantOsServiceHealth
  modeLabel: 'QuantRouter Live' | 'QuantAI Live' | 'Local Quanty Mode'
}

export type QuantWavePlanId = 'wave-basic' | 'wave-pro' | 'wave-pro-plus'

export interface QuantWaveCheckoutRequest {
  planId: QuantWavePlanId
  emailOrHandle?: string
  billingCycle?: 'monthly' | 'annual'
}

export interface QuantWaveCheckoutResult {
  ok: boolean
  offline?: boolean
  unconfigured?: boolean
  sessionId?: string
  checkoutUrl?: string
  message: string
  planId: QuantWavePlanId
}

export interface QuantWaveColorPalette {
  bg: string
  card: string
  surface: string
  border: string
  text: string
  muted: string
  accent: string
  accentSubtle: string
  ctaBg: string
  ctaText: string
  like: string
  rewave: string
  rewaveSubtle: string
  danger: string
}

/**
 * X.com-grade True Dark / Light palette for QuantWave screens.
 * Strictly zero orange/amber tokens anywhere.
 */
export function getQuantWaveColors(isDark: boolean): QuantWaveColorPalette {
  if (isDark) {
    return {
      bg: '#000000',
      card: '#16181C',
      surface: '#202327',
      border: '#2F3336',
      text: '#E7E9EA',
      muted: '#71767B',
      accent: '#1D9BF0',
      accentSubtle: 'rgba(29, 155, 240, 0.14)',
      ctaBg: '#EFF3F4',
      ctaText: '#0F1419',
      like: '#F91880',
      rewave: '#00BA7C',
      rewaveSubtle: 'rgba(0, 186, 124, 0.14)',
      danger: '#F4212E',
    }
  }
  return {
    bg: '#FFFFFF',
    card: '#F7F9F9',
    surface: '#EFF3F4',
    border: '#EFF3F4',
    text: '#0F1419',
    muted: '#536471',
    accent: '#1D9BF0',
    accentSubtle: 'rgba(29, 155, 240, 0.12)',
    ctaBg: '#0F1419',
    ctaText: '#FFFFFF',
    like: '#F91880',
    rewave: '#00BA7C',
    rewaveSubtle: 'rgba(0, 186, 124, 0.12)',
    danger: '#F4212E',
  }
}

export function getQuantOsBaseUrls() {
  if (IS_WEB) {
    return {
      ai: '/api/quant-ai',
      router: '/api/quant-router',
      pay: '/api/quant-pay',
    }
  }
  return {
    ai: 'http://127.0.0.1:4240',
    router: 'http://127.0.0.1:4003',
    pay: 'http://127.0.0.1:4002',
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 1500,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

async function probeService(
  service: 'quant-router' | 'quant-ai' | 'quant-pay',
  url: string,
): Promise<QuantOsServiceHealth> {
  const started = Date.now()
  try {
    const res = await fetchWithTimeout(
      `${url}/health`,
      {method: 'GET', headers: {accept: 'application/json'}},
      1500,
    )
    const latencyMs = Date.now() - started
    if (!res.ok) {
      return {
        online: false,
        service,
        latencyMs,
        detail: `HTTP ${res.status}`,
      }
    }
    const data = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null
    const statusOk =
      data?.status === 'ok' || data?.ok === true || res.status === 200
    return {
      online: Boolean(statusOk && !data?.offline),
      service,
      version: typeof data?.version === 'string' ? data.version : undefined,
      latencyMs,
    }
  } catch {
    return {
      online: false,
      service,
      latencyMs: Date.now() - started,
      detail: 'offline',
    }
  }
}

export async function checkQuantOsStatus(): Promise<QuantOsStatus> {
  const urls = getQuantOsBaseUrls()
  const [router, ai, pay] = await Promise.all([
    probeService('quant-router', urls.router),
    probeService('quant-ai', urls.ai),
    probeService('quant-pay', urls.pay),
  ])

  let modeLabel: QuantOsStatus['modeLabel'] = 'Local Quanty Mode'
  if (router.online) {
    modeLabel = 'QuantRouter Live'
  } else if (ai.online) {
    modeLabel = 'QuantAI Live'
  }

  return {
    checkedAt: new Date().toISOString(),
    router,
    ai,
    pay,
    modeLabel,
  }
}

interface RawSearchPostsResponse {
  posts?: Array<{
    uri?: string
    indexedAt?: string
    likeCount?: number
    repostCount?: number
    replyCount?: number
    author?: {
      handle?: string
      displayName?: string
    }
    record?: {
      text?: string
    }
  }>
}

/**
 * Searches real live posts on the open ATProto network via Public AppView.
 */
export async function searchLiveAtProtoWaves(
  query: string,
  limit = 6,
  sort: 'top' | 'latest' = 'top',
): Promise<QuantySourceCitation[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  try {
    const endpoint = `${PUBLIC_BSKY_SERVICE}/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(
      trimmed,
    )}&limit=${encodeURIComponent(String(limit))}&sort=${sort}`
    const res = await fetchWithTimeout(
      endpoint,
      {method: 'GET', headers: {accept: 'application/json'}},
      5000,
    )
    if (!res.ok) return []
    const payload = (await res.json()) as RawSearchPostsResponse
    const posts = Array.isArray(payload.posts) ? payload.posts : []
    return posts
      .filter(p => typeof p.uri === 'string' && typeof p.record?.text === 'string')
      .map(p => ({
        uri: p.uri as string,
        handle: p.author?.handle || 'unknown.bsky.social',
        displayName:
          p.author?.displayName || p.author?.handle || 'ATProto Creator',
        text: (p.record?.text || '').trim(),
        likeCount: Number(p.likeCount || 0),
        repostCount: Number(p.repostCount || 0),
        replyCount: Number(p.replyCount || 0),
        indexedAt: p.indexedAt,
      }))
  } catch {
    return []
  }
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'with',
  'this',
  'from',
  'what',
  'about',
  'into',
  'have',
  'your',
  'will',
  'just',
  'like',
  'more',
  'when',
  'they',
  'them',
  'were',
  'been',
  'than',
  'then',
  'some',
  'could',
  'would',
  'should',
  'explain',
  'summarize',
  'summary',
  'fact',
  'check',
  'factcheck',
  'draft',
  'write',
  'wave',
  'post',
  'thread',
  'quanty',
  'please',
  'tell',
  'give',
  'happening',
  'today',
  'live',
  'analyze',
])

function extractSearchKeywords(input: string): string {
  const hashtags = input.match(/#[a-zA-Z0-9_]+/g) || []
  const cleaned = input
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-zA-Z0-9#@\s-]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase()))

  const unique: string[] = []
  for (const token of [...hashtags, ...cleaned]) {
    const key = token.toLowerCase()
    if (!unique.some(u => u.toLowerCase() === key)) {
      unique.push(token)
    }
    if (unique.length >= 4) break
  }
  return unique.join(' ') || input.trim().slice(0, 64)
}

function scoreSentiment(texts: string[]): {
  label: string
  positive: number
  critical: number
  neutral: number
} {
  const positiveWords = [
    'great',
    'love',
    'launch',
    'awesome',
    'win',
    'shipped',
    'amazing',
    'fast',
    'bullish',
    'exciting',
    'milestone',
    'breakthrough',
    'clean',
    'solid',
    'growth',
  ]
  const criticalWords = [
    'broken',
    'fail',
    'crash',
    'scam',
    'false',
    'fake',
    'issue',
    'concern',
    'risk',
    'delay',
    'down',
    'warning',
    'bug',
    'problem',
    'lawsuit',
  ]
  let positive = 0
  let critical = 0
  let neutral = 0
  for (const t of texts) {
    const low = t.toLowerCase()
    const posHits = positiveWords.filter(w => low.includes(w)).length
    const negHits = criticalWords.filter(w => low.includes(w)).length
    if (posHits > negHits) positive += 1
    else if (negHits > posHits) critical += 1
    else neutral += 1
  }
  let label = 'Balanced / Analytical'
  if (positive > critical + 1) label = 'Constructive / Optimistic'
  else if (critical > positive + 1) label = 'Skeptical / High Scrutiny'
  return {label, positive, critical, neutral}
}

function buildSystemPrompt(req: QuantyAskRequest): string {
  const modeDirectives: Record<QuantyMode, string> = {
    ask: 'You are Quanty, the real-time AI intelligence built into QuantWave (an open ATProto social network). Answer concisely, accurately, and directly in crisp markdown.',
    deepsearch:
      'You are Quanty DeepSearch & Fact-Checker inside QuantWave. Break down verifiable claims, note what live ATProto sources corroborate or challenge, and flag uncertainty transparently.',
    drafter:
      'You are Quanty Wave Drafter. Craft high-signal, punchy Waves (<=280 chars for the hook) plus an optional 3-part thread structure. Avoid cringe cliches.',
    pulse:
      'You are Quanty Pulse. Synthesize live trending topics and open ATProto network conversations into a sharp real-time briefing.',
  }
  const parts = [modeDirectives[req.mode]]
  if (req.postContext?.text) {
    parts.push(
      `Focused Wave Context (@${req.postContext.authorHandle || 'creator'}): "${req.postContext.text}"`,
    )
  }
  if (req.trendingTopics && req.trendingTopics.length > 0) {
    const trendList = req.trendingTopics
      .slice(0, 8)
      .map(
        t =>
          `${t.displayName || t.topic}${t.category ? ` [${t.category}]` : ''}${
            t.postCount ? ` (${t.postCount} posts)` : ''
          }`,
      )
      .join('; ')
    parts.push(`Live Trending Pulse: ${trendList}`)
  }
  return parts.join('\n\n')
}

function extractChatContent(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>
  const directChoices = obj.choices
  if (Array.isArray(directChoices) && directChoices.length > 0) {
    const msg = (directChoices[0] as Record<string, unknown>)?.message as
      | Record<string, unknown>
      | undefined
    if (typeof msg?.content === 'string' && msg.content.trim().length > 0) {
      return msg.content.trim()
    }
  }
  const completion = obj.completion as Record<string, unknown> | undefined
  if (completion && Array.isArray(completion.choices) && completion.choices.length > 0) {
    const msg = (completion.choices[0] as Record<string, unknown>)?.message as
      | Record<string, unknown>
      | undefined
    if (typeof msg?.content === 'string' && msg.content.trim().length > 0) {
      return msg.content.trim()
    }
  }
  if (typeof obj.content === 'string' && obj.content.trim().length > 0) {
    return obj.content.trim()
  }
  if (typeof obj.reply === 'string' && obj.reply.trim().length > 0) {
    return obj.reply.trim()
  }
  return null
}

function synthesizeDraftFromContext(
  prompt: string,
  postContext?: QuantyPostContext,
  citations: QuantySourceCitation[] = [],
): string {
  if (postContext?.text) {
    const author = postContext.authorHandle ? `@${postContext.authorHandle}` : 'this thread'
    const core = postContext.text.replace(/\s+/g, ' ').trim().slice(0, 145)
    return `Signal check on ${author}: "${core}${postContext.text.length > 145 ? '...' : ''}"\n\nKey takeaway: open-protocol distribution beats walled gardens when creators own their audience & data. What is your read?`
  }
  const topic = prompt
    .replace(/^(draft|write|create|compose)\s+(a\s+)?(wave|post|thread)\s*(about|on)?\s*/i, '')
    .trim()
  const cleanTopic = topic || 'the open social web'
  const topTag =
    citations
      .flatMap(c => c.text.match(/#[a-zA-Z0-9_]+/g) || [])
      .find(Boolean) || '#QuantWave'
  const draft = `Unpopular opinion on ${cleanTopic}:\n\nMost people focus on short-term hype while the real shift happens in open protocols, creator ownership, and real-time intelligence.\n\nWatch who ships consistently over the next 90 days. ${topTag}`
  return draft.slice(0, 295)
}

function buildLocalGroundedResponse(
  req: QuantyAskRequest,
  citations: QuantySourceCitation[],
): {answer: string; suggestedWaveDraft?: string} {
  const {prompt, mode, postContext, trendingTopics = []} = req
  const totalLikes = citations.reduce((acc, c) => acc + c.likeCount, 0)
  const totalRewaves = citations.reduce((acc, c) => acc + c.repostCount, 0)
  const totalReplies = citations.reduce((acc, c) => acc + c.replyCount, 0)
  const sentiment = scoreSentiment([
    ...(postContext?.text ? [postContext.text] : []),
    ...citations.map(c => c.text),
  ])

  if (mode === 'drafter') {
    const hookDraft = synthesizeDraftFromContext(prompt, postContext, citations)
    const topicClean =
      prompt
        .replace(/^(draft|write|create|compose)\s+(a\s+)?(wave|post|thread)\s*(about|on)?\s*/i, '')
        .trim() || postContext?.text.slice(0, 72) || 'your topic'
    const lines = [
      `### Ready-to-Send Wave Draft`,
      '',
      hookDraft,
      '',
      `### 3-Part Thread Blueprint (${topicClean.slice(0, 60)})`,
      `1. **Hook**: Lead with a concrete observation or data point in under 220 characters so readers pause mid-scroll.`,
      `2. **Proof**: Cite a real live signal${
        citations[0]
          ? ` (e.g. @${citations[0].handle}'s wave with ${citations[0].likeCount} likes)`
          : ' or link primary data directly'
      }.`,
      `3. **Closer**: End with a sharp question to invite high-signal replies and rewaves.`,
    ]
    if (citations.length > 0) {
      lines.push(
        '',
        `**Live Network Context**: Found ${citations.length} active Waves (${totalLikes.toLocaleString()} likes, ${totalRewaves.toLocaleString()} rewaves). Overall tone: ${sentiment.label}.`,
      )
    }
    return {answer: lines.join('\n'), suggestedWaveDraft: hookDraft}
  }

  if (mode === 'pulse') {
    const lines: string[] = ['### Live QuantWave Pulse Briefing', '']
    if (trendingTopics.length > 0) {
      lines.push('**Top Live Trends Right Now:**')
      trendingTopics.slice(0, 6).forEach((t, idx) => {
        const name = t.displayName || t.topic
        const meta = [
          t.category ? t.category : null,
          t.postCount ? `${t.postCount.toLocaleString()} waves` : null,
          t.status ? t.status : null,
        ]
          .filter(Boolean)
          .join(' · ')
        lines.push(`${idx + 1}. **${name}**${meta ? ` — ${meta}` : ''}`)
      })
      lines.push('')
    }
    if (citations.length > 0) {
      lines.push(
        `**Live ATProto Conversation Velocity** (${citations.length} top waves scanned):`,
        `- Engagement snapshot: **${totalLikes.toLocaleString()}** likes · **${totalRewaves.toLocaleString()}** rewaves · **${totalReplies.toLocaleString()}** replies`,
        `- Community sentiment: **${sentiment.label}** (${sentiment.positive} constructive / ${sentiment.critical} critical / ${sentiment.neutral} neutral)`,
        '',
        '**Leading Voices:**',
      )
      citations.slice(0, 3).forEach(c => {
        const snippet = c.text.replace(/\s+/g, ' ').slice(0, 150)
        lines.push(
          `- **@${c.handle}**: "${snippet}${c.text.length > 150 ? '...' : ''}" (${c.likeCount} likes)`,
        )
      })
    } else if (trendingTopics.length === 0) {
      lines.push(
        'No live trend signals were returned for this query right now. Try entering a specific topic, ticker, or hashtag to pull real-time ATProto posts.',
      )
    }
    const pulseDraft =
      trendingTopics.length > 0
        ? `Live Pulse on QuantWave right now: ${trendingTopics
            .slice(0, 3)
            .map(t => t.displayName || t.topic)
            .join(', ')}. Which story is actually moving the needle today?`
        : undefined
    return {answer: lines.join('\n'), suggestedWaveDraft: pulseDraft}
  }

  if (mode === 'deepsearch' || postContext) {
    const targetText = postContext?.text || prompt
    const urls = targetText.match(/https?:\/\/[^\s]+/g) || []
    const mentions = targetText.match(/@[a-zA-Z0-9._-]+/g) || []
    const tags = targetText.match(/#[a-zA-Z0-9_]+/g) || []
    const numbers = targetText.match(/\b\d+(?:[.,]\d+)?%?\b/g) || []

    const lines: string[] = [
      postContext
        ? `### Quanty Analysis — @${postContext.authorHandle || 'wave'}`
        : `### Quanty DeepSearch & Fact-Check`,
      '',
    ]

    if (postContext) {
      lines.push(
        `**Claim / Wave Under Review:** "${postContext.text.replace(/\s+/g, ' ').slice(0, 260)}${
          postContext.text.length > 260 ? '...' : ''
        }"`,
        '',
      )
    }

    lines.push('**Verification & Signal Breakdown:**')
    lines.push(
      `- **Quantitative figures detected**: ${
        numbers.length > 0
          ? numbers.slice(0, 6).join(', ') + ' (verify primary source & timeframe)'
          : 'None — qualitative / opinion framing'
      }`,
    )
    lines.push(
      `- **Primary links attached**: ${
        urls.length > 0 ? urls.join(', ') : 'No external link attached — check original reporting'
      }`,
    )
    if (tags.length > 0 || mentions.length > 0) {
      lines.push(
        `- **Entities referenced**: ${[...mentions, ...tags].slice(0, 6).join(' ')}`,
      )
    }
    lines.push(
      `- **Live ATProto cross-check**: Scanned **${citations.length}** related live waves (${totalLikes.toLocaleString()} likes, ${totalRewaves.toLocaleString()} rewaves). Sentiment skews **${sentiment.label}**.`,
    )

    if (citations.length > 0) {
      lines.push('', '**Corroborating & Related Live Waves:**')
      citations.slice(0, 3).forEach(c => {
        const snippet = c.text.replace(/\s+/g, ' ').slice(0, 140)
        lines.push(
          `- **@${c.handle}** (${c.likeCount} likes, ${c.repostCount} rewaves): "${snippet}${
            c.text.length > 140 ? '...' : ''
          }"`,
        )
      })
    }

    lines.push(
      '',
      '*Tip: Start local QuantRouter (`:4003`) with any BYO provider key (OpenAI, Anthropic, Gemini, Groq, Ollama) to layer full LLM synthesis on top of this live ATProto retrieval.*',
    )

    return {
      answer: lines.join('\n'),
      suggestedWaveDraft: synthesizeDraftFromContext(prompt, postContext, citations),
    }
  }

  // Default 'ask' mode grounded in live ATProto search results
  const lines: string[] = [`### Quanty Live Signal — "${prompt.trim()}"`, '']
  if (citations.length > 0) {
    lines.push(
      `Analyzed **${citations.length}** live Waves on the open ATProto network (**${totalLikes.toLocaleString()}** likes · **${totalRewaves.toLocaleString()}** rewaves · **${totalReplies.toLocaleString()}** replies).`,
      `Current conversation tone: **${sentiment.label}**.`,
      '',
      '**Top Live Perspectives:**',
    )
    citations.slice(0, 4).forEach(c => {
      const snippet = c.text.replace(/\s+/g, ' ').slice(0, 165)
      lines.push(
        `- **@${c.handle}**: "${snippet}${c.text.length > 165 ? '...' : ''}" _(${c.likeCount} likes · ${c.repostCount} rewaves)_`,
      )
    })
  } else {
    lines.push(
      `No matching live ATProto Waves returned for "${prompt.trim()}". Try broader keywords, a hashtag, or switch to **Wave Drafter** to compose directly.`,
    )
  }
  lines.push(
    '',
    '_Running in Local ATProto-Grounded Mode. Connect QuantRouter (:4003) or QuantAI (:4240) for full multi-model LLM reasoning._',
  )
  return {
    answer: lines.join('\n'),
    suggestedWaveDraft: synthesizeDraftFromContext(prompt, postContext, citations),
  }
}

export async function askQuanty(
  req: QuantyAskRequest,
): Promise<QuantyAskResponse> {
  const started = Date.now()
  const urls = getQuantOsBaseUrls()
  const ownerId = req.ownerId || 'quantwave-guest'

  // Determine live ATProto search query for real-time grounding
  let searchQuery = ''
  if (req.postContext?.text) {
    searchQuery = extractSearchKeywords(req.postContext.text)
  } else if (req.mode === 'pulse' && req.trendingTopics && req.trendingTopics.length > 0) {
    searchQuery = req.trendingTopics[0].displayName || req.trendingTopics[0].topic
  } else {
    searchQuery = extractSearchKeywords(req.prompt)
  }

  const citationsPromise = searchQuery
    ? searchLiveAtProtoWaves(searchQuery, 6, 'top').then(async results => {
        if (results.length > 0) return results
        return searchLiveAtProtoWaves(searchQuery, 6, 'latest')
      })
    : Promise.resolve<QuantySourceCitation[]>([])

  const systemPrompt = buildSystemPrompt(req)
  const recentHistory = (req.history || []).slice(-6)
  const messages = [
    {role: 'system' as const, content: systemPrompt},
    ...recentHistory,
    {role: 'user' as const, content: req.prompt},
  ]

  // 1. Try QuantRouter (:4003) OpenAI-compatible completions endpoint
  try {
    const res = await fetchWithTimeout(
      `${urls.router}/v1/chat/completions`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-quant-owner-id': ownerId,
        },
        body: JSON.stringify({
          model: 'quant/auto',
          ownerId,
          messages,
          temperature: req.mode === 'drafter' ? 0.7 : 0.3,
          max_tokens: 700,
        }),
      },
      4500,
    )
    if (res.ok) {
      const data = await res.json().catch(() => null)
      const content = extractChatContent(data)
      if (content) {
        const citations = await citationsPromise
        return {
          answer: content,
          origin: 'quant-router',
          provider: res.headers.get('x-quant-provider') || undefined,
          billingMode: res.headers.get('x-quant-billing-mode') || undefined,
          citations,
          suggestedWaveDraft:
            req.mode === 'drafter' ? content.slice(0, 295) : undefined,
          latencyMs: Date.now() - started,
        }
      }
    }
  } catch {
    // Fall through cleanly to QuantAI
  }

  // 2. Try QuantAI (:4240) /v1/agent/reason bridge
  try {
    const res = await fetchWithTimeout(
      `${urls.ai}/v1/agent/reason`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-quant-owner-id': ownerId,
        },
        body: JSON.stringify({
          ownerId,
          messages,
          includeMemoryContext: true,
          includeSkillContext: true,
        }),
      },
      4500,
    )
    if (res.ok) {
      const data = await res.json().catch(() => null)
      const content = extractChatContent(data)
      if (content) {
        const citations = await citationsPromise
        return {
          answer: content,
          origin: 'quant-ai',
          citations,
          suggestedWaveDraft:
            req.mode === 'drafter' ? content.slice(0, 295) : undefined,
          latencyMs: Date.now() - started,
        }
      }
    }
  } catch {
    // Fall through cleanly to Live ATProto-Grounded Quanty Engine
  }

  // 3. Live ATProto-Grounded Quanty Engine (works everywhere, zero fake data)
  const citations = await citationsPromise
  const local = buildLocalGroundedResponse(req, citations)
  return {
    answer: local.answer,
    origin: 'local-atproto',
    citations,
    suggestedWaveDraft: local.suggestedWaveDraft,
    latencyMs: Date.now() - started,
  }
}

const PLAN_PRICING: Record<
  QuantWavePlanId,
  {label: string; monthlyMinor: number; annualMinor: number; credits: number}
> = {
  'wave-basic': {
    label: 'Wave Basic',
    monthlyMinor: 300,
    annualMinor: 3000,
    credits: 500,
  },
  'wave-pro': {
    label: 'Wave Pro',
    monthlyMinor: 800,
    annualMinor: 8000,
    credits: 2000,
  },
  'wave-pro-plus': {
    label: 'Wave Pro+',
    monthlyMinor: 1600,
    annualMinor: 16000,
    credits: 6000,
  },
}

export async function createQuantWaveProCheckout(
  req: QuantWaveCheckoutRequest,
): Promise<QuantWaveCheckoutResult> {
  const urls = getQuantOsBaseUrls()
  const plan = PLAN_PRICING[req.planId]
  const cycle = req.billingCycle || 'monthly'
  const amountMinor =
    cycle === 'annual' ? plan.annualMinor : plan.monthlyMinor
  const ownerId = (req.emailOrHandle || 'quantwave-member').trim()
  const returnUrl =
    IS_WEB && typeof window !== 'undefined'
      ? `${window.location.origin}/pro?checkout=complete&plan=${req.planId}`
      : 'https://quantwave.in/pro'

  try {
    const res = await fetchWithTimeout(
      `${urls.pay}/v1/checkout/session`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          ownerId,
          amountMinor,
          currency: 'USD',
          credits: plan.credits,
          idempotencyKey: `qw_${req.planId}_${cycle}_${Date.now()}`,
          returnUrl,
          description: `QuantWave ${plan.label} (${cycle})`,
          metadata: {
            product: 'quant-wave',
            planId: req.planId,
            billingCycle: cycle,
          },
        }),
      },
      4500,
    )

    const payload = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null

    if (res.status === 503 && payload?.offline) {
      return {
        ok: false,
        offline: true,
        planId: req.planId,
        message:
          'QuantPay (:4002) is offline locally. Start QuantOS services via `node quant-platform/infra/start-local-os.mjs` to launch live sovereign checkout.',
      }
    }

    const errObj = payload?.error as Record<string, unknown> | undefined
    if (!res.ok) {
      const code = typeof errObj?.code === 'string' ? errObj.code : ''
      if (code === 'PROVIDER_NOT_CONFIGURED') {
        return {
          ok: false,
          unconfigured: true,
          planId: req.planId,
          message:
            'QuantPay (:4002) is live and verified, with Hyperswitch checkout in fail-closed sandbox mode. Set HYPERSWITCH_API_KEY in QuantPay to process live payments.',
        }
      }
      return {
        ok: false,
        planId: req.planId,
        message:
          (typeof errObj?.message === 'string' && errObj.message) ||
          `QuantPay checkout returned HTTP ${res.status}.`,
      }
    }

    const session = payload?.session as Record<string, unknown> | undefined
    return {
      ok: true,
      planId: req.planId,
      sessionId: typeof session?.id === 'string' ? session.id : undefined,
      checkoutUrl:
        typeof session?.checkoutUrl === 'string'
          ? session.checkoutUrl
          : typeof session?.url === 'string'
            ? session.url
            : undefined,
      message: `Checkout session created for ${plan.label} via QuantPay.`,
    }
  } catch {
    return {
      ok: false,
      offline: true,
      planId: req.planId,
      message:
        'Could not reach QuantPay (:4002). Start QuantOS services via `node quant-platform/infra/start-local-os.mjs` and retry.',
    }
  }
}
