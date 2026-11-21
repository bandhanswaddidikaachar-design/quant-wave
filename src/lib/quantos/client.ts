import {PUBLIC_BSKY_SERVICE} from '#/lib/constants'
import {IS_WEB} from '#/env'

export type QuantyMode = 'ask' | 'deepsearch' | 'drafter' | 'pulse'

export type QuantyByoProvider =
  | 'gemini'
  | 'openai'
  | 'groq'
  | 'openrouter'
  | 'local-router'

export interface QuantyByoConfig {
  provider: QuantyByoProvider
  apiKey: string
  model: string
  enabled: boolean
}

export interface QuantyByoProviderMeta {
  id: QuantyByoProvider
  label: string
  shortLabel: string
  defaultModel: string
  models: string[]
  placeholder: string
  note: string
  requiresKey: boolean
}

export const QUANTY_BYO_STORAGE_KEY = 'quantwave_quanty_byo_v1'

export const QUANTY_BYO_PROVIDERS: QuantyByoProviderMeta[] = [
  {
    id: 'gemini',
    label: 'Google Gemini',
    shortLabel: 'Gemini',
    defaultModel: 'gemini-2.0-flash',
    models: ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-pro'],
    placeholder: 'AIzaSy...',
    note: 'Calls Google Generative Language API directly from your browser.',
    requiresKey: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    shortLabel: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
    placeholder: 'sk-proj-...',
    note: 'Calls api.openai.com/v1/chat/completions with your own key.',
    requiresKey: true,
  },
  {
    id: 'groq',
    label: 'Groq (Fast)',
    shortLabel: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'mixtral-8x7b-32768',
    ],
    placeholder: 'gsk_...',
    note: 'Sub-second Llama & Mixtral inference via api.groq.com.',
    requiresKey: true,
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    shortLabel: 'OpenRouter',
    defaultModel: 'anthropic/claude-3.5-sonnet',
    models: [
      'anthropic/claude-3.5-sonnet',
      'google/gemini-2.0-flash-001',
      'openai/gpt-4o-mini',
      'meta-llama/llama-3.3-70b-instruct',
    ],
    placeholder: 'sk-or-v1-...',
    note: 'Access Claude, GPT, Gemini, and open models via one OmniRoute key.',
    requiresKey: true,
  },
  {
    id: 'local-router',
    label: 'Local QuantRouter (:4003)',
    shortLabel: 'QuantRouter',
    defaultModel: 'quant/auto',
    models: ['quant/auto'],
    placeholder: 'No browser key required (uses local QuantRouter :4003)',
    note: 'Routes through your sovereign local QuantRouter gateway on port 4003.',
    requiresKey: false,
  },
]

const DEFAULT_BYO_CONFIG: QuantyByoConfig = {
  provider: 'local-router',
  apiKey: '',
  model: 'quant/auto',
  enabled: false,
}

export function getByoProviderMeta(
  provider: QuantyByoProvider,
): QuantyByoProviderMeta {
  return (
    QUANTY_BYO_PROVIDERS.find(p => p.id === provider) ||
    QUANTY_BYO_PROVIDERS[QUANTY_BYO_PROVIDERS.length - 1]
  )
}

export function getQuantyByoConfig(): QuantyByoConfig {
  if (!IS_WEB || typeof window === 'undefined') {
    return {...DEFAULT_BYO_CONFIG}
  }
  try {
    const raw = window.localStorage.getItem(QUANTY_BYO_STORAGE_KEY)
    if (!raw) return {...DEFAULT_BYO_CONFIG}
    const parsed = JSON.parse(raw) as Partial<QuantyByoConfig> | null
    if (!parsed || typeof parsed !== 'object') return {...DEFAULT_BYO_CONFIG}
    const validProvider = QUANTY_BYO_PROVIDERS.some(
      p => p.id === parsed.provider,
    )
      ? (parsed.provider as QuantyByoProvider)
      : 'local-router'
    const meta = getByoProviderMeta(validProvider)
    return {
      provider: validProvider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model.trim()
          : meta.defaultModel,
      enabled: Boolean(parsed.enabled),
    }
  } catch {
    return {...DEFAULT_BYO_CONFIG}
  }
}

export function saveQuantyByoConfig(config: QuantyByoConfig): QuantyByoConfig {
  const meta = getByoProviderMeta(config.provider)
  const sanitized: QuantyByoConfig = {
    provider: meta.id,
    apiKey: config.apiKey.trim(),
    model: config.model.trim() || meta.defaultModel,
    enabled: meta.requiresKey ? Boolean(config.enabled && config.apiKey.trim()) : false,
  }
  if (IS_WEB && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        QUANTY_BYO_STORAGE_KEY,
        JSON.stringify(sanitized),
      )
    } catch {
      // Ignore private-mode storage restrictions
    }
  }
  return sanitized
}

export function clearQuantyByoConfig(): QuantyByoConfig {
  if (IS_WEB && typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(QUANTY_BYO_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }
  return {...DEFAULT_BYO_CONFIG}
}

export function hasActiveByoKey(config?: QuantyByoConfig): boolean {
  const active = config ?? getQuantyByoConfig()
  return Boolean(
    active.enabled &&
      active.provider !== 'local-router' &&
      active.apiKey.trim().length > 4,
  )
}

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
  description?: string
  link?: string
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
  externalUrl?: string
  externalDomain?: string
  externalTitle?: string
  isVerified?: boolean
}

export type QuantyEngineOrigin =
  | 'quant-router'
  | 'quant-ai'
  | 'byo-llm'
  | 'local-atproto'

export interface QuantyAskRequest {
  prompt: string
  mode: QuantyMode
  ownerId?: string
  postContext?: QuantyPostContext
  history?: QuantyHistoryMessage[]
  trendingTopics?: QuantyTrendItem[]
  feedUri?: string
}

export interface QuantyAskResponse {
  answer: string
  origin: QuantyEngineOrigin
  provider?: string
  billingMode?: string
  citations: QuantySourceCitation[]
  suggestedWaveDraft?: string
  byoWarning?: string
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
  byoActive?: boolean
  byoProviderLabel?: string
  modeLabel:
    | 'QuantRouter Live'
    | 'BYO LLM Connected'
    | 'QuantAI Live'
    | 'ATProto Live Grounded'
}

export interface LiveNetworkBriefingStory {
  id: string
  headline: string
  description?: string
  category?: string
  postCount?: number
  status?: string
  feedUri?: string
  topWave?: QuantySourceCitation
  waveCount: number
  totalEngagement: number
  summary: string
  prompt: string
}

export interface LiveNetworkBriefing {
  generatedAt: string
  headline: string
  overview: string
  stories: LiveNetworkBriefingStory[]
  topWaves: QuantySourceCitation[]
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

  const byoConfig = getQuantyByoConfig()
  const byoActive = hasActiveByoKey(byoConfig)
  const byoMeta = getByoProviderMeta(byoConfig.provider)

  let modeLabel: QuantOsStatus['modeLabel'] = 'ATProto Live Grounded'
  if (byoActive) {
    modeLabel = 'BYO LLM Connected'
  } else if (router.online) {
    modeLabel = 'QuantRouter Live'
  } else if (ai.online) {
    modeLabel = 'QuantAI Live'
  }

  return {
    checkedAt: new Date().toISOString(),
    router,
    ai,
    pay,
    byoActive,
    byoProviderLabel: byoActive
      ? `${byoMeta.shortLabel} · ${byoConfig.model}`
      : undefined,
    modeLabel,
  }
}

interface RawSearchPostEmbed {
  $type?: string
  external?: {
    uri?: string
    title?: string
    description?: string
  }
  media?: {
    external?: {
      uri?: string
      title?: string
      description?: string
    }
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
      verification?: {
        verifiedStatus?: string
      }
    }
    record?: {
      text?: string
    }
    embed?: RawSearchPostEmbed
  }>
}

interface RawTrendsResponse {
  trends?: Array<{
    topic?: string
    displayName?: string
    description?: string
    link?: string
    category?: string
    postCount?: number
    status?: string
  }>
}

interface RawFeedResponse {
  feed?: Array<{
    post?: NonNullable<RawSearchPostsResponse['posts']>[number]
  }>
}

interface RawThreadNode {
  post?: NonNullable<RawSearchPostsResponse['posts']>[number]
  parent?: RawThreadNode
  replies?: RawThreadNode[]
}

interface RawPostThreadResponse {
  thread?: RawThreadNode
}

const PUBLIC_DISCOVER_FEED_URI =
  'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot'

