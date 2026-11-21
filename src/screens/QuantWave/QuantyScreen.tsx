import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {
  ActivityIndicator,
  Pressable,
  TextInput,
  View,
} from 'react-native'
import {AtUri} from '@atproto/syntax'
import {useNavigation, useRoute} from '@react-navigation/native'
import {setStringAsync} from 'expo-clipboard'

import {useOpenComposer} from '#/lib/hooks/useOpenComposer'
import {
  askQuanty,
  checkQuantOsStatus,
  clearQuantyByoConfig,
  fetchLiveNetworkBriefing,
  getByoProviderMeta,
  getQuantWaveColors,
  getQuantyByoConfig,
  hasActiveByoKey,
  QUANTY_BYO_PROVIDERS,
  saveQuantyByoConfig,
  testByoConnection,
  type LiveNetworkBriefing,
  type QuantOsStatus,
  type QuantyByoConfig,
  type QuantyByoProvider,
  type QuantyEngineOrigin,
  type QuantyMode,
  type QuantyPostContext,
  type QuantySourceCitation,
  type QuantyTrendItem,
} from '#/lib/quantos/client'
import {type NavigationProp} from '#/lib/routes/types'
import {useGetTrendsQuery} from '#/state/queries/trending/useGetTrendsQuery'
import {useRequireAuth, useSession} from '#/state/session'
import {atoms as a, useTheme, web} from '#/alf'
import {ArrowRotateClockwise_Stroke2_Corner0_Rounded as RefreshIcon} from '#/components/icons/Arrow'
import {Check_Stroke2_Corner0_Rounded as CheckIcon} from '#/components/icons/Check'
import {Clipboard_Stroke2_Corner2_Rounded as CopyIcon} from '#/components/icons/Clipboard'
import {Key_Stroke2_Corner2_Rounded as KeyIcon} from '#/components/icons/Key'
import {MagnifyingGlass_Stroke2_Corner0_Rounded as SearchIcon} from '#/components/icons/MagnifyingGlass'
import {PaperPlane_Stroke2_Corner0_Rounded as SendIcon} from '#/components/icons/PaperPlane'
import {PencilLine_Stroke2_Corner0_Rounded as DraftIcon} from '#/components/icons/Pencil'
import {SettingsGear2_Stroke2_Corner0_Rounded as SettingsIcon} from '#/components/icons/Settings'
import {ShieldCheck_Stroke2_Corner0_Rounded as ShieldIcon} from '#/components/icons/Shield'
import {Sparkle_Stroke2_Corner0_Rounded as SparkleIcon} from '#/components/icons/Sparkle'
import {TimesLarge_Stroke2_Corner0_Rounded as CloseIcon} from '#/components/icons/Times'
import {Trending2_Stroke2_Corner2_Rounded as TrendingIcon} from '#/components/icons/Trending'
import {Zap_Stroke2_Corner0_Rounded as ZapIcon} from '#/components/icons/Zap'
import * as Layout from '#/components/Layout'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'

export interface QuantyRouteParams {
  prompt?: string
  postUri?: string
  postText?: string
  authorHandle?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  mode: QuantyMode
  origin?: QuantyEngineOrigin
  provider?: string
  latencyMs?: number
  citations?: QuantySourceCitation[]
  suggestedWaveDraft?: string
  createdAt: string
}

const MODE_OPTIONS: Array<{
  id: QuantyMode
  label: string
  subtitle: string
  placeholder: string
}> = [
  {
    id: 'ask',
    label: 'Ask Quanty',
    subtitle: 'Real-time Q&A grounded in live ATProto Waves',
    placeholder: 'Ask Quanty anything happening across the network...',
  },
  {
    id: 'deepsearch',
    label: 'DeepSearch / Fact-Check',
    subtitle: 'Verify claims, quotes & links against live sources',
    placeholder: 'Paste a claim, headline, or Wave to fact-check...',
  },
  {
    id: 'drafter',
    label: 'Wave Drafter',
    subtitle: 'Craft punchy Waves & high-signal threads',
    placeholder: 'Describe the Wave or thread you want to draft...',
  },
  {
    id: 'pulse',
    label: 'Pulse Summary',
    subtitle: 'Executive briefing on live trending conversations',
    placeholder: 'Focus on a trend or hit Ask for the full live Pulse...',
  },
]

const GROK_STARTER_CARDS: Array<{
  id: string
  title: string
  description: string
  prompt: string
  mode: QuantyMode
  badge: string
}> = [
  {
    id: 'breaking',
    title: "Summarize what's breaking right now",
    description: 'Live executive Pulse across top ATProto stories & voices',
    prompt: "Summarize what's breaking right now on the network",
    mode: 'pulse',
    badge: 'Live Pulse',
  },
  {
    id: 'factcheck',
    title: 'Fact-check a viral claim',
    description: 'Cross-check viral narratives, domains & live consensus',
    prompt:
      'Fact-check the biggest viral claims circulating on ATProto today and highlight primary sources',
    mode: 'deepsearch',
    badge: 'DeepSearch',
  },
  {
    id: 'drafter',
    title: 'Draft a high-engagement Wave thread',
    description: 'Generate a punchy <280-char hook + 3-part thread blueprint',
    prompt:
      'Draft a high-engagement Wave thread on what matters most in tech and open social networks right now',
    mode: 'drafter',
    badge: 'Wave Drafter',
  },
  {
    id: 'tech-ai',
    title: 'Analyze top tech & AI conversations',
    description: 'Scan live builder takes, launches & sentiment on AI',
    prompt: 'Analyze top tech and AI conversations happening live right now',
    mode: 'ask',
    badge: 'Live Scan',
  },
]

const FOLLOW_UP_CHIPS: Array<{
  label: string
  prompt: string
  mode: QuantyMode
}> = [
  {
    label: 'Draft a sharp reply',
    prompt: 'Draft a sharp reply under 260 characters based on this analysis',
    mode: 'drafter',
  },
  {
    label: 'Find counter-arguments',
    prompt: 'Find the strongest counter-arguments and skeptical takes to this',
    mode: 'deepsearch',
  },
  {
    label: 'Summarize in 1 line',
    prompt: 'Summarize this entire analysis in 1 crisp line',
    mode: 'ask',
  },
]

