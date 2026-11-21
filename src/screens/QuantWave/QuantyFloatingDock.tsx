import {useCallback, useEffect, useMemo, useState} from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native'
import {
  CommonActions,
  useNavigation,
  useNavigationState,
} from '@react-navigation/native'

import {
  askQuanty,
  checkQuantOsStatus,
  getQuantWaveColors,
  type QuantOsStatus,
} from '#/lib/quantos/client'
import {getCurrentRoute} from '#/lib/routes/helpers'
import {useSession} from '#/state/session'
import {atoms as a, useBreakpoints, useTheme, web} from '#/alf'
import {PaperPlane_Stroke2_Corner0_Rounded as SendIcon} from '#/components/icons/PaperPlane'
import {Sparkle_Stroke2_Corner0_Rounded as SparkleIcon} from '#/components/icons/Sparkle'
import {SquareArrowTopRight_Stroke2_Corner0_Rounded as ExpandIcon} from '#/components/icons/SquareArrowTopRight'
import {TimesLarge_Stroke2_Corner0_Rounded as CloseIcon} from '#/components/icons/Times'
import {Text} from '#/components/Typography'
import {IS_WEB} from '#/env'

interface QuickMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export function QuantyFloatingDock({routeName}: {routeName?: string}) {
  const t = useTheme()
  const {gtMobile} = useBreakpoints()
  const navigation = useNavigation()
  const {currentAccount} = useSession()
  const navRouteName = useNavigationState(state =>
    state ? getCurrentRoute(state).name : '',
  )