export function trendLinkToFeedUri(link?: string): string | undefined {
  if (!link) return undefined
  const match = link.match(/^\/profile\/([^/]+)\/feed\/([^/?#]+)/i)
  if (!match) return undefined
  return `at://${match[1]}/app.bsky.feed.generator/${match[2]}`
}

function extractDomainFromUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  try {
    const parsed = new URL(rawUrl)
    return parsed.hostname.replace(/^www\./i, '').toLowerCase()
  } catch {
    return undefined
  }
}

function mapRawPostToCitation(
  p: NonNullable<RawSearchPostsResponse['posts']>[number],
): QuantySourceCitation | null {
  if (typeof p.uri !== 'string' || typeof p.record?.text !== 'string') {
    return null
  }
  const ext = p.embed?.external || p.embed?.media?.external
  const inlineUrl = p.record.text.match(/https?:\/\/[^\s)]+/i)?.[0]
  const externalUrl = ext?.uri || inlineUrl
  const externalDomain = extractDomainFromUrl(externalUrl)
  const textClean = p.record.text.trim()
  const titleClean = ext?.title?.trim()
  const combinedText =
    textClean || (titleClean ? `[Link] ${titleClean}` : '')
  if (!combinedText) return null

  return {
    uri: p.uri,
    handle: p.author?.handle || 'unknown.bsky.social',
    displayName:
      p.author?.displayName || p.author?.handle || 'ATProto Creator',
    text: combinedText,
    likeCount: Number(p.likeCount || 0),
    repostCount: Number(p.repostCount || 0),
    replyCount: Number(p.replyCount || 0),
    indexedAt: p.indexedAt,
    externalUrl,
    externalDomain,
    externalTitle: titleClean,
    isVerified: p.author?.verification?.verifiedStatus === 'valid',
  }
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
    const searchOrigin =
      IS_WEB && typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : PUBLIC_BSKY_SERVICE
    const endpoint = `${searchOrigin}/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(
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
      .map(mapRawPostToCitation)
      .filter((c): c is QuantySourceCitation => Boolean(c))
  } catch {
    return []
  }
}

async function searchLiveAtProtoWavesDual(
  query: string,
  limit = 8,
): Promise<QuantySourceCitation[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const perBucket = Math.max(4, Math.ceil(limit * 0.75))
  const [topResults, latestResults] = await Promise.all([
    searchLiveAtProtoWaves(trimmed, perBucket, 'top'),
    searchLiveAtProtoWaves(trimmed, perBucket, 'latest'),
  ])

  const seen = new Set<string>()
  const merged: QuantySourceCitation[] = []

  // Interleave top signals first, then add fresh latest perspectives
  for (const item of [...topResults, ...latestResults]) {
    if (seen.has(item.uri)) continue
    seen.add(item.uri)
    merged.push(item)
    if (merged.length >= limit) break
  }

  return merged
}

export async function fetchPublicAtProtoTrends(
  limit = 8,
): Promise<QuantyTrendItem[]> {
  try {
    const endpoint = `${PUBLIC_BSKY_SERVICE}/xrpc/app.bsky.unspecced.getTrends?limit=${encodeURIComponent(
      String(limit),
    )}`
    const res = await fetchWithTimeout(
      endpoint,
      {method: 'GET', headers: {accept: 'application/json'}},
      4500,
    )
    if (!res.ok) return []
    const payload = (await res.json()) as RawTrendsResponse
    const trends = Array.isArray(payload.trends) ? payload.trends : []
    return trends
      .filter(t => typeof t.topic === 'string' && t.topic.trim().length > 0)
      .map(t => ({
        topic: t.topic as string,
        displayName: t.displayName || t.topic,
        description: t.description?.trim() || undefined,
        link: t.link?.trim() || undefined,
        category: t.category,
        postCount: t.postCount,
        status: t.status,
      }))
      .slice(0, limit)
  } catch {
    return []
  }
}

async function fetchAtProtoFeedWaves(
  feedUri: string,
  limit = 8,
): Promise<QuantySourceCitation[]> {
  if (!feedUri) return []
  try {
    const endpoint = `${PUBLIC_BSKY_SERVICE}/xrpc/app.bsky.feed.getFeed?feed=${encodeURIComponent(
      feedUri,
    )}&limit=${encodeURIComponent(String(limit))}`
    const res = await fetchWithTimeout(
      endpoint,
      {method: 'GET', headers: {accept: 'application/json'}},
      5000,
    )
    if (!res.ok) return []
    const payload = (await res.json()) as RawFeedResponse
    const items = Array.isArray(payload.feed) ? payload.feed : []
    const seen = new Set<string>()
    const mapped: QuantySourceCitation[] = []
    for (const entry of items) {
      if (!entry?.post) continue
      const cite = mapRawPostToCitation(entry.post)
      if (!cite || seen.has(cite.uri)) continue
      seen.add(cite.uri)
      mapped.push(cite)
      if (mapped.length >= limit) break
    }
    return mapped
  } catch {
    return []
  }
}

async function fetchAuthorRecentWaves(
  actor: string,
  limit = 5,
  excludeUri?: string,
): Promise<QuantySourceCitation[]> {
  if (!actor) return []
  try {
    const endpoint = `${PUBLIC_BSKY_SERVICE}/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(
      actor,
    )}&limit=${encodeURIComponent(String(limit + 2))}`
    const res = await fetchWithTimeout(
      endpoint,
      {method: 'GET', headers: {accept: 'application/json'}},
      4500,
    )
    if (!res.ok) return []
    const payload = (await res.json()) as RawFeedResponse
    const items = Array.isArray(payload.feed) ? payload.feed : []
    const seen = new Set<string>()
    const mapped: QuantySourceCitation[] = []
    for (const entry of items) {
      if (!entry?.post) continue
      const cite = mapRawPostToCitation(entry.post)
      if (!cite || cite.uri === excludeUri || seen.has(cite.uri)) continue
      seen.add(cite.uri)
      mapped.push(cite)
      if (mapped.length >= limit) break
    }
    return mapped
  } catch {
    return []
  }
}

async function fetchPostThreadAndQuotes(
  postUri: string,
  authorHandle?: string,
): Promise<QuantySourceCitation[]> {
  if (!postUri) return []
  const collected: QuantySourceCitation[] = []
  const seen = new Set<string>([postUri])

  const pushUnique = (cite: QuantySourceCitation | null) => {
    if (!cite || seen.has(cite.uri)) return
    seen.add(cite.uri)
    collected.push(cite)
  }

  const [threadRes, quotesRes] = await Promise.all([
    fetchWithTimeout(
      `${PUBLIC_BSKY_SERVICE}/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(
        postUri,
      )}&depth=3&parentHeight=2`,
      {method: 'GET', headers: {accept: 'application/json'}},
      4500,
    ).catch(() => null),
    fetchWithTimeout(
      `${PUBLIC_BSKY_SERVICE}/xrpc/app.bsky.feed.getQuotes?uri=${encodeURIComponent(
        postUri,
      )}&limit=6`,
      {method: 'GET', headers: {accept: 'application/json'}},
      4500,
    ).catch(() => null),
  ])

  if (threadRes?.ok) {
    const data = (await threadRes.json().catch(() => null)) as
      | RawPostThreadResponse
      | null
    const root = data?.thread
    if (root?.parent?.post) {
      pushUnique(mapRawPostToCitation(root.parent.post))
    }
    const replies = Array.isArray(root?.replies) ? root.replies : []
    for (const replyNode of replies.slice(0, 6)) {
      if (replyNode?.post) {
        pushUnique(mapRawPostToCitation(replyNode.post))
      }
    }
  }

  if (quotesRes?.ok) {
    const data = (await quotesRes.json().catch(() => null)) as
      | RawSearchPostsResponse
      | null
    const quotes = Array.isArray(data?.posts) ? data.posts : []
    for (const q of quotes.slice(0, 6)) {
      pushUnique(mapRawPostToCitation(q))
    }
  }

  if (collected.length < 3 && authorHandle) {
    const authorRecent = await fetchAuthorRecentWaves(authorHandle, 4, postUri)
    for (const item of authorRecent) {
      pushUnique(item)
    }
  }

  return collected.slice(0, 8)
}

async function fetchPublicFallbackWaves(
  query: string,
  trends: QuantyTrendItem[],
  limit = 8,
): Promise<QuantySourceCitation[]> {
  const queryTerms = extractSearchKeywords(query)
    .toLowerCase()
    .split(/\s+/)
    .filter(w => w.length >= 2)

  // 1. Check if the query aligns with any live ATProto trend feed
  const matchedTrend = trends.find(t => {
    const hay = `${t.displayName || ''} ${t.description || ''} ${t.category || ''}`.toLowerCase()
    return (
      queryTerms.length > 0 &&
      queryTerms.some(term => hay.includes(term)) &&
      Boolean(trendLinkToFeedUri(t.link))
    )
  })

  const candidateFeeds: string[] = []
  const matchedFeedUri = matchedTrend ? trendLinkToFeedUri(matchedTrend.link) : undefined
  if (matchedFeedUri) candidateFeeds.push(matchedFeedUri)
  if (!matchedFeedUri && trends.length > 0) {
    const topTrendUri = trendLinkToFeedUri(trends[0].link)
    if (topTrendUri) candidateFeeds.push(topTrendUri)
  }
  candidateFeeds.push(PUBLIC_DISCOVER_FEED_URI)

  const batches = await Promise.all(
    candidateFeeds.map((uri, idx) =>
      fetchAtProtoFeedWaves(uri, idx === candidateFeeds.length - 1 ? 25 : 8),
    ),
  )

  const seen = new Set<string>()
  const pool: QuantySourceCitation[] = []
  for (const batch of batches) {
    for (const item of batch) {
      if (seen.has(item.uri)) continue
      seen.add(item.uri)
      pool.push(item)
    }
  }

  if (queryTerms.length === 0) {
    return pool.slice(0, limit)
  }

  const scored = pool.map(item => {
    const hay = `${item.text} ${item.handle} ${item.externalTitle || ''}`.toLowerCase()
    let hits = 0
    for (const term of queryTerms) {
      if (hay.includes(term)) hits += 1
    }
    const engagementBoost = Math.log10(Math.max(10, item.likeCount + item.repostCount * 2))
    return {item, score: hits * 10 + engagementBoost, hits}
  })

  scored.sort((a, b) => b.score - a.score)
  const matchedOnly = scored.filter(s => s.hits > 0).map(s => s.item)
  if (matchedOnly.length >= 3) {
    return matchedOnly.slice(0, limit)
  }
  return scored.slice(0, limit).map(s => s.item)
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
  'there',
  'their',
  'which',
  'where',
  'these',
  'those',
  'being',
  'other',
  'after',
  'first',
  'still',
  'because',
  'before',
  'through',
  'really',
  'people',
  'think',
  'going',
  'right',
  'here',
  'only',
  'also',
  'very',
  'much',
  'most',
  'make',
  'made',
  'over',
  'back',
  'even',
  'into',
  'does',
  'dont',
  'cant',
  'wont',
  'youre',
  'thats',
  'heres',
  'explain',
  'summarize',
  'summary',
  'fact',
  'check',
  'factcheck',
  'draft',
  'write',
  'wave',
  'waves',
  'post',
  'posts',
  'thread',
  'quanty',
  'quantwave',
  'please',
  'tell',
  'give',
  'happening',
  'today',
  'live',
  'analyze',
  'context',
  'behind',
  'quoted',
  'link',
  'image',
  'images',
  'video',
  'attached',
  'media',
  'items',
  'sharp',
  'reply',
  'find',
  'counter',
  'arguments',
  'line',
  'viral',
  'claim',
  'breaking',
  'high',
  'engagement',
  'conversations',
  'top',
  'bsky',
  'social',
  'http',
  'https',
  'www',
  'com',
  'org',
  'net',
])

const ALLOWED_SHORT_ACRONYMS = new Set([
  'AI',
  'ML',
  'US',
  'UK',
  'EU',
  'UN',
  'F1',
  'EV',
  'VR',
  'AR',
  'OS',
  'IP',
  'UI',
  'UX',
  'NY',
  'LA',
  'SF',
  'DC',
  'G7',
  'Q1',
  'Q2',
  'Q3',
  'Q4',
])

interface ParsedWaveContext {
  primaryText: string
  quotedAuthor?: string
  quotedText?: string
  links: Array<{title?: string; description?: string; uri?: string; domain?: string}>
  mediaAlts: string[]
  isEmojiOrReactionOnly: boolean
  substanceText: string
}

function stripEmojisAndPunctuation(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/@[a-zA-Z0-9._-]+/g, ' ')
    .replace(/[^a-zA-Z0-9#\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseFocusedWaveContext(rawText: string): ParsedWaveContext {
  const lines = rawText
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)

  const primaryLines: string[] = []
  let quotedAuthor: string | undefined
  let quotedText: string | undefined
  const links: ParsedWaveContext['links'] = []
  const mediaAlts: string[] = []

  for (const line of lines) {
    const quoteMatch = line.match(/^Quoted\s+@([a-zA-Z0-9._-]+):\s*"?(.*?)"?$/i)
    if (quoteMatch) {
      quotedAuthor = quoteMatch[1]
      quotedText = quoteMatch[2]?.trim()
      continue
    }
    const quoteOnlyMatch = line.match(/^Quoted Wave by @([a-zA-Z0-9._-]+)$/i)
    if (quoteOnlyMatch) {
      quotedAuthor = quoteOnlyMatch[1]
      continue
    }
    if (/^Link:\s*/i.test(line)) {
      const body = line.replace(/^Link:\s*/i, '').trim()
      const uriMatch = body.match(/\((https?:\/\/[^\s)]+)\)\s*$/)
      const uri = uriMatch?.[1] || body.match(/https?:\/\/\S+/)?.[0]
      const withoutUri = uriMatch
        ? body.slice(0, uriMatch.index).trim()
        : body.replace(/https?:\/\/\S+/g, '').trim()
      const titleMatch = withoutUri.match(/^"([^"]+)"(?:\s*—\s*(.*))?$/)
      const title = titleMatch?.[1]?.trim() || withoutUri || undefined
      const description = titleMatch?.[2]?.trim() || undefined
      links.push({
        title,
        description,
        uri,
        domain: extractDomainFromUrl(uri),
      })
      continue
    }
    if (/^(Image|Video)\s+alt:\s*/i.test(line)) {
      const alt = line.replace(/^(Image|Video)\s+alt:\s*/i, '').trim()
      if (alt) mediaAlts.push(alt)
      continue
    }
    if (/^\[Attached\s+/i.test(line)) {
      continue
    }
    primaryLines.push(line)
  }

  const primaryText = primaryLines.join(' ').trim()

  // Also detect inline URLs in primary/quoted text
  const inlineUrls =
    `${primaryText} ${quotedText || ''}`.match(/https?:\/\/[^\s)]+/g) || []
  for (const uri of inlineUrls) {
    if (!links.some(l => l.uri === uri)) {
      links.push({uri, domain: extractDomainFromUrl(uri)})
    }
  }

  const primaryAlpha = stripEmojisAndPunctuation(primaryText)
  const isEmojiOrReactionOnly = primaryText.length > 0 && primaryAlpha.length < 4

  const substanceParts = [
    !isEmojiOrReactionOnly ? primaryText : '',
    quotedText || '',
    ...links.map(l => `${l.title || ''} ${l.description || ''}`.trim()),
    ...mediaAlts,
  ].filter(Boolean)

  return {
    primaryText,
    quotedAuthor,
    quotedText,
    links,
    mediaAlts,
    isEmojiOrReactionOnly,
    substanceText: substanceParts.join(' — ').trim(),
  }
}

export function extractSearchKeywords(input: string): string {
  // Strip structural prefixes, URLs, AT URIs, and @handles before scoring words
  const normalized = input
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/at:\/\/\S+/g, ' ')
    .replace(/^(Quoted\s+@[a-zA-Z0-9._-]+:|Link:|Image alt:|Video alt:|Feed:|List:)/gim, ' ')
    .replace(/\[Attached[^\]]*\]/gi, ' ')
    .replace(/@[a-zA-Z0-9._-]+/g, ' ')

  const hashtags = (normalized.match(/#[a-zA-Z0-9_]{2,}/g) || []).slice(0, 2)

  const rawTokens = normalized
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map(w => w.replace(/^-+|-+$/g, '').trim())
    .filter(Boolean)

  const scored: Array<{token: string; score: number}> = []
  const seen = new Set<string>(hashtags.map(h => h.toLowerCase()))

  for (const token of rawTokens) {
    const low = token.toLowerCase()
    if (seen.has(low) || seen.has(`#${low}`)) continue
    if (/^\d+$/.test(token)) continue
    if (STOP_WORDS.has(low)) continue

    const isAllowedAcronym = ALLOWED_SHORT_ACRONYMS.has(token.toUpperCase())
    if (token.length < 3 && !isAllowedAcronym) continue

    let score = Math.min(token.length, 10)
    if (isAllowedAcronym) score += 12
    else if (/^[A-Z]{2,5}$/.test(token)) score += 10
    else if (/^[A-Z][a-z]{2,}/.test(token)) score += 6

    seen.add(low)
    scored.push({token, score})
  }

  scored.sort((a, b) => b.score - a.score)

  const picked = [...hashtags, ...scored.map(s => s.token)].slice(0, 4)
  return picked.join(' ').trim()
}