function readWebFallbackParams(): QuantyRouteParams {
  if (!IS_WEB || typeof window === 'undefined') return {}
  try {
    const sp = new URLSearchParams(window.location.search)
    return {
      prompt: sp.get('prompt') || undefined,
      postUri: sp.get('postUri') || undefined,
      postText: sp.get('postText') || undefined,
      authorHandle: sp.get('authorHandle') || undefined,
    }
  } catch {
    return {}
  }
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function renderInlineFormatted(
  line: string,
  textColor: string,
  mutedColor: string,
  accentColor: string,
) {
  const parts = line.split(/(\*\*[^*]+\*\*|_[^_]+_|\*[^*]+\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <Text
          key={idx}
          emoji
          style={[a.text_sm, a.font_bold, {color: textColor}]}>
          {part.slice(2, -2)}
        </Text>
      )
    }
    if (
      ((part.startsWith('_') && part.endsWith('_')) ||
        (part.startsWith('*') && part.endsWith('*'))) &&
      part.length > 2
    ) {
      return (
        <Text
          key={idx}
          emoji
          style={[a.text_xs, {color: mutedColor, fontStyle: 'italic'}]}>
          {part.slice(1, -1)}
        </Text>
      )
    }
    if (part.includes('@') || part.includes('#')) {
      return (
        <Text key={idx} emoji style={[a.text_sm, {color: textColor}]}>
          {part.split(/(@[a-zA-Z0-9._-]+|#[a-zA-Z0-9_]+)/g).map((seg, j) =>
            seg.startsWith('@') || seg.startsWith('#') ? (
              <Text key={j} emoji style={[a.text_sm, {color: accentColor}]}>
                {seg}
              </Text>
            ) : (
              seg
            ),
          )}
        </Text>
      )
    }
    return (
      <Text key={idx} emoji style={[a.text_sm, {color: textColor}]}>
        {part}
      </Text>
    )
  })
}

function FormattedQuantyText({
  content,
  textColor,
  mutedColor,
  accentColor,
  borderColor,
}: {
  content: string
  textColor: string
  mutedColor: string
  accentColor: string
  borderColor: string
}) {
  const lines = content.split('\n')
  return (
    <View style={[a.gap_xs]}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trimEnd()
        if (!line.trim()) {
          return <View key={index} style={{height: 4}} />
        }
        if (line.startsWith('### ') || line.startsWith('## ')) {
          const headingText = line.replace(/^#{2,3}\s+/, '')
          return (
            <Text
              key={index}
              emoji
              style={[
                a.text_md,
                a.font_bold,
                a.leading_snug,
                {color: textColor, marginTop: index === 0 ? 0 : 8},
              ]}>
              {headingText}
            </Text>
          )
        }
        if (line.startsWith('> ')) {
          return (
            <View
              key={index}
              style={[
                a.pl_sm,
                a.py_2xs,
                {borderLeftWidth: 2, borderLeftColor: accentColor},
              ]}>
              <Text
                emoji
                style={[a.text_sm, a.leading_snug, {color: textColor}]}>
                {renderInlineFormatted(
                  line.slice(2),
                  textColor,
                  mutedColor,
                  accentColor,
                )}
              </Text>
            </View>
          )
        }
        const numberedMatch = line.match(/^(\d+)\.\s+(.*)$/)
        if (numberedMatch) {
          return (
            <View
              key={index}
              style={[a.flex_row, a.align_start, a.gap_xs, {paddingLeft: 2}]}>
              <Text
                style={[
                  a.text_sm,
                  a.font_bold,
                  {color: accentColor, minWidth: 18},
                ]}>
                {numberedMatch[1]}.
              </Text>
              <Text
                emoji
                style={[a.flex_1, a.text_sm, a.leading_snug, {color: textColor}]}>
                {renderInlineFormatted(
                  numberedMatch[2],
                  textColor,
                  mutedColor,
                  accentColor,
                )}
              </Text>
            </View>
          )
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <View
              key={index}
              style={[a.flex_row, a.align_start, a.gap_xs, {paddingLeft: 4}]}>
              <Text style={[a.text_sm, a.font_bold, {color: accentColor}]}>
                {'•'}
              </Text>
              <Text
                emoji
                style={[a.flex_1, a.text_sm, a.leading_snug, {color: textColor}]}>
                {renderInlineFormatted(
                  line.slice(2),
                  textColor,
                  mutedColor,
                  accentColor,
                )}
              </Text>
            </View>
          )
        }
        if (line === '---') {
          return (
            <View
              key={index}
              style={{height: 1, backgroundColor: borderColor, marginVertical: 4}}
            />
          )
        }
        return (
          <Text
            key={index}
            emoji
            style={[a.text_sm, a.leading_snug, {color: textColor}]}>
            {renderInlineFormatted(line, textColor, mutedColor, accentColor)}
          </Text>
        )
      })}
    </View>
  )
}

