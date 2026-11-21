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
  getQuantWaveColors,
  type QuantOsStatus,
  type QuantyEngineOrigin,
  type QuantyMode,
  type QuantyPostContext,
  type QuantySourceCitation,
  type QuantyTrendItem,
} from '#/lib/quantos/client'
import {type NavigationProp} from '#/lib/routes/types'
import {useGetTrendsQuery} from '#/state/queries/trending/useGetTrendsQuery'
import {useSession} from '#/state/session'
import {atoms as a, useTheme, web} from '#/alf'
import {Clipboard_Stroke2_Corner2_Rounded as CopyIcon} from '#/components/icons/Clipboard'
import {MagnifyingGlass_Stroke2_Corner0_Rounded as SearchIcon} from '#/components/icons/MagnifyingGlass'
import {PaperPlane_Stroke2_Corner0_Rounded as SendIcon} from '#/components/icons/PaperPlane'
import {PencilLine_Stroke2_Corner0_Rounded as DraftIcon} from '#/components/icons/Pencil'
import {Sparkle_Stroke2_Corner0_Rounded as SparkleIcon} from '#/components/icons/Sparkle'
import {TimesLarge_Stroke2_Corner0_Rounded as CloseIcon} from '#/components/icons/Times'
import {Trending2_Stroke2_Corner2_Rounded as TrendingIcon} from '#/components/icons/Trending'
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
    subtitle: 'Real-time Q&A grounded in live Waves',
    placeholder: 'Ask Quanty anything happening on the network...',
  },
  {
    id: 'deepsearch',
    label: 'DeepSearch / Fact-Check',
    subtitle: 'Verify claims against live ATProto sources',
    placeholder: 'Paste a claim, headline, or Wave to fact-check...',
  },
  {
    id: 'drafter',
    label: 'Wave Drafter',
    subtitle: 'Craft punchy Waves & threads',
    placeholder: 'Describe the Wave or thread you want to draft...',
  },
  {
    id: 'pulse',
    label: 'Pulse Summary',
    subtitle: 'Synthesize live trending conversations',
    placeholder: 'Focus on a trend or leave blank for full Pulse...',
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
}: {
  content: string
  textColor: string
  mutedColor: string
  accentColor: string
}) {
  const lines = content.split('\n')
  return (
    <View style={[a.gap_xs]}>
      {lines.map((rawLine, index) => {
        const line = rawLine.trimEnd()
        if (!line.trim()) {
          return <View key={index} style={{height: 4}} />
        }
        if (line.startsWith('### ')) {
          return (
            <Text
              key={index}
              emoji
              style={[
                a.text_md,
                a.font_bold,
                a.leading_snug,
                {color: textColor, marginTop: index === 0 ? 0 : 6},
              ]}>
              {line.slice(4)}
            </Text>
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
  const {currentAccount} = useSession()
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

  const autoRunKeyRef = useRef<string | null>(null)

  const refreshStatus = useCallback(async () => {
    const next = await checkQuantOsStatus()
    setStatus(next)
  }, [])

  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  const runQuery = useCallback(
    async (
      promptText: string,
      activeMode: QuantyMode,
      postCtx?: QuantyPostContext | null,
    ) => {
      const cleanPrompt =
        promptText.trim() ||
        (activeMode === 'pulse'
          ? 'Summarize what is happening live on QuantWave right now'
          : '')
      if (!cleanPrompt || isSending) return

      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: cleanPrompt,
        mode: activeMode,
        createdAt: new Date().toISOString(),
      }

      setMessages(prev => [...prev, userMsg])
      setInput('')
      setIsSending(true)

      try {
        const history = messages.slice(-6).map(m => ({
          role: m.role,
          content: m.content,
        }))

        const res = await askQuanty({
          prompt: cleanPrompt,
          mode: activeMode,
          ownerId: currentAccount?.did || currentAccount?.handle || undefined,
          postContext: postCtx || undefined,
          history,
          trendingTopics,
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
      }
    },
    [currentAccount, isSending, messages, trendingTopics],
  )

  // Auto-run when opened from an inline "Ask Quanty" trigger on any Wave card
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
        ? `Explain and fact-check this Wave by @${ctx.authorHandle || 'creator'}`
        : '')

    if (autoPrompt) {
      void runQuery(autoPrompt, initialMode, ctx)
    }
  }, [
    routeParams.authorHandle,
    routeParams.postText,
    routeParams.postUri,
    routeParams.prompt,
    runQuery,
  ])

  const handleCopy = useCallback(async (text: string) => {
    try {
      await setStringAsync(text)
      Toast.show('Copied Quanty response', {type: 'success'})
    } catch {
      Toast.show('Unable to copy to clipboard', {type: 'warning'})
    }
  }, [])

  const handleSendAsWave = useCallback(
    (msg: ChatMessage) => {
      const draft =
        msg.suggestedWaveDraft ||
        msg.content
          .replace(/^###\s+/gm, '')
          .replace(/\*\*/g, '')
          .trim()
          .slice(0, 290)
      openComposer({text: draft, logContext: 'Other'})
    },
    [openComposer],
  )

  const handleOpenCitation = useCallback(
    (citation: QuantySourceCitation) => {
      try {
        const uri = new AtUri(citation.uri)
        navigation.navigate('PostThread', {
          name: citation.handle || uri.host,
          rkey: uri.rkey,
        })
      } catch {
        // Ignore malformed URIs
      }
    },
    [navigation],
  )

  const currentModeConfig =
    MODE_OPTIONS.find(m => m.id === mode) || MODE_OPTIONS[0]

  const isRouterOrAiLive = Boolean(status?.router.online || status?.ai.online)
  const statusLabel = status?.modeLabel || 'Checking QuantOS...'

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
            {currentModeConfig.subtitle}
          </Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh QuantOS engine status"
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
              backgroundColor: isRouterOrAiLive ? colors.rewave : colors.accent,
            }}
          />
          <Text style={[a.text_xs, a.font_semi_bold, {color: colors.text}]}>
            {statusLabel}
          </Text>
        </Pressable>
      </Layout.Header.Outer>

      <Layout.Content
        style={{backgroundColor: colors.bg}}
        contentContainerStyle={[a.p_md, a.gap_md, {paddingBottom: 120}]}>
        {/* Mode Selector Pills */}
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
                      'Summarize what is happening live on QuantWave right now',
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

        {/* Attached Wave Context Banner */}
        {attachedPost && (
          <View
            style={[
              a.p_md,
              a.rounded_md,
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
              <Text style={[a.text_xs, a.font_bold, {color: colors.accent}]}>
                Focused Wave Context
                {attachedPost.authorHandle
                  ? ` · @${attachedPost.authorHandle}`
                  : ''}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove Wave context"
                onPress={() => setAttachedPost(null)}
                hitSlop={8}>
                <CloseIcon size="xs" fill={colors.muted} />
              </Pressable>
            </View>
            <Text
              emoji
              numberOfLines={3}
              style={[a.text_sm, a.leading_snug, {color: colors.text}]}>
              {attachedPost.text}
            </Text>
          </View>
        )}

        {/* Empty State + Live Trend Quick Prompts */}
        {messages.length === 0 && (
          <View
            style={[
              a.p_lg,
              a.rounded_lg,
              a.gap_md,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}>
            <View style={[a.flex_row, a.align_center, a.gap_sm]}>
              <View
                style={[
                  a.align_center,
                  a.justify_center,
                  a.rounded_full,
                  {
                    width: 40,
                    height: 40,
                    backgroundColor: colors.accentSubtle,
                  },
                ]}>
                <SparkleIcon size="md" fill={colors.accent} />
              </View>
              <View style={[a.flex_1]}>
                <Text style={[a.text_lg, a.font_bold, {color: colors.text}]}>
                  Real-time intelligence on the open web
                </Text>
                <Text style={[a.text_xs, {color: colors.muted}]}>
                  Powered by QuantRouter BYO + live ATProto network grounding
                </Text>
              </View>
            </View>

            <View style={[a.gap_xs]}>
              <Text style={[a.text_xs, a.font_semi_bold, {color: colors.muted}]}>
                LIVE STARTERS
              </Text>
              <View style={[a.flex_row, a.flex_wrap, a.gap_xs]}>
                {(trendingTopics.length > 0
                  ? trendingTopics.slice(0, 4).map(trend => ({
                      label: `Pulse: ${trend.displayName || trend.topic}`,
                      prompt: `Summarize live Waves about ${trend.displayName || trend.topic}`,
                      targetMode: 'ask' as QuantyMode,
                    }))
                  : [
                      {
                        label: 'Summarize Live Pulse',
                        prompt:
                          'Summarize what is happening live on QuantWave right now',
                        targetMode: 'pulse' as QuantyMode,
                      },
                      {
                        label: 'Fact-Check AI News',
                        prompt: 'Fact-check the latest AI model releases on ATProto',
                        targetMode: 'deepsearch' as QuantyMode,
                      },
                      {
                        label: 'Draft a Launch Wave',
                        prompt:
                          'Draft a sharp Wave about building sovereign open-protocol apps',
                        targetMode: 'drafter' as QuantyMode,
                      },
                    ]
                ).map((starter, idx) => (
                  <Pressable
                    key={idx}
                    accessibilityRole="button"
                    accessibilityLabel={starter.label}
                    onPress={() => {
                      setMode(starter.targetMode)
                      void runQuery(
                        starter.prompt,
                        starter.targetMode,
                        attachedPost,
                      )
                    }}
                    style={[
                      a.px_md,
                      a.py_xs,
                      a.rounded_full,
                      {
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Text
                      emoji
                      style={[a.text_xs, a.font_semi_bold, {color: colors.text}]}>
                      {starter.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Chat Thread */}
        <View style={[a.gap_md]}>
          {messages.map(msg => {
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
              msg.origin === 'quant-router'
                ? `QuantRouter${msg.provider ? ` · ${msg.provider}` : ''}`
                : msg.origin === 'quant-ai'
                  ? 'QuantAI Live'
                  : 'ATProto Live Grounded'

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
                  <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                    <SparkleIcon size="xs" fill={colors.accent} />
                    <Text
                      style={[a.text_xs, a.font_bold, {color: colors.text}]}>
                      Quanty
                    </Text>
                    <Text style={[a.text_xs, {color: colors.muted}]}>
                      · {engineBadge}
                    </Text>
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
                />

                {/* Action Row: Copy + Open in Wave Composer */}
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
                    accessibilityLabel="Open in Wave Composer"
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

                {/* Live ATProto Source Citations */}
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
                      {msg.citations.slice(0, 4).map(cite => (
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
                            </Text>
                            <Text style={[a.text_xs, {color: colors.muted}]}>
                              {cite.likeCount} likes · {cite.repostCount}{' '}
                              rewaves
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
                Quanty is scanning live Waves and synthesizing...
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
              {color: colors.text, minHeight: 40},
              web({outlineStyle: 'none'} as any),
            ]}
          />
          <View
            style={[a.flex_row, a.align_center, a.justify_between, a.px_xs]}>
            <Text style={[a.text_xs, {color: colors.muted}]}>
              Press Enter to ask · Mode: {currentModeConfig.label}
            </Text>
            <View style={[a.flex_row, a.align_center, a.gap_xs]}>
              {messages.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear thread"
                  onPress={() => setMessages([])}
                  style={[
                    a.px_sm,
                    a.py_xs,
                    a.rounded_full,
                    {
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[a.text_xs, {color: colors.muted}]}>Clear</Text>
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