  const [isOpen, setIsOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [messages, setMessages] = useState<QuickMessage[]>([])
  const [status, setStatus] = useState<QuantOsStatus | null>(null)

  const colors = useMemo(
    () => getQuantWaveColors(t.scheme === 'dark'),
    [t.scheme],
  )

  const activeRoute = routeName || navRouteName
  const isOnQuantyRoute =
    activeRoute === 'Quanty' ||
    (IS_WEB &&
      typeof window !== 'undefined' &&
      window.location.pathname.toLowerCase().startsWith('/quanty'))

  useEffect(() => {
    if (!IS_WEB || !gtMobile || isOnQuantyRoute) return
    let active = true
    void checkQuantOsStatus().then(next => {
      if (active) setStatus(next)
    })
    return () => {
      active = false
    }
  }, [gtMobile, isOnQuantyRoute])

  const handleOpenFullQuanty = useCallback(
    (carryPrompt?: string) => {
      setIsOpen(false)
      const params = carryPrompt?.trim()
        ? {prompt: carryPrompt.trim()}
        : undefined
      try {
        navigation.dispatch(
          CommonActions.navigate({
            name: 'Quanty',
            params,
          }),
        )
      } catch {
        if (IS_WEB && typeof window !== 'undefined') {
          const query = carryPrompt?.trim()
            ? `?prompt=${encodeURIComponent(carryPrompt.trim())}`
            : ''
          window.location.assign(`/quanty${query}`)
        }
      }
    },
    [navigation],
  )

  const handleQuickSend = useCallback(
    async (overridePrompt?: string) => {
      const text = (overridePrompt ?? prompt).trim()
      if (!text || isLoading) return

      const userMsg: QuickMessage = {
        id: `qu_${Date.now()}`,
        role: 'user',
        content: text,
      }
      setMessages(prev => [...prev, userMsg])
      setPrompt('')
      setIsLoading(true)

      try {
        const res = await askQuanty({
          prompt: text,
          mode: 'ask',
          ownerId: currentAccount?.did || currentAccount?.handle || undefined,
          history: messages.slice(-4).map(m => ({
            role: m.role,
            content: m.content,
          })),
        })
        setMessages(prev => [
          ...prev,
          {
            id: `qa_${Date.now()}`,
            role: 'assistant',
            content: res.answer,
          },
        ])
      } catch {
        setMessages(prev => [
          ...prev,
          {
            id: `qe_${Date.now()}`,
            role: 'assistant',
            content: 'Unable to reach Quanty right now. Try opening full Quanty.',
          },
        ])
      } finally {
        setIsLoading(false)
      }
    },
    [currentAccount, isLoading, messages, prompt],
  )

  if (!IS_WEB || !gtMobile || isOnQuantyRoute) {
    return null
  }

  const isLive = Boolean(status?.router.online || status?.ai.online)
  const isDark = t.scheme === 'dark'
  const pillBg = isDark
    ? hovered
      ? '#1D1F23'
      : '#16181C'
    : hovered
      ? colors.card
      : colors.bg
  const pillBorder = isDark ? '#2F3336' : colors.border
  const dockShadow = isDark
    ? '0 4px 18px rgba(255, 255, 255, 0.08), 0 2px 10px rgba(0, 0, 0, 0.9)'
    : '0 8px 24px rgba(15, 20, 25, 0.14)'

  if (!isOpen) {
    return (
      <View
        pointerEvents="box-none"
        style={[
          web({
            position: 'fixed',
            right: 20,
            bottom: 16,
            zIndex: 40,
          }),
        ]}>
        <Pressable
          testID="quantyFloatingDockPill"
          accessibilityRole="button"
          accessibilityLabel="Open Quick Quanty AI"
          onPress={() => setIsOpen(true)}
          onHoverIn={() => setHovered(true)}
          onHoverOut={() => setHovered(false)}
          style={[
            a.flex_row,
            a.align_center,
            a.gap_xs,
            a.rounded_full,
            {
              paddingHorizontal: 14,
              paddingVertical: 8,
              backgroundColor: pillBg,
              borderWidth: 1,
              borderColor: pillBorder,
            },
            web({
              boxShadow: dockShadow,
              cursor: 'pointer',
              transition: 'background-color 140ms ease, transform 140ms ease',
            }),
          ]}>
          <SparkleIcon size="sm" fill={colors.accent} />
          <Text style={[a.text_sm, a.font_bold, {color: colors.text}]}>
            Quanty
          </Text>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: isLive ? colors.rewave : colors.accent,
            }}
          />
        </Pressable>
      </View>
    )
  }

  return (
    <View
      testID="quantyFloatingDockDrawer"
      style={[
        a.rounded_lg,
        a.overflow_hidden,
        {
          width: 360,
          height: 440,
          backgroundColor: colors.bg,
          borderWidth: 1,
          borderColor: colors.border,
        },
        web({
          position: 'fixed',
          right: 20,
          bottom: 16,
          zIndex: 50,
          boxShadow: dockShadow,
        }),
      ]}>
      {/* Drawer Header */}
      <View
        style={[
          a.flex_row,
          a.align_center,
          a.justify_between,
          a.px_md,
          a.py_sm,
          {
            backgroundColor: colors.card,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          },
        ]}>
        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <SparkleIcon size="sm" fill={colors.accent} />
          <Text style={[a.text_sm, a.font_bold, {color: colors.text}]}>
            Quanty
          </Text>
          <View
            style={[
              a.px_xs,
              {
                paddingVertical: 2,
                borderRadius: 999,
                backgroundColor: isLive
                  ? colors.rewaveSubtle
                  : colors.accentSubtle,
              },
            ]}>
            <Text
              style={[
                {fontSize: 10, fontWeight: '700'},
                {color: isLive ? colors.rewave : colors.accent},
              ]}>
              {status?.modeLabel || 'Local Quanty'}
            </Text>
          </View>
        </View>

        <View style={[a.flex_row, a.align_center, a.gap_xs]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open full Quanty"
            onPress={() => handleOpenFullQuanty(prompt)}
            style={[
              a.flex_row,
              a.align_center,
              a.gap_2xs,
              a.px_sm,
              a.py_2xs,
              a.rounded_full,
              {
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}>
            <Text
              style={[{fontSize: 11, fontWeight: '600', color: colors.text}]}>
              Open full Quanty
            </Text>
            <ExpandIcon size="xs" fill={colors.accent} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close Quick Quanty"
            onPress={() => setIsOpen(false)}
            hitSlop={8}
            style={[a.p_2xs, a.rounded_full]}>
            <CloseIcon size="xs" fill={colors.muted} />
          </Pressable>
        </View>
      </View>

      {/* Drawer Thread */}
      <ScrollView
        style={[a.flex_1]}
        contentContainerStyle={[a.p_md, a.gap_sm]}>
        {messages.length === 0 ? (
          <View style={[a.gap_sm, a.py_sm]}>
            <Text style={[a.text_sm, a.font_bold, {color: colors.text}]}>
              Quick Quanty Assistant
            </Text>
            <Text style={[a.text_xs, a.leading_snug, {color: colors.muted}]}>
              Ask about live ATProto discussions, draft a sharp Wave, or verify
              breaking news without leaving your timeline.
            </Text>
            <View style={[a.gap_xs, a.pt_xs]}>
              {[
                'What is trending on QuantWave right now?',
                'Draft a crisp Wave about open-protocol AI',
                'Check live developer buzz on ATProto',
              ].map((q, idx) => (
                <Pressable
                  key={idx}
                  accessibilityRole="button"
                  accessibilityLabel={q}
                  onPress={() => void handleQuickSend(q)}
                  style={[
                    a.px_sm,
                    a.py_xs,
                    a.rounded_md,
                    {
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[a.text_xs, {color: colors.text}]}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          messages.map(msg => (
            <View
              key={msg.id}
              style={[
                a.p_sm,
                a.rounded_md,
                {
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'stretch',
                  maxWidth: msg.role === 'user' ? '85%' : '100%',
                  backgroundColor:
                    msg.role === 'user' ? colors.surface : colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <Text
                emoji
                style={[a.text_xs, a.leading_snug, {color: colors.text}]}>
                {msg.content}
              </Text>
            </View>
          ))
        )}

        {isLoading && (
          <View style={[a.flex_row, a.align_center, a.gap_xs, a.py_xs]}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[a.text_xs, {color: colors.muted}]}>
              Quanty is thinking...
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Drawer Input */}
      <View
        style={[
          a.flex_row,
          a.align_center,
          a.gap_xs,
          a.p_sm,
          {
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          },
        ]}>
        <TextInput
          value={prompt}
          onChangeText={setPrompt}
          placeholder="Ask Quanty..."
          placeholderTextColor={colors.muted}
          returnKeyType="send"
          onSubmitEditing={() => void handleQuickSend()}
          style={[
            a.flex_1,
            a.text_xs,
            a.px_sm,
            a.py_xs,
            a.rounded_full,
            {
              backgroundColor: colors.surface,
              color: colors.text,
              borderWidth: 1,
              borderColor: colors.border,
              minHeight: 34,
            },
            web({outlineStyle: 'none'} as any),
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send quick prompt"
          disabled={isLoading || !prompt.trim()}
          onPress={() => void handleQuickSend()}
          style={[
            a.align_center,
            a.justify_center,
            a.rounded_full,
            {
              width: 34,
              height: 34,
              backgroundColor: colors.ctaBg,
              opacity: isLoading || !prompt.trim() ? 0.45 : 1,
            },
          ]}>
          <SendIcon size="xs" fill={colors.ctaText} />
        </Pressable>
      </View>
    </View>
  )
}