export function QuantyScreen() {
  const t = useTheme()
  const colors = useMemo(
    () => getQuantWaveColors(t.scheme === 'dark'),
    [t.scheme],
  )
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute()
  const {currentAccount, hasSession} = useSession()
  const requireAuth = useRequireAuth()
  const {openComposer} = useOpenComposer()
  const {data: trendsData} = useGetTrendsQuery({limit: 8})

  const routeParams = useMemo<QuantyRouteParams>(() => {
    const raw = (route.params ?? {}) as QuantyRouteParams
    if (raw.prompt || raw.postText || raw.postUri || raw.authorHandle) {
      return raw
    }
    return readWebFallbackParams()
  }, [route.params])

  const trendingTopics = useMemo<QuantyTrendItem[]>(() => {
    const list = trendsData?.trends ?? []
    return list.map(item => ({
      topic: item.topic,
      displayName: item.displayName,
      description: item.description,
      link: item.link,
      category: item.category,
      postCount: item.postCount,
      status: item.status,
    }))
  }, [trendsData])

  const [mode, setMode] = useState<QuantyMode>(
    routeParams.postText ? 'deepsearch' : 'ask',
  )
  const [input, setInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<QuantOsStatus | null>(null)
  const [attachedPost, setAttachedPost] = useState<QuantyPostContext | null>(
    () =>
      routeParams.postText
        ? {
            uri: routeParams.postUri,
            text: routeParams.postText,
            authorHandle: routeParams.authorHandle,
          }
        : null,
  )

  // Live Network Briefing state (powers the immediately-alive Grok home view)
  const [briefing, setBriefing] = useState<LiveNetworkBriefing | null>(null)
  const [isLoadingBriefing, setIsLoadingBriefing] = useState(true)

  // OmniRoute BYO AI Key & Model Panel state
  const [showByoPanel, setShowByoPanel] = useState(false)
  const [byoDraft, setByoDraft] = useState<QuantyByoConfig>(() =>
    getQuantyByoConfig(),
  )
  const [revealKey, setRevealKey] = useState(false)
  const [isTestingByo, setIsTestingByo] = useState(false)
  const [byoTestFeedback, setByoTestFeedback] = useState<{
    ok: boolean
    message: string
  } | null>(null)

  const autoRunKeyRef = useRef<string | null>(null)
  const messagesRef = useRef<ChatMessage[]>(messages)
  messagesRef.current = messages
  const isSendingRef = useRef(isSending)
  isSendingRef.current = isSending
  const briefingTrendSigRef = useRef<string>('')

  const refreshStatus = useCallback(async () => {
    const next = await checkQuantOsStatus()
    setStatus(next)
  }, [])

  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  const loadBriefing = useCallback(
    async (trendsOverride?: QuantyTrendItem[]) => {
      setIsLoadingBriefing(true)
      try {
        const next = await fetchLiveNetworkBriefing(
          trendsOverride ?? trendingTopics,
        )
        setBriefing(next)
      } catch {
        // Keep previous briefing if refresh fails
      } finally {
        setIsLoadingBriefing(false)
      }
    },
    [trendingTopics],
  )

  // Immediately load Live Network Pulse Briefing on open and hydrate once trends arrive
  useEffect(() => {
    const sig = trendingTopics
      .slice(0, 5)
      .map(item => item.topic)
      .join('|')
    if (briefing && sig === briefingTrendSigRef.current) return
    if (briefing && !sig) return
    briefingTrendSigRef.current = sig
    void loadBriefing(trendingTopics)
  }, [briefing, loadBriefing, trendingTopics])

  const runQuery = useCallback(
    async (
      promptText: string,
      activeMode: QuantyMode,
      postCtx?: QuantyPostContext | null,
      options?: {resetThread?: boolean; feedUri?: string},
    ) => {
      const cleanPrompt =
        promptText.trim() ||
        (activeMode === 'pulse'
          ? "Summarize what's breaking right now on QuantWave"
          : '')
      if (!cleanPrompt || isSendingRef.current) return

      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: cleanPrompt,
        mode: activeMode,
        createdAt: new Date().toISOString(),
      }

      const baseHistory = options?.resetThread
        ? []
        : messagesRef.current.slice(-6).map(m => ({
            role: m.role,
            content: m.content,
          }))

      if (options?.resetThread) {
        setMessages([userMsg])
      } else {
        setMessages(prev => [...prev, userMsg])
      }
      setInput('')
      setIsSending(true)
      isSendingRef.current = true

      try {
        const res = await askQuanty({
          prompt: cleanPrompt,
          mode: activeMode,
          ownerId: currentAccount?.did || currentAccount?.handle || undefined,
          postContext: postCtx || undefined,
          history: baseHistory,
          trendingTopics,
          feedUri: options?.feedUri,
        })

        const assistantMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          mode: activeMode,
          origin: res.origin,
          provider: res.provider,
          latencyMs: res.latencyMs,
          citations: res.citations,
          suggestedWaveDraft: res.suggestedWaveDraft,
          createdAt: new Date().toISOString(),
        }

        setMessages(prev => [...prev, assistantMsg])
      } catch {
        Toast.show('Quanty could not complete that request. Please try again.', {
          type: 'error',
        })
      } finally {
        setIsSending(false)
        isSendingRef.current = false
      }
    },
    [currentAccount, trendingTopics],
  )

  // Auto-run when opened from ANY Wave card's sparkle button
  useEffect(() => {
    const key = `${routeParams.postUri || ''}|${routeParams.postText || ''}|${routeParams.prompt || ''}`
    if (!routeParams.postText && !routeParams.prompt) return
    if (autoRunKeyRef.current === key) return
    autoRunKeyRef.current = key

    const ctx: QuantyPostContext | null = routeParams.postText
      ? {
          uri: routeParams.postUri,
          text: routeParams.postText,
          authorHandle: routeParams.authorHandle,
        }
      : null
    setAttachedPost(ctx)

    const initialMode: QuantyMode = ctx ? 'deepsearch' : 'ask'
    setMode(initialMode)

    const autoPrompt =
      routeParams.prompt ||
      (ctx
        ? `Explain, fact-check, and summarize the context behind @${ctx.authorHandle || 'creator'}'s Wave`
        : '')

    if (autoPrompt) {
      void runQuery(autoPrompt, initialMode, ctx, {resetThread: Boolean(ctx)})
    }
  }, [
    routeParams.authorHandle,
    routeParams.postText,
    routeParams.postUri,
    routeParams.prompt,
    runQuery,
  ])

  const handleCopy = useCallback(async (text: string, label = 'Copied Quanty response') => {
    try {
      await setStringAsync(text)
      Toast.show(label, {type: 'success'})
    } catch {
      Toast.show('Unable to copy to clipboard', {type: 'warning'})
    }
  }, [])

  const handleSendAsWave = useCallback(
    (msg: ChatMessage) => {
      const draft = (
        msg.suggestedWaveDraft ||
        msg.content
          .replace(/^#{1,3}\s+/gm, '')
          .replace(/\*\*/g, '')
          .trim()
      ).slice(0, 280)

      if (!hasSession) {
        Toast.show('Sign in or create a QuantWave account to send this Wave.', {
          type: 'info',
        })
        requireAuth(() => {
          openComposer({text: draft, logContext: 'Other'})
        })
        return
      }

      openComposer({text: draft, logContext: 'Other'})
    },
    [hasSession, openComposer, requireAuth],
  )

  const handleOpenPostUri = useCallback(
    (rawUri?: string, fallbackHandle?: string) => {
      if (!rawUri) return
      try {
        const uri = new AtUri(rawUri)
        navigation.navigate('PostThread', {
          name: fallbackHandle || uri.host,
          rkey: uri.rkey,
        })
      } catch {
        // Ignore malformed URIs
      }
    },
    [navigation],
  )

  const handleOpenCitation = useCallback(
    (citation: QuantySourceCitation) => {
      handleOpenPostUri(citation.uri, citation.handle)
    },
    [handleOpenPostUri],
  )

  const handleSelectByoProvider = useCallback((provider: QuantyByoProvider) => {
    const meta = getByoProviderMeta(provider)
    setByoTestFeedback(null)
    setByoDraft(prev => ({
      ...prev,
      provider,
      model: meta.defaultModel,
      enabled: meta.requiresKey ? Boolean(prev.apiKey.trim()) : false,
    }))
  }, [])

  const handleSaveByo = useCallback(async () => {
    const meta = getByoProviderMeta(byoDraft.provider)
    if (meta.requiresKey && !byoDraft.apiKey.trim()) {
      Toast.show(`Enter your ${meta.shortLabel} API key to activate BYO mode.`, {
        type: 'warning',
      })
      return
    }
    const saved = saveQuantyByoConfig({
      ...byoDraft,
      enabled: meta.requiresKey,
    })
    setByoDraft(saved)
    await refreshStatus()
    Toast.show(
      meta.requiresKey
        ? `OmniRoute BYO activated (${meta.shortLabel} · ${saved.model})`
        : 'Switched to Local QuantRouter (:4003) + ATProto Live Grounded',
      {type: 'success'},
    )
    setShowByoPanel(false)
  }, [byoDraft, refreshStatus])

  const handleTestByo = useCallback(async () => {
    setIsTestingByo(true)
    setByoTestFeedback(null)
    try {
      const result = await testByoConnection({
        ...byoDraft,
        enabled: true,
      })
      setByoTestFeedback({ok: result.ok, message: result.message})
    } finally {
      setIsTestingByo(false)
    }
  }, [byoDraft])

  const handleClearByo = useCallback(async () => {
    const cleared = clearQuantyByoConfig()
    setByoDraft(cleared)
    setByoTestFeedback(null)
    await refreshStatus()
    Toast.show('Cleared BYO key — running in ATProto Live Grounded mode', {
      type: 'info',
    })
  }, [refreshStatus])

  const currentModeConfig =
    MODE_OPTIONS.find(m => m.id === mode) || MODE_OPTIONS[0]

  const activeByoMeta = getByoProviderMeta(byoDraft.provider)
  const isByoActive = Boolean(status?.byoActive || hasActiveByoKey())
  const isLlmLive = Boolean(
    isByoActive || status?.router.online || status?.ai.online,
  )
  const statusLabel = status?.modeLabel || 'ATProto Live Grounded'

  const focusedContextLines = useMemo(() => {
    if (!attachedPost?.text) return []
    return attachedPost.text
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
  }, [attachedPost])

  return (
    <Layout.Screen
      testID="quantyScreen"
      style={{backgroundColor: colors.bg}}>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <View style={[a.flex_row, a.align_center, a.gap_xs]}>
            <SparkleIcon size="md" fill={colors.accent} />
            <Layout.Header.TitleText style={{color: colors.text}}>
              Quanty AI
            </Layout.Header.TitleText>
          </View>
          <Layout.Header.SubtitleText>
            {status?.byoProviderLabel
              ? `OmniRoute BYO · ${status.byoProviderLabel}`
              : currentModeConfig.subtitle}
          </Layout.Header.SubtitleText>
        </Layout.Header.Content>

        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh Quanty engine status"
            onPress={() => void refreshStatus()}
            style={[
              a.flex_row,
              a.align_center,
              a.gap_xs,
              a.px_sm,
              a.py_2xs,
              a.rounded_full,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: isLlmLive ? colors.rewave : colors.accent,
              }}
            />
            <Text style={[a.text_xs, a.font_semi_bold, {color: colors.text}]}>
              {statusLabel}
            </Text>
          </Pressable>

          <Pressable
            testID="quantyByoSettingsBtn"
            accessibilityRole="button"
            accessibilityLabel="Configure OmniRoute BYO AI Key"
            onPress={() => {
              setByoDraft(getQuantyByoConfig())
              setByoTestFeedback(null)
              setShowByoPanel(prev => !prev)
            }}
            style={[
              a.flex_row,
              a.align_center,
              a.gap_xs,
              a.px_sm,
              a.py_2xs,
              a.rounded_full,
              {
                backgroundColor:
                  showByoPanel || isByoActive
                    ? colors.accentSubtle
                    : colors.card,
                borderWidth: 1,
                borderColor:
                  showByoPanel || isByoActive ? colors.accent : colors.border,
              },
            ]}>
            {isByoActive ? (
              <KeyIcon size="xs" fill={colors.accent} />
            ) : (
              <SettingsIcon size="xs" fill={colors.text} />
            )}
            <Text
              style={[
                a.text_xs,
                a.font_bold,
                {color: showByoPanel || isByoActive ? colors.accent : colors.text},
              ]}>
              BYO Key
            </Text>
          </Pressable>
        </View>
      </Layout.Header.Outer>

      <Layout.Content
        style={{backgroundColor: colors.bg}}
        contentContainerStyle={[a.p_md, a.gap_md, {paddingBottom: 120}]}>
        {/* Inline OmniRoute BYO AI Key & Model Selector Panel */}
        {showByoPanel && (
          <View
            testID="quantyByoPanel"
            style={[
              a.p_md,
              a.rounded_lg,
              a.gap_md,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.accent,
              },
            ]}>
            <View
              style={[
                a.flex_row,
                a.align_center,
                a.justify_between,
                a.gap_sm,
              ]}>
              <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_1]}>
                <KeyIcon size="sm" fill={colors.accent} />
                <View style={[a.flex_1]}>
                  <Text style={[a.text_sm, a.font_bold, {color: colors.text}]}>
                    OmniRoute BYO AI Engine
                  </Text>
                  <Text style={[a.text_xs, {color: colors.muted}]}>
                    Bring your own API key for frontier LLM synthesis layered over live ATProto Waves
                  </Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close BYO Key settings"
                onPress={() => setShowByoPanel(false)}
                hitSlop={8}>
                <CloseIcon size="xs" fill={colors.muted} />
              </Pressable>
            </View>

            {/* Provider Pills */}
            <View style={[a.gap_xs]}>
              <Text style={[a.text_xs, a.font_semi_bold, {color: colors.muted}]}>
                PROVIDER
              </Text>
              <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                {QUANTY_BYO_PROVIDERS.map(prov => {
                  const selected = byoDraft.provider === prov.id
                  return (
                    <Pressable
                      key={prov.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${prov.label}`}
                      onPress={() => handleSelectByoProvider(prov.id)}
                      style={[
                        a.px_sm,
                        a.py_xs,
                        a.rounded_full,
                        {
                          backgroundColor: selected
                            ? colors.ctaBg
                            : colors.surface,
                          borderWidth: 1,
                          borderColor: selected ? colors.ctaBg : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          a.text_xs,
                          a.font_bold,
                          {color: selected ? colors.ctaText : colors.text},
                        ]}>
                        {prov.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
              <Text style={[a.text_xs, {color: colors.muted}]}>
                {activeByoMeta.note}
              </Text>
            </View>

            {/* Model Selector */}
            <View style={[a.gap_xs]}>
              <Text style={[a.text_xs, a.font_semi_bold, {color: colors.muted}]}>
                MODEL
              </Text>
              <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                {activeByoMeta.models.map(modelName => {
                  const selected = byoDraft.model === modelName
                  return (
                    <Pressable
                      key={modelName}
                      accessibilityRole="button"
                      accessibilityLabel={`Select model ${modelName}`}
                      onPress={() =>
                        setByoDraft(prev => ({...prev, model: modelName}))
                      }
                      style={[
                        a.px_sm,
                        a.py_2xs,
                        a.rounded_full,
                        {
                          backgroundColor: selected
                            ? colors.accentSubtle
                            : colors.surface,
                          borderWidth: 1,
                          borderColor: selected ? colors.accent : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          a.text_xs,
                          a.font_semi_bold,
                          {color: selected ? colors.accent : colors.text},
                        ]}>
                        {modelName}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
              {activeByoMeta.requiresKey && (
                <TextInput
                  value={byoDraft.model}
                  onChangeText={val =>
                    setByoDraft(prev => ({...prev, model: val}))
                  }
                  placeholder={activeByoMeta.defaultModel}
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    a.text_xs,
                    a.px_sm,
                    a.py_xs,
                    a.rounded_md,
                    {
                      color: colors.text,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                    web({outlineStyle: 'none'} as any),
                  ]}
                />
              )}
            </View>

            {/* API Key Input */}
            {activeByoMeta.requiresKey && (
              <View style={[a.gap_xs]}>
                <View
                  style={[a.flex_row, a.align_center, a.justify_between]}>
                  <Text
                    style={[a.text_xs, a.font_semi_bold, {color: colors.muted}]}>
                    API KEY (STORED LOCALLY IN BROWSER)
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      revealKey ? 'Hide API key' : 'Show API key'
                    }
                    onPress={() => setRevealKey(prev => !prev)}>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        {color: colors.accent},
                      ]}>
                      {revealKey ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  value={byoDraft.apiKey}
                  onChangeText={val =>
                    setByoDraft(prev => ({
                      ...prev,
                      apiKey: val,
                      enabled: Boolean(val.trim()),
                    }))
                  }
                  placeholder={activeByoMeta.placeholder}
                  placeholderTextColor={colors.muted}
                  secureTextEntry={!revealKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    a.text_sm,
                    a.px_sm,
                    a.py_sm,
                    a.rounded_md,
                    {
                      color: colors.text,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                    web({outlineStyle: 'none'} as any),
                  ]}
                />
              </View>
            )}

            {/* Local QuantOS Gateway Health Strip */}
            <View
              style={[
                a.flex_row,
                a.flex_wrap,
                a.align_center,
                a.gap_sm,
                a.p_sm,
                a.rounded_md,
                {
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <Text style={[a.text_xs, {color: colors.muted}]}>
                QuantRouter :4003:{' '}
                <Text
                  style={[
                    a.text_xs,
                    a.font_bold,
                    {
                      color: status?.router.online
                        ? colors.rewave
                        : colors.muted,
                    },
                  ]}>
                  {status?.router.online ? 'Online' : 'Offline'}
                </Text>
              </Text>
              <Text style={[a.text_xs, {color: colors.muted}]}>·</Text>
              <Text style={[a.text_xs, {color: colors.muted}]}>
                QuantAI :4240:{' '}
                <Text
                  style={[
                    a.text_xs,
                    a.font_bold,
                    {
                      color: status?.ai.online ? colors.rewave : colors.muted,
                    },
                  ]}>
                  {status?.ai.online ? 'Online' : 'Offline'}
                </Text>
              </Text>
              <Text style={[a.text_xs, {color: colors.muted}]}>·</Text>
              <Text style={[a.text_xs, {color: colors.muted}]}>
                ATProto Grounding:{' '}
                <Text style={[a.text_xs, a.font_bold, {color: colors.rewave}]}>
                  Live
                </Text>
              </Text>
            </View>

            {/* Test Result Banner */}
            {byoTestFeedback && (
              <View
                style={[
                  a.p_sm,
                  a.rounded_md,
                  {
                    backgroundColor: byoTestFeedback.ok
                      ? colors.rewaveSubtle
                      : colors.surface,
                    borderWidth: 1,
                    borderColor: byoTestFeedback.ok
                      ? colors.rewave
                      : colors.danger,
                  },
                ]}>
                <Text
                  style={[
                    a.text_xs,
                    a.font_semi_bold,
                    {
                      color: byoTestFeedback.ok ? colors.rewave : colors.danger,
                    },
                  ]}>
                  {byoTestFeedback.message}
                </Text>
              </View>
            )}

            {/* BYO Action Row */}
            <View style={[a.flex_row, a.flex_wrap, a.align_center, a.gap_xs]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save and activate OmniRoute BYO configuration"
                onPress={() => void handleSaveByo()}
                style={[
                  a.flex_row,
                  a.align_center,
                  a.gap_xs,
                  a.px_md,
                  a.py_xs,
                  a.rounded_full,
                  {backgroundColor: colors.ctaBg},
                ]}>
                <CheckIcon size="xs" fill={colors.ctaText} />
                <Text
                  style={[a.text_xs, a.font_bold, {color: colors.ctaText}]}>
                  Save & Activate
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Test AI provider connection"
                disabled={isTestingByo}
                onPress={() => void handleTestByo()}
                style={[
                  a.flex_row,
                  a.align_center,
                  a.gap_xs,
                  a.px_md,
                  a.py_xs,
                  a.rounded_full,
                  {
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    opacity: isTestingByo ? 0.6 : 1,
                  },
                ]}>
                {isTestingByo ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : (
                  <ZapIcon size="xs" fill={colors.accent} />
                )}
                <Text
                  style={[a.text_xs, a.font_semi_bold, {color: colors.text}]}>
                  {isTestingByo ? 'Testing...' : 'Test Connection'}
                </Text>
              </Pressable>

              {isByoActive && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear saved BYO key"
                  onPress={() => void handleClearByo()}
                  style={[
                    a.px_sm,
                    a.py_xs,
                    a.rounded_full,
                    {
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[a.text_xs, {color: colors.muted}]}>
                    Clear Key
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {/* Mode Selector Tabs */}
        <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
          {MODE_OPTIONS.map(option => {
            const active = mode === option.id
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                onPress={() => {
                  setMode(option.id)
                  if (option.id === 'pulse' && messages.length === 0) {
                    void runQuery(
                      "Summarize what's breaking right now on QuantWave",
                      'pulse',
                      attachedPost,
                    )
                  }
                }}
                style={[
                  a.flex_row,
                  a.align_center,
                  a.gap_xs,
                  a.px_md,
                  a.py_xs,
                  a.rounded_full,
                  {
                    backgroundColor: active ? colors.ctaBg : colors.card,
                    borderWidth: 1,
                    borderColor: active ? colors.ctaBg : colors.border,
                  },
                ]}>
                {option.id === 'ask' && (
                  <SparkleIcon
                    size="xs"
                    fill={active ? colors.ctaText : colors.accent}
                  />
                )}
                {option.id === 'deepsearch' && (
                  <SearchIcon
                    size="xs"
                    fill={active ? colors.ctaText : colors.accent}
                  />
                )}
                {option.id === 'drafter' && (
                  <DraftIcon
                    size="xs"
                    fill={active ? colors.ctaText : colors.accent}
                  />
                )}
                {option.id === 'pulse' && (
                  <TrendingIcon
                    size="xs"
                    fill={active ? colors.ctaText : colors.accent}
                  />
                )}
                <Text
                  style={[
                    a.text_xs,
                    a.font_bold,
                    {color: active ? colors.ctaText : colors.text},
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {/* Focused Wave Context Card (Rich primary + quoted + link + alt preview) */}
        {attachedPost && (
          <View
            testID="quantyFocusedWaveCard"
            style={[
              a.p_md,
              a.rounded_lg,
              a.gap_xs,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.accent,
              },
            ]}>
            <View
              style={[
                a.flex_row,
                a.align_center,
                a.justify_between,
                a.gap_sm,
              ]}>
              <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_1]}>
                <SparkleIcon size="xs" fill={colors.accent} />
                <Text
                  numberOfLines={1}
                  style={[a.text_xs, a.font_bold, {color: colors.accent}]}>
                  Focused Wave Context
                  {attachedPost.authorHandle
                    ? ` · @${attachedPost.authorHandle}`
                    : ''}
                </Text>
              </View>
              <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                {attachedPost.uri && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open original Wave"
                    onPress={() =>
                      handleOpenPostUri(
                        attachedPost.uri,
                        attachedPost.authorHandle,
                      )
                    }>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        {color: colors.accent},
                      ]}>
                      View Wave
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove Wave context"
                  onPress={() => setAttachedPost(null)}
                  hitSlop={8}>
                  <CloseIcon size="xs" fill={colors.muted} />
                </Pressable>
              </View>
            </View>
            <View style={[a.gap_2xs]}>
              {focusedContextLines.slice(0, 4).map((line, idx) => {
                const isEmbeddedMeta =
                  /^(Quoted\s+@|Link:|Image alt:|Video alt:|Feed:|List:)/i.test(
                    line,
                  )
                return (
                  <Text
                    key={idx}
                    emoji
                    numberOfLines={idx === 0 ? 3 : 2}
                    style={[
                      isEmbeddedMeta ? a.text_xs : a.text_sm,
                      a.leading_snug,
                      isEmbeddedMeta
                        ? {
                            color: colors.muted,
                            paddingLeft: 8,
                            borderLeftWidth: 2,
                            borderLeftColor: colors.border,
                          }
                        : {color: colors.text},
                    ]}>
                    {line}
                  </Text>
                )
              })}
            </View>
          </View>
        )}

        {/* Grok-Style Alive Welcome State (shown when no chat messages yet) */}
        {messages.length === 0 && (
          <View style={[a.gap_md]}>
            {/* Hero Banner */}
            <View
              style={[
                a.p_lg,
                a.rounded_lg,
                a.gap_sm,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <View
                style={[
                  a.flex_row,
                  a.align_center,
                  a.justify_between,
                  a.gap_sm,
                ]}>
                <View style={[a.flex_row, a.align_center, a.gap_sm, a.flex_1]}>
                  <View
                    style={[
                      a.align_center,
                      a.justify_center,
                      a.rounded_full,
                      {
                        width: 42,
                        height: 42,
                        backgroundColor: colors.accentSubtle,
                      },
                    ]}>
                    <SparkleIcon size="md" fill={colors.accent} />
                  </View>
                  <View style={[a.flex_1]}>
                    <Text
                      style={[a.text_lg, a.font_bold, {color: colors.text}]}>
                      Quanty · Real-Time Intelligence
                    </Text>
                    <Text style={[a.text_xs, {color: colors.muted}]}>
                      Live ATProto signal synthesis, claim verification & Wave drafting
                    </Text>
                  </View>
                </View>

                {!isLlmLive && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Connect a BYO AI Key"
                    onPress={() => setShowByoPanel(true)}
                    style={[
                      a.flex_row,
                      a.align_center,
                      a.gap_xs,
                      a.px_sm,
                      a.py_xs,
                      a.rounded_full,
                      {
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}>
                    <KeyIcon size="xs" fill={colors.accent} />
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        {color: colors.text},
                      ]}>
                      Plug in API Key
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Live Network Pulse Card (Auto-loaded on open!) */}
            <View
              testID="quantyLivePulseCard"
              style={[
                a.p_md,
                a.rounded_lg,
                a.gap_sm,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <View
                style={[
                  a.flex_row,
                  a.align_center,
                  a.justify_between,
                  a.gap_sm,
                ]}>
                <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.rewave,
                    }}
                  />
                  <Text style={[a.text_sm, a.font_bold, {color: colors.text}]}>
                    Live Network Pulse
                  </Text>
                  <View
                    style={[
                      a.px_xs,
                      a.rounded_full,
                      {
                        backgroundColor: colors.rewaveSubtle,
                        paddingVertical: 2,
                      },
                    ]}>
                    <Text
                      style={[
                        a.text_2xs,
                        a.font_bold,
                        {color: colors.rewave},
                      ]}>
                      LIVE
                    </Text>
                  </View>
                </View>

                <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Refresh live network pulse"
                    onPress={() => void loadBriefing(trendingTopics)}
                    style={[
                      a.p_xs,
                      a.rounded_full,
                      {
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}>
                    <RefreshIcon size="xs" fill={colors.muted} />
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Generate full Pulse briefing"
                    onPress={() => {
                      setMode('pulse')
                      void runQuery(
                        "Summarize what's breaking right now across the top live stories",
                        'pulse',
                        attachedPost,
                      )
                    }}
                    style={[
                      a.px_sm,
                      a.py_2xs,
                      a.rounded_full,
                      {backgroundColor: colors.ctaBg},
                    ]}>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_bold,
                        {color: colors.ctaText},
                      ]}>
                      Full Briefing
                    </Text>
                  </Pressable>
                </View>
              </View>

              {isLoadingBriefing && !briefing ? (
                <View
                  style={[
                    a.flex_row,
                    a.align_center,
                    a.gap_sm,
                    a.py_md,
                  ]}>
                  <ActivityIndicator size="small" color={colors.accent} />
                  <Text style={[a.text_xs, {color: colors.muted}]}>
                    Scanning live ATProto trends and top Waves...
                  </Text>
                </View>
              ) : (
                <View style={[a.gap_xs]}>
                  {(briefing?.stories ?? []).map((story, idx) => (
                    <Pressable
                      key={story.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Ask Quanty about ${story.headline}`}
                      onPress={() => {
                        setMode('ask')
                        void runQuery(story.prompt, 'ask', attachedPost, {
                          feedUri: story.feedUri,
                        })
                      }}
                      style={[
                        a.p_sm,
                        a.rounded_md,
                        a.gap_2xs,
                        {
                          backgroundColor: colors.bg,
                          borderWidth: 1,
                          borderColor: colors.border,
                        },
                        web({cursor: 'pointer'}),
                      ]}>
                      <View
                        style={[
                          a.flex_row,
                          a.align_center,
                          a.justify_between,
                          a.gap_xs,
                        ]}>
                        <View
                          style={[
                            a.flex_row,
                            a.align_center,
                            a.gap_xs,
                            a.flex_1,
                          ]}>
                          <Text
                            style={[
                              a.text_xs,
                              a.font_bold,
                              {color: colors.accent},
                            ]}>
                            {idx + 1}.
                          </Text>
                          <Text
                            emoji
                            numberOfLines={1}
                            style={[
                              a.text_sm,
                              a.font_bold,
                              a.flex_1,
                              {color: colors.text},
                            ]}>
                            {story.headline}
                          </Text>
                        </View>
                        <Text style={[a.text_2xs, {color: colors.muted}]}>
                          {[
                            story.category,
                            story.postCount
                              ? `${formatCompact(story.postCount)} waves`
                              : story.totalEngagement > 0
                                ? `${formatCompact(story.totalEngagement)} engagements`
                                : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'Tap for briefing'}
                        </Text>
                      </View>
                      <Text
                        emoji
                        numberOfLines={2}
                        style={[
                          a.text_xs,
                          a.leading_snug,
                          {color: colors.muted},
                        ]}>
                        {story.summary}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* 4 Crisp Grok-Style Quick-Action Starter Cards */}
            <View style={[a.gap_xs]}>
              <Text style={[a.text_xs, a.font_semi_bold, {color: colors.muted}]}>
                QUICK INTELLIGENCE ACTIONS
              </Text>
              <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
                {GROK_STARTER_CARDS.map(card => (
                  <Pressable
                    key={card.id}
                    accessibilityRole="button"
                    accessibilityLabel={card.title}
                    onPress={() => {
                      setMode(card.mode)
                      void runQuery(card.prompt, card.mode, attachedPost)
                    }}
                    style={[
                      a.p_md,
                      a.rounded_lg,
                      a.gap_xs,
                      {
                        flexGrow: 1,
                        flexBasis: 240,
                        backgroundColor: colors.card,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                      web({cursor: 'pointer'}),
                    ]}>
                    <View
                      style={[
                        a.flex_row,
                        a.align_center,
                        a.justify_between,
                        a.gap_xs,
                      ]}>
                      <View
                        style={[
                          a.px_xs,
                          a.rounded_full,
                          {
                            backgroundColor: colors.accentSubtle,
                            paddingVertical: 2,
                          },
                        ]}>
                        <Text
                          style={[
                            a.text_2xs,
                            a.font_bold,
                            {color: colors.accent},
                          ]}>
                          {card.badge}
                        </Text>
                      </View>
                      {card.mode === 'pulse' && (
                        <TrendingIcon size="xs" fill={colors.accent} />
                      )}
                      {card.mode === 'deepsearch' && (
                        <ShieldIcon size="xs" fill={colors.accent} />
                      )}
                      {card.mode === 'drafter' && (
                        <DraftIcon size="xs" fill={colors.accent} />
                      )}
                      {card.mode === 'ask' && (
                        <SparkleIcon size="xs" fill={colors.accent} />
                      )}
                    </View>
                    <Text
                      style={[
                        a.text_sm,
                        a.font_bold,
                        a.leading_snug,
                        {color: colors.text},
                      ]}>
                      {card.title}
                    </Text>
                    <Text
                      style={[
                        a.text_xs,
                        a.leading_snug,
                        {color: colors.muted},
                      ]}>
                      {card.description}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Chat Thread */}
        <View style={[a.gap_md]}>
          {messages.map((msg, msgIdx) => {
            if (msg.role === 'user') {
              return (
                <View key={msg.id} style={[a.align_end]}>
                  <View
                    style={[
                      a.px_md,
                      a.py_sm,
                      a.rounded_lg,
                      {
                        maxWidth: '88%',
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Text
                      emoji
                      style={[a.text_sm, a.leading_snug, {color: colors.text}]}>
                      {msg.content}
                    </Text>
                  </View>
                </View>
              )
            }

            const engineBadge =
              msg.origin === 'byo-llm'
                ? `BYO LLM${msg.provider ? ` · ${msg.provider}` : ''}`
                : msg.origin === 'quant-router'
                  ? `QuantRouter${msg.provider ? ` · ${msg.provider}` : ''}`
                  : msg.origin === 'quant-ai'
                    ? 'QuantAI Live'
                    : 'ATProto Live Grounded'

            const isLatestAssistant = msgIdx === messages.length - 1

            return (
              <View
                key={msg.id}
                style={[
                  a.p_md,
                  a.rounded_lg,
                  a.gap_md,
                  {
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                ]}>
                <View
                  style={[
                    a.flex_row,
                    a.align_center,
                    a.justify_between,
                    a.gap_xs,
                  ]}>
                  <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_1]}>
                    <SparkleIcon size="xs" fill={colors.accent} />
                    <Text
                      style={[a.text_xs, a.font_bold, {color: colors.text}]}>
                      Quanty
                    </Text>
                    <View
                      style={[
                        a.px_xs,
                        a.rounded_full,
                        {
                          backgroundColor:
                            msg.origin === 'local-atproto'
                              ? colors.accentSubtle
                              : colors.rewaveSubtle,
                          paddingVertical: 2,
                        },
                      ]}>
                      <Text
                        numberOfLines={1}
                        style={[
                          a.text_2xs,
                          a.font_bold,
                          {
                            color:
                              msg.origin === 'local-atproto'
                                ? colors.accent
                                : colors.rewave,
                          },
                        ]}>
                        {engineBadge}
                      </Text>
                    </View>
                  </View>
                  {typeof msg.latencyMs === 'number' && (
                    <Text style={[a.text_xs, {color: colors.muted}]}>
                      {msg.latencyMs}ms
                    </Text>
                  )}
                </View>

                <FormattedQuantyText
                  content={msg.content}
                  textColor={colors.text}
                  mutedColor={colors.muted}
                  accentColor={colors.accent}
                  borderColor={colors.border}
                />

                {/* Ready-to-Post Draft Preview Box */}
                {msg.suggestedWaveDraft && (
                  <View
                    style={[
                      a.p_sm,
                      a.rounded_md,
                      a.gap_2xs,
                      {
                        backgroundColor: colors.bg,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}>
                    <View
                      style={[
                        a.flex_row,
                        a.align_center,
                        a.justify_between,
                      ]}>
                      <Text
                        style={[
                          a.text_2xs,
                          a.font_bold,
                          {color: colors.accent},
                        ]}>
                        READY-TO-POST WAVE DRAFT
                      </Text>
                      <Text style={[a.text_2xs, {color: colors.muted}]}>
                        {msg.suggestedWaveDraft.length}/280
                      </Text>
                    </View>
                    <Text
                      emoji
                      style={[a.text_xs, a.leading_snug, {color: colors.text}]}>
                      {msg.suggestedWaveDraft}
                    </Text>
                  </View>
                )}

                {/* Action Row: Copy + 1-Click Send as Wave */}
                <View
                  style={[
                    a.flex_row,
                    a.flex_wrap,
                    a.align_center,
                    a.gap_sm,
                    a.pt_xs,
                    {borderTopWidth: 1, borderTopColor: colors.border},
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Copy response"
                    onPress={() => void handleCopy(msg.content)}
                    style={[
                      a.flex_row,
                      a.align_center,
                      a.gap_xs,
                      a.px_sm,
                      a.py_xs,
                      a.rounded_full,
                      {
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}>
                    <CopyIcon size="xs" fill={colors.text} />
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        {color: colors.text},
                      ]}>
                      Copy
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send as Wave"
                    onPress={() => handleSendAsWave(msg)}
                    style={[
                      a.flex_row,
                      a.align_center,
                      a.gap_xs,
                      a.px_md,
                      a.py_xs,
                      a.rounded_full,
                      {backgroundColor: colors.ctaBg},
                    ]}>
                    <SendIcon size="xs" fill={colors.ctaText} />
                    <Text
                      style={[
                        a.text_xs,
                        a.font_bold,
                        {color: colors.ctaText},
                      ]}>
                      {msg.mode === 'drafter'
                        ? 'Open in Wave Composer'
                        : 'Send as Wave'}
                    </Text>
                  </Pressable>
                </View>

                {/* Instant Follow-Up Action Chips */}
                {isLatestAssistant && !isSending && (
                  <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                    {FOLLOW_UP_CHIPS.map(chip => (
                      <Pressable
                        key={chip.label}
                        accessibilityRole="button"
                        accessibilityLabel={chip.label}
                        onPress={() => {
                          setMode(chip.mode)
                          void runQuery(chip.prompt, chip.mode, attachedPost)
                        }}
                        style={[
                          a.px_sm,
                          a.py_2xs,
                          a.rounded_full,
                          {
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.border,
                          },
                          web({cursor: 'pointer'}),
                        ]}>
                        <Text
                          style={[
                            a.text_xs,
                            a.font_semi_bold,
                            {color: colors.accent},
                          ]}>
                          {chip.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}

                {/* Clickable Live ATProto Source Citations */}
                {msg.citations && msg.citations.length > 0 && (
                  <View style={[a.gap_xs, a.pt_xs]}>
                    <Text
                      style={[
                        a.text_xs,
                        a.font_semi_bold,
                        {color: colors.muted},
                      ]}>
                      LIVE ATPROTO SOURCES ({msg.citations.length})
                    </Text>
                    <View style={[a.gap_xs]}>
                      {msg.citations.slice(0, 5).map(cite => (
                        <Pressable
                          key={cite.uri}
                          accessibilityRole="button"
                          accessibilityLabel={`Open Wave by @${cite.handle}`}
                          onPress={() => handleOpenCitation(cite)}
                          style={[
                            a.p_sm,
                            a.rounded_md,
                            a.gap_2xs,
                            {
                              backgroundColor: colors.bg,
                              borderWidth: 1,
                              borderColor: colors.border,
                            },
                            web({cursor: 'pointer'}),
                          ]}>
                          <View
                            style={[
                              a.flex_row,
                              a.align_center,
                              a.justify_between,
                              a.gap_xs,
                            ]}>
                            <Text
                              emoji
                              numberOfLines={1}
                              style={[
                                a.text_xs,
                                a.font_bold,
                                a.flex_1,
                                {color: colors.accent},
                              ]}>
                              {cite.displayName} @{cite.handle}
                              {cite.isVerified ? ' ✓' : ''}
                            </Text>
                            <Text style={[a.text_xs, {color: colors.muted}]}>
                              {formatCompact(cite.likeCount)} likes ·{' '}
                              {formatCompact(cite.repostCount)} rewaves
                            </Text>
                          </View>
                          <Text
                            emoji
                            numberOfLines={2}
                            style={[
                              a.text_xs,
                              a.leading_snug,
                              {color: colors.text},
                            ]}>
                            {cite.text}
                          </Text>
                          {cite.externalDomain && (
                            <Text
                              numberOfLines={1}
                              style={[a.text_2xs, {color: colors.muted}]}>
                              Source domain: {cite.externalDomain}
                            </Text>
                          )}
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )
          })}

          {isSending && (
            <View
              style={[
                a.flex_row,
                a.align_center,
                a.gap_sm,
                a.p_md,
                a.rounded_lg,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={[a.text_sm, {color: colors.muted}]}>
                Quanty is scanning live ATProto Waves and synthesizing...
              </Text>
            </View>
          )}
        </View>

        {/* Composer Input Bar */}
        <View
          style={[
            a.p_sm,
            a.rounded_lg,
            a.gap_sm,
            {
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={currentModeConfig.placeholder}
            placeholderTextColor={colors.muted}
            multiline={false}
            returnKeyType="send"
            onSubmitEditing={() => void runQuery(input, mode, attachedPost)}
            style={[
              a.text_md,
              a.px_sm,
              a.py_xs,
              a.rounded_md,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                minHeight: 42,
              },
              web({outlineStyle: 'none'} as any),
            ]}
          />
          <View
            style={[a.flex_row, a.align_center, a.justify_between, a.px_xs]}>
            <Text style={[a.text_xs, {color: colors.muted}]}>
              Press Enter · {currentModeConfig.label}
            </Text>
            <View style={[a.flex_row, a.align_center, a.gap_xs]}>
              {messages.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="New Quanty session"
                  onPress={() => {
                    setMessages([])
                    setAttachedPost(null)
                  }}
                  style={[
                    a.px_sm,
                    a.py_xs,
                    a.rounded_full,
                    {
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[a.text_xs, {color: colors.muted}]}>
                    New Chat
                  </Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send prompt to Quanty"
                disabled={isSending || (!input.trim() && mode !== 'pulse')}
                onPress={() => void runQuery(input, mode, attachedPost)}
                style={[
                  a.flex_row,
                  a.align_center,
                  a.gap_xs,
                  a.px_md,
                  a.py_xs,
                  a.rounded_full,
                  {
                    backgroundColor: colors.ctaBg,
                    opacity:
                      isSending || (!input.trim() && mode !== 'pulse')
                        ? 0.45
                        : 1,
                  },
                ]}>
                <SparkleIcon size="xs" fill={colors.ctaText} />
                <Text
                  style={[a.text_xs, a.font_bold, {color: colors.ctaText}]}>
                  Ask Quanty
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