function extractRecurringThemes(
  citations: QuantySourceCitation[],
  seedText = '',
): string[] {
  const counts = new Map<string, {display: string; count: number}>()
  const allTexts = [seedText, ...citations.map(c => c.text)].filter(Boolean)

  for (const text of allTexts) {
    const clean = text
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/@[a-zA-Z0-9._-]+/g, ' ')
      .replace(/[^a-zA-Z0-9#\s]/g, ' ')
    const tokens = clean.split(/\s+/).filter(Boolean)
    const seenInPost = new Set<string>()
    for (const raw of tokens) {
      const low = raw.toLowerCase()
      if (seenInPost.has(low)) continue
      if (STOP_WORDS.has(low.replace(/^#/, ''))) continue
      const isAcronym = ALLOWED_SHORT_ACRONYMS.has(raw.toUpperCase())
      if (raw.length < 4 && !raw.startsWith('#') && !isAcronym) continue
      if (/^\d+$/.test(raw)) continue
      seenInPost.add(low)
      const existing = counts.get(low)
      if (existing) {
        existing.count += 1
      } else {
        counts.set(low, {display: raw, count: 1})
      }
    }
  }

  return Array.from(counts.values())
    .filter(item => item.count >= 2 || item.display.startsWith('#'))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map(item => item.display)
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
    'smart',
    'impressive',
    'helpful',
    'progress',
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
    'wrong',
    'lie',
    'misleading',
    'terrible',
    'crisis',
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
  else if (positive > 0 && critical > 0) label = 'Active Debate / Polarized'
  return {label, positive, critical, neutral}
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function formatRelativeAge(iso?: string): string {
  if (!iso) return ''
  const diffMs = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(diffMs) || diffMs < 0) return ''
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

function buildSystemPrompt(
  req: QuantyAskRequest,
  citations: QuantySourceCitation[] = [],
): string {
  const modeDirectives: Record<QuantyMode, string> = {
    ask: 'You are Quanty, the real-time AI intelligence built into QuantWave (an open ATProto social network). Deliver crisp, X Grok-style structured briefings with ### TL;DR Signal Summary, ### Key Perspectives & Live Reactions, ### Fact-Check & Context Signals, and a short ### Ready-to-Post Wave Draft (under 275 chars). Be direct, insightful, and grounded in live data.',
    deepsearch:
      'You are Quanty DeepSearch & Fact-Checker inside QuantWave. Break down verifiable claims, separate primary commentary from quoted posts/links/media, highlight corroborating or conflicting live ATProto signals, and flag missing primary evidence transparently. End with a crisp ### Ready-to-Post Wave Draft (under 275 chars).',
    drafter:
      'You are Quanty Wave Drafter. Start with a punchy, ready-to-publish Wave under 275 characters under ### Ready-to-Post Wave Draft, followed by a tight 3-part thread outline. Zero generic cliches.',
    pulse:
      'You are Quanty Pulse. Synthesize live trending stories and real ATProto conversations into an executive, fast-reading real-time briefing with key stories, leading voices, and a ### Ready-to-Post Wave Draft (under 275 chars).',
  }

  const parts = [modeDirectives[req.mode]]

  if (req.postContext?.text) {
    parts.push(
      `Focused Wave Context (@${req.postContext.authorHandle || 'creator'}):\n${req.postContext.text}`,
    )
  }

  if (req.trendingTopics && req.trendingTopics.length > 0) {
    const trendList = req.trendingTopics
      .slice(0, 8)
      .map(
        t =>
          `${t.displayName || t.topic}${t.category ? ` [${t.category}]` : ''}${
            t.postCount ? ` (${t.postCount} waves)` : ''
          }`,
      )
      .join('; ')
    parts.push(`Live Trending Pulse: ${trendList}`)
  }

  if (citations.length > 0) {
    const citeLines = citations.slice(0, 6).map((c, idx) => {
      const domain = c.externalDomain ? ` [link: ${c.externalDomain}]` : ''
      const snippet = c.text.replace(/\s+/g, ' ').slice(0, 200)
      return `${idx + 1}. @${c.handle} (${c.likeCount} likes, ${c.repostCount} rewaves${domain}): "${snippet}"`
    })
    parts.push(`Live ATProto Waves Retrieved Right Now:\n${citeLines.join('\n')}`)
  }

  return parts.join('\n\n')
}

function extractChatContent(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const obj = data as Record<string, unknown>

  // OpenAI / Groq / OpenRouter / QuantRouter chat completions
  const directChoices = obj.choices
  if (Array.isArray(directChoices) && directChoices.length > 0) {
    const msg = (directChoices[0] as Record<string, unknown>)?.message as
      | Record<string, unknown>
      | undefined
    if (typeof msg?.content === 'string' && msg.content.trim().length > 0) {
      return msg.content.trim()
    }
  }

  // Gemini generateContent response
  const candidates = obj.candidates
  if (Array.isArray(candidates) && candidates.length > 0) {
    const first = candidates[0] as Record<string, unknown>
    const content = first?.content as Record<string, unknown> | undefined
    const parts = content?.parts
    if (Array.isArray(parts)) {
      const joined = parts
        .map(p =>
          typeof (p as Record<string, unknown>)?.text === 'string'
            ? ((p as Record<string, unknown>).text as string)
            : '',
        )
        .join('')
        .trim()
      if (joined) return joined
    }
  }

  const completion = obj.completion as Record<string, unknown> | undefined
  if (
    completion &&
    Array.isArray(completion.choices) &&
    completion.choices.length > 0
  ) {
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

function extractSuggestedDraftFromLlmAnswer(
  answer: string,
  fallbackDraft?: string,
): string | undefined {
  const sectionMatch = answer.match(
    /###?\s*Ready-to-Post Wave Draft\s*\n+([\s\S]*?)(?:\n###?\s|$)/i,
  )
  if (sectionMatch?.[1]) {
    const cleaned = sectionMatch[1]
      .replace(/^>\s*/gm, '')
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\*\*/g, '')
      .trim()
    if (cleaned.length >= 20) {
      return cleaned.slice(0, 278)
    }
  }
  return fallbackDraft
}

function synthesizeDraftFromContext(
  prompt: string,
  postContext?: QuantyPostContext,
  citations: QuantySourceCitation[] = [],
  trendingTopics: QuantyTrendItem[] = [],
): string {
  const topTag =
    citations
      .flatMap(c => c.text.match(/#[a-zA-Z0-9_]+/g) || [])
      .find(Boolean) || ''

  if (postContext?.text) {
    const parsed = parseFocusedWaveContext(postContext.text)
    const author = postContext.authorHandle
      ? `@${postContext.authorHandle}`
      : 'this Wave'
    const isReplyAsk = /\b(reply|respond|response)\b/i.test(prompt)
    const isCounterAsk = /\b(counter|debate|critique|other side)\b/i.test(prompt)

    const coreSubject = (
      parsed.quotedText ||
      parsed.links[0]?.title ||
      parsed.mediaAlts[0] ||
      parsed.primaryText
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120)

    const topVoice = citations[0] ? `@${citations[0].handle}` : undefined
    const domain = parsed.links[0]?.domain || citations.find(c => c.externalDomain)?.externalDomain

    if (isReplyAsk) {
      const replyText = domain
        ? `Interesting take from ${author} on "${coreSubject}". Worth checking the primary reporting on ${domain} before jumping to conclusions — what detail stands out most to you?`
        : `Good point ${author} — looking at the broader conversation around "${coreSubject}", the key question is what actually holds up once primary data drops. Curious how others are reading this.`
      return replyText.slice(0, 275)
    }

    if (isCounterAsk) {
      const counterText = `Worth stress-testing ${author}'s point on "${coreSubject}". ${
        topVoice
          ? `Live reactions across ATProto (including ${topVoice}) show real pushback on the underlying assumptions.`
          : 'Always separate viral framing from primary evidence.'
      } Where do you land?`
      return counterText.slice(0, 275)
    }

    const citedSummary = parsed.quotedAuthor
      ? `Context check on ${author} quoting @${parsed.quotedAuthor}: "${coreSubject}${coreSubject.length >= 120 ? '...' : ''}"`
      : `Quick take on ${author}: "${coreSubject}${coreSubject.length >= 120 ? '...' : ''}"`
    const tail =
      citations.length > 0
        ? ` — ${citations.length} live Waves are actively unpacking this${
            domain ? ` (${domain})` : ''
          }.`
        : ' — worth watching how this develops.'
    return `${citedSummary}${tail}${topTag ? ` ${topTag}` : ''}`.slice(0, 275)
  }

  const cleanTopic = prompt
    .replace(
      /^(draft|write|create|compose|summarize|explain|analyze|fact-?check)\s+(a\s+)?(sharp\s+|high-engagement\s+)?(wave|post|thread|briefing|summary)?\s*(about|on|for)?\s*/i,
      '',
    )
    .replace(/\?+$/g, '')
    .trim()

  if (trendingTopics.length > 0 && /breaking|happening|pulse|right now/i.test(prompt)) {
    const topThree = trendingTopics
      .slice(0, 3)
      .map(t => t.displayName || t.topic)
      .join(' · ')
    return `Live Pulse right now: ${topThree}. ${
      citations[0]
        ? `High velocity around @${citations[0].handle}'s take (${formatCompactCount(citations[0].likeCount)} likes).`
        : 'Conversations are accelerating fast.'
    } Which story actually matters most today?`.slice(0, 275)
  }

  const focus = cleanTopic.slice(0, 90) || 'what is moving the network today'
  const topCite = citations[0]
  if (topCite) {
    const excerpt = topCite.text.replace(/\s+/g, ' ').trim().slice(0, 95)
    return `Signal check on ${focus}: @${topCite.handle} (${formatCompactCount(topCite.likeCount)} likes) notes "${excerpt}${topCite.text.length > 95 ? '...' : ''}". What's your read?${
      topTag ? ` ${topTag}` : ''
    }`.slice(0, 275)
  }

  return `Watching ${focus} closely today — the gap between surface headlines and what builders are actually shipping is widening fast. What's the sharpest signal you've seen?${
    topTag ? ` ${topTag}` : ''
  }`.slice(0, 275)
}

function buildLocalGroundedResponse(
  req: QuantyAskRequest,
  citations: QuantySourceCitation[],
  searchQueryUsed: string,
  byoWarning?: string,
): {answer: string; suggestedWaveDraft?: string} {
  const {prompt, mode, postContext, trendingTopics = []} = req
  const totalLikes = citations.reduce((acc, c) => acc + c.likeCount, 0)
  const totalRewaves = citations.reduce((acc, c) => acc + c.repostCount, 0)
  const totalReplies = citations.reduce((acc, c) => acc + c.replyCount, 0)
  const uniqueAuthors = new Set(citations.map(c => c.handle)).size
  const verifiedVoices = citations.filter(c => c.isVerified).length

  const parsedWave = postContext?.text
    ? parseFocusedWaveContext(postContext.text)
    : null

  const sentiment = scoreSentiment([
    ...(parsedWave?.substanceText ? [parsedWave.substanceText] : []),
    ...citations.map(c => c.text),
  ])

  const themes = extractRecurringThemes(
    citations,
    parsedWave?.substanceText || prompt,
  )

  const citedDomains = Array.from(
    new Set(
      [
        ...(parsedWave?.links.map(l => l.domain).filter(Boolean) as string[]),
        ...(citations.map(c => c.externalDomain).filter(Boolean) as string[]),
      ].filter(Boolean),
    ),
  )

  const debateRatio =
    totalLikes > 0 ? totalReplies / Math.max(1, totalLikes) : 0
  const consensusSignal =
    citations.length === 0
      ? 'Early / Low-Volume Signal — limited live cross-references so far'
      : debateRatio >= 0.35
        ? `High Debate Ratio (${Math.round(debateRatio * 100)}% replies-to-likes) — active pushback & discussion`
        : sentiment.positive > sentiment.critical + 1
          ? 'Broadly Supportive Consensus across scanned creators'
          : sentiment.critical > sentiment.positive + 1
            ? 'Skeptical / High-Scrutiny Consensus — multiple voices questioning claims'
            : 'Mixed Analytical Discourse — multiple viewpoints represented'

  const draft = synthesizeDraftFromContext(
    prompt,
    postContext,
    citations,
    trendingTopics,
  )

  // Fast 1-line summary follow-up support
  if (/\b(1 line|one line|single line|one sentence)\b/i.test(prompt)) {
    const core = parsedWave
      ? parsedWave.quotedText ||
        parsedWave.links[0]?.title ||
        parsedWave.mediaAlts[0] ||
        parsedWave.primaryText
      : citations[0]?.text || prompt
    const cleanCore = core.replace(/\s+/g, ' ').trim().slice(0, 170)
    const oneLiner = parsedWave
      ? `@${postContext?.authorHandle || 'creator'} is reacting to "${cleanCore}${core.length > 170 ? '...' : ''}" — live ATProto sentiment is ${sentiment.label.toLowerCase()} across ${citations.length} related Waves.`
      : `Live signal on "${searchQueryUsed || prompt.trim()}": ${cleanCore}${core.length > 170 ? '...' : ''} (${sentiment.label}, ${formatCompactCount(totalLikes)} likes across ${citations.length} Waves).`

    const lines = [
      '### 1-Line TL;DR',
      oneLiner,
      '',
      '### Ready-to-Post Wave Draft',
      draft,
    ]
    if (byoWarning) lines.push('', `_${byoWarning}_`)
    return {answer: lines.join('\n'), suggestedWaveDraft: draft}
  }

  // Counter-arguments follow-up support
  if (/\b(counter-?argument|counterpoint|devil|critique|pushback)\b/i.test(prompt)) {
    const focusLabel = parsedWave
      ? `@${postContext?.authorHandle || 'creator'}'s Wave`
      : `"${searchQueryUsed || prompt.trim()}"`
    const criticalCites = citations.filter(c => {
      const low = c.text.toLowerCase()
      return /\b(but|however|actually|wrong|false|risk|issue|not|miss|skeptic|concern|problem|disagree)\b/.test(
        low,
      )
    })
    const displayCites =
      criticalCites.length > 0 ? criticalCites.slice(0, 3) : citations.slice(0, 3)

    const lines: string[] = [
      `### TL;DR Signal Summary — Stress-Testing ${focusLabel}`,
      `- **Primary framing**: ${
        parsedWave?.quotedText
          ? `Quotes @${parsedWave.quotedAuthor || 'creator'}: "${parsedWave.quotedText.slice(0, 160)}${parsedWave.quotedText.length > 160 ? '...' : ''}"`
          : parsedWave?.primaryText
            ? `"${parsedWave.primaryText.slice(0, 160)}"`
            : `Topic query "${searchQueryUsed || prompt.trim()}"`
      }`,
      `- **Debate temperature**: ${consensusSignal}`,
      '',
      '### Counter-Arguments & Critical Angles',
      `- **Evidence check**: ${
        citedDomains.length > 0
          ? `External sources cited (${citedDomains.slice(0, 4).join(', ')}) — verify methodology, publication date, and full context beyond screenshots or quotes.`
          : 'No primary data or external reporting linked directly — strong claims without primary links carry higher framing bias.'
      }`,
      `- **Selection & framing risk**: Social reactions amplify high-emotion excerpts; check the original thread and opposing stakeholder perspectives before treating the takeaway as settled.`,
    ]

    if (displayCites.length > 0) {
      lines.push('', '### Live Network Perspectives & Pushback')
      for (const c of displayCites) {
        const snippet = c.text.replace(/\s+/g, ' ').slice(0, 165)
        lines.push(
          `- **@${c.handle}** _(${formatCompactCount(c.likeCount)} likes · ${formatCompactCount(c.replyCount)} replies)_: "${snippet}${c.text.length > 165 ? '...' : ''}"`,
        )
      }
    }

    lines.push('', '### Ready-to-Post Wave Draft', draft)
    if (byoWarning) lines.push('', `_${byoWarning}_`)
    return {answer: lines.join('\n'), suggestedWaveDraft: draft}
  }

  // Wave Drafter mode
  if (mode === 'drafter') {
    const topicClean =
      parsedWave?.quotedText?.slice(0, 72) ||
      parsedWave?.links[0]?.title?.slice(0, 72) ||
      prompt
        .replace(
          /^(draft|write|create|compose)\s+(a\s+)?(sharp\s+|high-engagement\s+)?(wave|post|thread|reply)\s*(about|on|to)?\s*/i,
          '',
        )
        .trim() ||
      'your topic'

    const lines: string[] = [
      '### Ready-to-Post Wave Draft',
      draft,
      '',
      `### 3-Part Thread Blueprint — ${topicClean.slice(0, 68)}`,
      `1. **Hook (<220 chars)**: Open with a specific signal or contrast on ${topicClean.slice(0, 52)} so readers stop scrolling immediately.`,
      `2. **Live Proof**: Anchor with real network context${
        citations[0]
          ? ` — e.g. @${citations[0].handle} (${formatCompactCount(citations[0].likeCount)} likes)${
              citedDomains[0] ? ` and reporting from ${citedDomains[0]}` : ''
            }`
          : citedDomains[0]
            ? ` — link directly to ${citedDomains[0]}`
            : ' — attach a chart, quote Wave, or primary source link'
      }.`,
      `3. **Conversation Closer**: End with a tight binary or open-ended question to spark replies and quote-Waves.`,
    ]

    if (citations.length > 0) {
      lines.push(
        '',
        '### Live Audience Signal',
        `- **Momentum**: ${citations.length} active Waves scanned (${formatCompactCount(totalLikes)} likes · ${formatCompactCount(totalRewaves)} rewaves · ${formatCompactCount(totalReplies)} replies).`,
        `- **Dominant tone**: **${sentiment.label}**${themes.length > 0 ? ` · Top terms: ${themes.join(', ')}` : ''}.`,
      )
    }

    if (byoWarning) lines.push('', `_${byoWarning}_`)
    return {answer: lines.join('\n'), suggestedWaveDraft: draft}
  }

  // Pulse Summary mode
  if (mode === 'pulse') {
    const lines: string[] = ['### TL;DR Signal Summary — Live Network Pulse']
    if (trendingTopics.length > 0) {
      const topHeadline = trendingTopics
        .slice(0, 3)
        .map(t => t.displayName || t.topic)
        .join(', ')
      lines.push(
        `Right now, live ATProto attention is concentrated around **${topHeadline}**${
          citations.length > 0
            ? `, with **${formatCompactCount(totalLikes)}** likes and **${formatCompactCount(totalRewaves)}** rewaves across ${citations.length} leading Waves.`
            : '.'
        }`,
        '',
        '### Top Live Stories Right Now',
      )
      trendingTopics.slice(0, 6).forEach((t, idx) => {
        const name = t.displayName || t.topic
        const meta = [
          t.category || null,
          t.postCount ? `${formatCompactCount(t.postCount)} waves` : null,
          t.status || null,
        ]
          .filter(Boolean)
          .join(' · ')
        lines.push(`${idx + 1}. **${name}**${meta ? ` — ${meta}` : ''}`)
      })
    } else {
      lines.push(
        `Scanned **${citations.length}** live Waves for "${searchQueryUsed || prompt.trim()}" (**${formatCompactCount(totalLikes)}** likes · **${formatCompactCount(totalRewaves)}** rewaves). Overall tone: **${sentiment.label}**.`,
      )
    }

    if (citations.length > 0) {
      lines.push('', '### Key Perspectives & Live Reactions')
      citations.slice(0, 4).forEach(c => {
        const snippet = c.text.replace(/\s+/g, ' ').slice(0, 165)
        const age = formatRelativeAge(c.indexedAt)
        lines.push(
          `- **@${c.handle}** _(${formatCompactCount(c.likeCount)} likes · ${formatCompactCount(c.repostCount)} rewaves${age ? ` · ${age}` : ''})_: "${snippet}${c.text.length > 165 ? '...' : ''}"`,
        )
      })
    }

    lines.push(
      '',
      '### Fact-Check & Context Signals',
      `- **Conversation velocity**: ${uniqueAuthors} distinct creators · ${verifiedVoices > 0 ? `${verifiedVoices} verified voice(s) · ` : ''}Tone: **${sentiment.label}**.`,
      `- **External domains cited**: ${
        citedDomains.length > 0
          ? citedDomains.slice(0, 5).join(', ')
          : 'Mostly native creator commentary (no major external domains in top sample)'
      }.`,
      `- **Consensus vs Debate**: ${consensusSignal}.`,
      '',
      '### Ready-to-Post Wave Draft',
      draft,
    )
    if (byoWarning) lines.push('', `_${byoWarning}_`)
    return {answer: lines.join('\n'), suggestedWaveDraft: draft}
  }

  // Focused Wave analysis OR DeepSearch OR Ask mode — full structured Grok-style briefing
  const targetText = parsedWave?.substanceText || postContext?.text || prompt
  const numbers = targetText.match(/\b\d+(?:[.,]\d+)?%?\b/g) || []
  const mentions = (postContext?.text || prompt).match(/@[a-zA-Z0-9._-]+/g) || []
  const tags = (postContext?.text || prompt).match(/#[a-zA-Z0-9_]+/g) || []

  const lines: string[] = ['### TL;DR Signal Summary']

  if (parsedWave && postContext) {
    const authorLabel = `@${postContext.authorHandle || 'creator'}`
    if (parsedWave.isEmojiOrReactionOnly && (parsedWave.quotedText || parsedWave.links.length > 0 || parsedWave.mediaAlts.length > 0)) {
      lines.push(
        `**${authorLabel}** shared an emoji reaction (**${parsedWave.primaryText}**) amplifying embedded context rather than writing standalone commentary:`,
      )
    } else if (parsedWave.primaryText) {
      lines.push(
        `**${authorLabel}** writes: "${parsedWave.primaryText.slice(0, 220)}${parsedWave.primaryText.length > 220 ? '...' : ''}"`,
      )
    }
    if (parsedWave.quotedText) {
      lines.push(
        `- **Quoted Wave (@${parsedWave.quotedAuthor || 'source'})**: "${parsedWave.quotedText.slice(0, 240)}${parsedWave.quotedText.length > 240 ? '...' : ''}"`,
      )
    }
    for (const link of parsedWave.links.slice(0, 2)) {
      if (link.title || link.domain) {
        lines.push(
          `- **Attached Link${link.domain ? ` (${link.domain})` : ''}**: ${
            link.title ? `"${link.title}"` : link.uri
          }${link.description ? ` — ${link.description.slice(0, 140)}` : ''}`,
        )
      }
    }
    if (parsedWave.mediaAlts.length > 0) {
      lines.push(
        `- **Media Context (Alt Text)**: ${parsedWave.mediaAlts.join(' | ').slice(0, 220)}`,
      )
    }
  } else {
    lines.push(
      citations.length > 0
        ? `Live ATProto scan for **${searchQueryUsed || prompt.trim()}** captured **${citations.length} active Waves** from **${uniqueAuthors} creators** (**${formatCompactCount(totalLikes)}** likes · **${formatCompactCount(totalRewaves)}** rewaves · **${formatCompactCount(totalReplies)}** replies).`
        : `Scanned the live ATProto network for **${searchQueryUsed || prompt.trim()}**.`,
    )
  }

  if (themes.length > 0 || citations.length > 0) {
    lines.push(
      `- **Momentum & Themes**: ${
        citations.length > 0
          ? `${formatCompactCount(totalLikes)} likes · ${formatCompactCount(totalRewaves)} rewaves · Top voice **@${citations[0].handle}**`
          : 'Low live volume on exact keywords'
      }${themes.length > 0 ? ` · Key themes: **${themes.join(', ')}**` : ''}.`,
    )
  }

  lines.push('', '### Key Perspectives & Live Reactions')
  if (citations.length > 0) {
    // Pick top by likes, plus a distinct latest reaction if available
    const byLikes = [...citations].sort((a, b) => b.likeCount - a.likeCount)
    const selected: QuantySourceCitation[] = []
    for (const item of byLikes) {
      if (selected.length >= 3) break
      selected.push(item)
    }
    const freshest = citations.find(
      c => !selected.some(s => s.uri === c.uri) && c.indexedAt,
    )
    if (freshest) selected.push(freshest)

    selected.forEach(c => {
      const snippet = c.text.replace(/\s+/g, ' ').slice(0, 175)
      const age = formatRelativeAge(c.indexedAt)
      const domainTag = c.externalDomain ? ` · ${c.externalDomain}` : ''
      lines.push(
        `- **@${c.handle}**${c.isVerified ? ' ✓' : ''} _(${formatCompactCount(c.likeCount)} likes · ${formatCompactCount(c.repostCount)} rewaves${age ? ` · ${age}` : ''}${domainTag})_: "${snippet}${c.text.length > 175 ? '...' : ''}"`,
      )
    })
  } else {
    lines.push(
      `- No closely matching public Waves returned for "${searchQueryUsed || prompt.trim()}" right now. Try broadening the keywords or connect a BYO AI key (Gemini / OpenAI / Groq / OpenRouter) in the top-right **BYO Key** panel for deep general-knowledge synthesis.`,
    )
  }

  lines.push('', '### Fact-Check & Context Signals')
  lines.push(
    `- **External domains cited**: ${
      citedDomains.length > 0
        ? citedDomains.slice(0, 5).join(', ')
        : 'None attached — treat unlinked claims with caution until verified against primary reporting'
    }.`,
  )
  lines.push(
    `- **Quantitative figures / claims**: ${
      numbers.length > 0
        ? `${numbers.slice(0, 6).join(', ')} — cross-check exact timeframe, denominator, and primary dataset`
        : 'Qualitative / commentary framing (no numerical metrics asserted)'
    }.`,
  )
  lines.push(
    `- **Source diversity & verification**: ${uniqueAuthors} unique creator(s) scanned${
      verifiedVoices > 0 ? ` (${verifiedVoices} verified)` : ''
    } · Sentiment: **${sentiment.label}**.`,
  )
  lines.push(`- **Consensus vs Debate**: ${consensusSignal}.`)
  if (tags.length > 0 || mentions.length > 0) {
    lines.push(
      `- **Referenced handles & tags**: ${Array.from(new Set([...mentions, ...tags])).slice(0, 6).join(' ')}`,
    )
  }

  lines.push('', '### Ready-to-Post Wave Draft', draft)

  if (byoWarning) {
    lines.push('', `_${byoWarning}_`)
  }

  return {
    answer: lines.join('\n'),
    suggestedWaveDraft: draft,
  }
}

async function callByoLlmProvider(
  config: QuantyByoConfig,
  systemPrompt: string,
  history: QuantyHistoryMessage[],
  userPrompt: string,
  temperature: number,
): Promise<{content?: string; error?: string; providerLabel: string}> {
  const meta = getByoProviderMeta(config.provider)
  const model = config.model.trim() || meta.defaultModel
  const apiKey = config.apiKey.trim()
  const providerLabel = `${meta.shortLabel} · ${model}`

  try {
    if (config.provider === 'gemini') {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent?key=${encodeURIComponent(apiKey)}`
      const contents = [
        ...history.map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{text: m.content}],
        })),
        {role: 'user', parts: [{text: userPrompt}]},
      ]
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {'content-type': 'application/json'},
          body: JSON.stringify({
            systemInstruction: {parts: [{text: systemPrompt}]},
            contents,
            generationConfig: {
              temperature,
              maxOutputTokens: 900,
            },
          }),
        },
        15000,
      )
      const data = (await res.json().catch(() => null)) as Record<
        string,
        unknown
      > | null
      if (!res.ok) {
        const errObj = data?.error as Record<string, unknown> | undefined
        const msg =
          typeof errObj?.message === 'string'
            ? errObj.message
            : `HTTP ${res.status}`
        return {error: `Gemini error: ${msg}`, providerLabel}
      }
      const content = extractChatContent(data)
      if (!content) {
        return {error: 'Gemini returned an empty response.', providerLabel}
      }
      return {content, providerLabel}
    }

    const endpointMap: Record<
      Exclude<QuantyByoProvider, 'gemini' | 'local-router'>,
      string
    > = {
      openai: 'https://api.openai.com/v1/chat/completions',
      groq: 'https://api.groq.com/openai/v1/chat/completions',
      openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    }

    const endpoint =
      endpointMap[
        config.provider as Exclude<QuantyByoProvider, 'gemini' | 'local-router'>
      ]
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${apiKey}`,
    }
    if (config.provider === 'openrouter') {
      headers['HTTP-Referer'] =
        IS_WEB && typeof window !== 'undefined'
          ? window.location.origin
          : 'https://quantwave.in'
      headers['X-Title'] = 'QuantWave Quanty AI'
    }

    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [
            {role: 'system', content: systemPrompt},
            ...history,
            {role: 'user', content: userPrompt},
          ],
          temperature,
          max_tokens: 900,
        }),
      },
      15000,
    )

    const data = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null
    if (!res.ok) {
      const errObj = data?.error as Record<string, unknown> | undefined
      const msg =
        typeof errObj?.message === 'string'
          ? errObj.message
          : `HTTP ${res.status}`
      return {error: `${meta.shortLabel} error: ${msg}`, providerLabel}
    }

    const content = extractChatContent(data)
    if (!content) {
      return {
        error: `${meta.shortLabel} returned an empty response.`,
        providerLabel,
      }
    }
    return {content, providerLabel}
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error'
    return {
      error: `${meta.shortLabel} connection failed (${message}). Showing live ATProto-grounded briefing instead.`,
      providerLabel,
    }
  }
}

export async function testByoConnection(
  config: QuantyByoConfig,
): Promise<{ok: boolean; message: string; latencyMs: number}> {
  const started = Date.now()
  if (config.provider === 'local-router') {
    const urls = getQuantOsBaseUrls()
    const health = await probeService('quant-router', urls.router)
    return {
      ok: health.online,
      latencyMs: Date.now() - started,
      message: health.online
        ? `Connected to Local QuantRouter (:4003) in ${health.latencyMs}ms.`
        : 'Local QuantRouter (:4003) is currently offline. Start QuantOS services or enter a Gemini/OpenAI/Groq/OpenRouter API key.',
    }
  }
  if (!config.apiKey.trim()) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      message: 'Enter an API key first to test this provider.',
    }
  }
  const result = await callByoLlmProvider(
    config,
    'You are Quanty. Reply in 5 words confirming connection.',
    [],
    'Ping test — confirm you are live.',
    0.1,
  )
  const latencyMs = Date.now() - started
  if (result.content) {
    return {
      ok: true,
      latencyMs,
      message: `Connected to ${result.providerLabel} (${latencyMs}ms).`,
    }
  }
  return {
    ok: false,
    latencyMs,
    message: result.error || 'Connection test failed.',
  }
}

export async function fetchLiveNetworkBriefing(
  providedTrends?: QuantyTrendItem[],
): Promise<LiveNetworkBriefing> {
  let trends =
    providedTrends && providedTrends.length > 0 ? providedTrends.slice(0, 6) : []

  // Ensure trends include live ATProto feed links & editorial descriptions
  const needsPublicHydration =
    trends.length === 0 || !trends.some(t => Boolean(t.link || t.description))
  if (needsPublicHydration) {
    const publicTrends = await fetchPublicAtProtoTrends(6)
    if (publicTrends.length > 0) {
      trends = publicTrends
    }
  }

  // Fallback to live high-velocity ATProto queries if public trends returned empty
  const seedTopics: QuantyTrendItem[] =
    trends.length > 0
      ? trends
      : [
          {topic: 'AI', displayName: 'AI & Frontier Tech', category: 'Technology'},
          {topic: 'breaking news', displayName: 'Breaking World News', category: 'News'},
          {topic: 'open source', displayName: 'Open Source & Dev', category: 'Tech'},
          {topic: 'markets economy', displayName: 'Markets & Economy', category: 'Business'},
        ]

  const activeTopics = seedTopics.slice(0, 5)
  const searchResults = await Promise.all(
    activeTopics.map(async t => {
      const feedUri = trendLinkToFeedUri(t.link)
      if (feedUri) {
        const feedWaves = await fetchAtProtoFeedWaves(feedUri, 4)
        if (feedWaves.length > 0) return feedWaves
      }
      return searchLiveAtProtoWaves(t.displayName || t.topic, 3, 'top')
    }),
  )

  const allTopWaves: QuantySourceCitation[] = []
  const seenUris = new Set<string>()

  const stories: LiveNetworkBriefingStory[] = activeTopics.map((trend, idx) => {
    const waves = searchResults[idx] || []
    for (const w of waves) {
      if (!seenUris.has(w.uri)) {
        seenUris.add(w.uri)
        allTopWaves.push(w)
      }
    }
    const topWave = waves[0]
    const totalEngagement = waves.reduce(
      (sum, w) => sum + w.likeCount + w.repostCount + w.replyCount,
      0,
    )
    const headline = trend.displayName || trend.topic
    const feedUri = trendLinkToFeedUri(trend.link)
    const topSnippet = topWave
      ? `@${topWave.handle}: "${topWave.text.replace(/\s+/g, ' ').slice(0, 110)}${
          topWave.text.length > 110 ? '...' : ''
        }"`
      : ''
    const summary = trend.description
      ? topSnippet
        ? `${trend.description} — ${topSnippet}`
        : trend.description
      : topSnippet ||
        `Live ATProto conversations picking up around ${headline}. Tap for a deep Quanty briefing.`

    return {
      id: `${trend.topic}_${idx}`,
      headline,
      description: trend.description,
      category: trend.category,
      postCount: trend.postCount,
      status: trend.status,
      feedUri,
      topWave,
      waveCount: waves.length,
      totalEngagement,
      summary,
      prompt: `Give me a live Grok-style briefing on "${headline}" — key developments, leading voices, and fact-check signals`,
    }
  })

  const topHeadlines = stories
    .slice(0, 3)
    .map(s => s.headline)
    .join(' · ')

  return {
    generatedAt: new Date().toISOString(),
    headline: topHeadlines || 'Live ATProto Network Briefing',
    overview:
      stories.length > 0
        ? `Tracking ${stories.length} active stories across the open ATProto network right now. Tap any story for instant Quanty synthesis.`
        : 'Scanning the live ATProto network for emerging conversations.',
    stories,
    topWaves: allTopWaves
      .sort((a, b) => b.likeCount - a.likeCount)
      .slice(0, 5),
  }
}

export async function askQuanty(
  req: QuantyAskRequest,
): Promise<QuantyAskResponse> {
  const started = Date.now()
  const urls = getQuantOsBaseUrls()
  const ownerId = req.ownerId || 'quantwave-guest'

  // Determine high-signal live ATProto search query for real-time grounding
  let searchQuery = ''
  if (req.postContext?.text) {
    const parsed = parseFocusedWaveContext(req.postContext.text)
    searchQuery = extractSearchKeywords(
      parsed.substanceText || req.postContext.text,
    )
    // Fallback for emoji-only / uncaptioned media Waves: check author's recent Waves or quoted author
    if (!searchQuery && parsed.quotedAuthor) {
      searchQuery = `from:${parsed.quotedAuthor}`
    } else if (!searchQuery && req.postContext.authorHandle) {
      searchQuery = `from:${req.postContext.authorHandle}`
    }
  } else if (
    req.mode === 'pulse' &&
    req.trendingTopics &&
    req.trendingTopics.length > 0
  ) {
    searchQuery =
      req.trendingTopics[0].displayName || req.trendingTopics[0].topic
  } else {
    searchQuery = extractSearchKeywords(req.prompt)
  }

  // Hydrate live trends so Pulse & fallback grounding always have real ATProto feeds
  let resolvedTrends = req.trendingTopics || []
  if (
    resolvedTrends.length === 0 ||
    !resolvedTrends.some(t => Boolean(t.link))
  ) {
    const publicTrends = await fetchPublicAtProtoTrends(6)
    if (publicTrends.length > 0) {
      resolvedTrends = publicTrends
    }
  }
  if (!searchQuery && resolvedTrends.length > 0) {
    searchQuery = resolvedTrends[0].displayName || resolvedTrends[0].topic
  }

  const enrichedReq: QuantyAskRequest = {
    ...req,
    trendingTopics: resolvedTrends,
  }

  // Gather live ATProto citations across searchPosts (top+latest), trend feeds, post threads/quotes, and public Discover fallback
  const citationsPromise = (async (): Promise<QuantySourceCitation[]> => {
    const seen = new Set<string>(
      req.postContext?.uri ? [req.postContext.uri] : [],
    )
    const collected: QuantySourceCitation[] = []
    const pushAll = (items: QuantySourceCitation[]) => {
      for (const item of items) {
        if (seen.has(item.uri)) continue
        seen.add(item.uri)
        collected.push(item)
        if (collected.length >= 8) break
      }
    }

    const parallelTasks: Array<Promise<QuantySourceCitation[]>> = []

    if (req.feedUri) {
      parallelTasks.push(fetchAtProtoFeedWaves(req.feedUri, 8))
    }

    if (req.postContext?.uri) {
      parallelTasks.push(
        fetchPostThreadAndQuotes(
          req.postContext.uri,
          req.postContext.authorHandle,
        ),
      )
    }

    if (searchQuery) {
      parallelTasks.push(
        searchLiveAtProtoWavesDual(searchQuery, 8).then(async results => {
          if (results.length > 0) return results
          const shorter = searchQuery.split(/\s+/).slice(0, 2).join(' ')
          if (shorter && shorter !== searchQuery) {
            return searchLiveAtProtoWavesDual(shorter, 6)
          }
          return []
        }),
      )
    }

    const results = await Promise.all(parallelTasks)
    for (const batch of results) {
      pushAll(batch)
    }

    // Public ATProto fallback when unauthenticated searchPosts returns 403 or sparse hits
    if (collected.length < 4) {
      const fallbackWaves = await fetchPublicFallbackWaves(
        searchQuery || req.prompt,
        resolvedTrends,
        8,
      )
      pushAll(fallbackWaves)
    }

    return collected.slice(0, 8)
  })()

  const recentHistory = (req.history || []).slice(-6)
  const temperature = req.mode === 'drafter' ? 0.7 : 0.3

  // 1. Browser-Side OmniRoute BYO Provider (if user configured Gemini / OpenAI / Groq / OpenRouter)
  const byoConfig = getQuantyByoConfig()
  let byoWarning: string | undefined
  if (hasActiveByoKey(byoConfig)) {
    const citations = await citationsPromise
    const groundedSystemPrompt = buildSystemPrompt(enrichedReq, citations)
    const byoResult = await callByoLlmProvider(
      byoConfig,
      groundedSystemPrompt,
      recentHistory,
      req.prompt,
      temperature,
    )
    if (byoResult.content) {
      const fallbackDraft = synthesizeDraftFromContext(
        req.prompt,
        req.postContext,
        citations,
        resolvedTrends,
      )
      return {
        answer: byoResult.content,
        origin: 'byo-llm',
        provider: byoResult.providerLabel,
        billingMode: 'byo',
        citations,
        suggestedWaveDraft: extractSuggestedDraftFromLlmAnswer(
          byoResult.content,
          fallbackDraft,
        ),
        latencyMs: Date.now() - started,
      }
    }
    byoWarning = byoResult.error
  }

  // Wait for citations with a fast bounded race or full await before calling local routers
  const citations = await citationsPromise
  const systemPrompt = buildSystemPrompt(enrichedReq, citations)
  const messages = [
    {role: 'system' as const, content: systemPrompt},
    ...recentHistory,
    {role: 'user' as const, content: req.prompt},
  ]

  // 2. Try QuantRouter (:4003) OpenAI-compatible completions endpoint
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
          temperature,
          max_tokens: 850,
        }),
      },
      4500,
    )
    if (res.ok) {
      const data = await res.json().catch(() => null)
      const content = extractChatContent(data)
      if (content) {
        const fallbackDraft = synthesizeDraftFromContext(
          req.prompt,
          req.postContext,
          citations,
          resolvedTrends,
        )
        return {
          answer: content,
          origin: 'quant-router',
          provider: res.headers.get('x-quant-provider') || undefined,
          billingMode: res.headers.get('x-quant-billing-mode') || undefined,
          citations,
          suggestedWaveDraft: extractSuggestedDraftFromLlmAnswer(
            content,
            fallbackDraft,
          ),
          latencyMs: Date.now() - started,
        }
      }
    }
  } catch {
    // Fall through cleanly to QuantAI
  }

  // 3. Try QuantAI (:4240) /v1/agent/reason bridge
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
        const fallbackDraft = synthesizeDraftFromContext(
          req.prompt,
          req.postContext,
          citations,
          resolvedTrends,
        )
        return {
          answer: content,
          origin: 'quant-ai',
          citations,
          suggestedWaveDraft: extractSuggestedDraftFromLlmAnswer(
            content,
            fallbackDraft,
          ),
          latencyMs: Date.now() - started,
        }
      }
    }
  } catch {
    // Fall through cleanly to Live ATProto-Grounded Quanty Engine
  }

  // 4. Upgraded Live ATProto-Grounded Quanty Engine (works everywhere, zero fake data)
  const local = buildLocalGroundedResponse(
    enrichedReq,
    citations,
    searchQuery,
    byoWarning,
  )
  return {
    answer: local.answer,
    origin: 'local-atproto',
    citations,
    suggestedWaveDraft: local.suggestedWaveDraft,
    byoWarning,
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
