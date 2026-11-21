import {useMemo, useState} from 'react'
import {Linking, Pressable, TextInput, View} from 'react-native'
import {setStringAsync} from 'expo-clipboard'

import {getQuantWaveColors} from '#/lib/quantos/client'
import {atoms as a, useTheme, web} from '#/alf'
import {
  ChevronBottom_Stroke2_Corner0_Rounded as ChevronDownIcon,
  ChevronTop_Stroke2_Corner0_Rounded as ChevronUpIcon,
} from '#/components/icons/Chevron'
import {CircleQuestion_Stroke2_Corner2_Rounded as QuestionIcon} from '#/components/icons/Circle'
import {Envelope_Stroke2_Corner0_Rounded as EnvelopeIcon} from '#/components/icons/Envelope'
import {Growth_Stroke2_Corner0_Rounded as GrowthIcon} from '#/components/icons/Growth'
import {Lock_Stroke2_Corner0_Rounded as LockIcon} from '#/components/icons/Lock'
import {MagnifyingGlass_Stroke2_Corner0_Rounded as SearchIcon} from '#/components/icons/MagnifyingGlass'
import {Newspaper_Stroke2_Corner2_Rounded as ArticleIcon} from '#/components/icons/Newspaper'
import {Repost_Stroke2_Corner2_Rounded as RewaveIcon} from '#/components/icons/Repost'
import {ShieldCheck_Stroke2_Corner0_Rounded as ShieldIcon} from '#/components/icons/Shield'
import {Sparkle_Stroke2_Corner0_Rounded as SparkleIcon} from '#/components/icons/Sparkle'
import * as Layout from '#/components/Layout'
import {Link} from '#/components/Link'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'

interface QuickGuide {
  id: string
  title: string
  category: string
  summary: string
  steps: string[]
  route?: string
  routeLabel?: string
}

interface FaqItem {
  id: string
  question: string
  answer: string
  category: string
}

const QUICK_GUIDES: QuickGuide[] = [
  {
    id: 'waves-rewaves',
    title: 'How Waves & Rewaves Work',
    category: 'Core Feed',
    summary:
      'Publish real-time Waves, amplify voices with Rewaves, and organize conversations with threads and bookmarks.',
    steps: [
      'Tap "New Wave" in the left sidebar to publish updates with photos, videos, GIFs, or quotes.',
      'Rewave to share a post directly to your followers, or Quote Wave to add your own commentary.',
      'Save high-signal Waves to your private Bookmarks tab anytime for quick reference.',
    ],
  },
  {
    id: 'quanty-ai',
    title: 'Using Quanty AI & BYO Keys',
    category: 'Intelligence',
    summary:
      'Fact-check live threads, generate Pulse briefings, and connect your own LLM providers via OmniRoute.',
    steps: [
      'Open Quanty from the sidebar or floating dock to switch between Ask, DeepSearch, Wave Drafter, and Live Pulse.',
      'Tap "Ask Quanty" on any Wave in your feed to cross-check claims against live open-network posts.',
      'Connect your own OpenAI, Anthropic, Gemini, Groq, or local Ollama keys in QuantRouter for sovereign zero-markup inference.',
    ],
    route: '/quanty',
    routeLabel: 'Open Quanty AI',
  },
  {
    id: 'articles-spaces',
    title: 'Creating Articles & WaveSpaces',
    category: 'Publishing',
    summary:
      'Write rich long-form essays in Articles Studio and host live audio conversations in WaveSpaces.',
    steps: [
      'Open Articles Studio to compose long-form essays with custom cover presets, markdown sections, and one-click Wave sharing.',
      'Drafts save automatically in local storage so you can write offline without losing progress.',
      'Launch or join live audio rooms in WaveSpaces to speak directly with your audience in real time.',
    ],
    route: '/articles',
    routeLabel: 'Open Articles Studio',
  },
  {
    id: 'creator-pro',
    title: 'Creator Studio & QuantWave Pro',
    category: 'Monetization',
    summary:
      'Track audience analytics, unlock Verified status, and earn 70/30 ad revenue share with QuantAds.',
    steps: [
      'Visit Creator Studio to inspect impressions, engagement velocity, top Waves, and QuantAds payout readiness.',
      'Upgrade to Wave Basic, Wave Pro, or Wave Pro+ via QuantPay for extended Waves, 4K video, and monthly Quant Credits.',
      'Eligible Pro creators earn 70% of net QuantAds revenue directly to their connected payout account.',
    ],
    route: '/studio',
    routeLabel: 'Open Creator Studio',
  },
  {
    id: 'account-security',
    title: 'Account Security & Recovery',
    category: 'Security',
    summary:
      'Protect your @handle.quantwave.in identity with strong credentials, 2FA, and App Passwords.',
    steps: [
      'Use a unique password of at least 8 characters and enable email or authenticator 2FA in Privacy & Security settings.',
      'Create scoped App Passwords when connecting third-party AT Protocol tools instead of sharing your main password.',
      'Use "Forgot password?" on the Sign In screen anytime to send a verification reset code to your account email.',
    ],
  },
]

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-handle',
    category: 'Account',
    question: 'What is my @handle.quantwave.in identity and do I own it?',
    answer:
      'Every QuantWave member receives a sovereign @handle.quantwave.in handle linked to a portable Decentralized Identifier (DID). You can also attach your own custom domain via DNS and export your full repository and follower graph at any time with zero lock-in.',
  },
  {
    id: 'faq-quanty-byo',
    category: 'Quanty AI',
    question: 'How does Bring-Your-Own-Key (BYO) work with Quanty AI?',
    answer:
      'Quanty works out of the box in live ATProto-grounded mode and with included QuantWave Pro credits. If you run QuantRouter / OmniRoute with your own OpenAI, Anthropic, Gemini, Groq, or local Ollama key, Quanty routes completions through your own key so your prompts stay private and billed directly at provider rates.',
  },
  {
    id: 'faq-payouts',
    category: 'Monetization',
    question: 'How do QuantAds 70/30 creator payouts work?',
    answer:
      'Creators subscribed to Wave Pro or Wave Pro+ who meet organic audience and engagement thresholds can opt into QuantAds in Creator Studio. Creators receive 70% of verified net ad revenue generated on their eligible content, settled through QuantPay.',
  },
  {
    id: 'faq-privacy',
    category: 'Privacy',
    question: 'Are my Direct Messages, Bookmarks, and Article drafts private?',
    answer:
      'Yes. While public Waves, Replies, Rewaves, and published Articles are public records on the open network, your Direct Messages (Chat), saved Bookmarks, unpublished Article drafts, and muted words remain strictly private and are never published to the public feed.',
  },
  {
    id: 'faq-moderation',
    category: 'Safety',
    question: 'How do I report spam, harassment, or mute unwanted topics?',
    answer:
      'Tap the three-dot menu on any Wave or profile to mute words, block accounts, or submit a moderation report. You can also manage muted keywords, thread reply limits, and moderation lists anytime inside Settings → Moderation.',
  },
  {
    id: 'faq-export',
    category: 'Account',
    question: 'Can I export my data or delete my QuantWave account?',
    answer:
      'Yes. You retain complete data sovereignty. You can download your signed AT Protocol CAR repository or initiate permanent account deletion directly from Settings → Account, or contact privacy@quantwave.in for assistance.',
  },
  {
    id: 'faq-password',
    category: 'Security',
    question: 'I forgot my password — how do I recover my account?',
    answer:
      'Open the Sign In screen and tap "Forgot password?". Enter the email address registered to your QuantWave account to receive a one-time recovery code and set a new password immediately.',
  },
]

function GuideIcon({id, color}: {id: string; color: string}) {
  switch (id) {
    case 'waves-rewaves':
      return <RewaveIcon size="md" fill={color} />
    case 'quanty-ai':
      return <SparkleIcon size="md" fill={color} />
    case 'articles-spaces':
      return <ArticleIcon size="md" fill={color} />
    case 'creator-pro':
      return <GrowthIcon size="md" fill={color} />
    default:
      return <LockIcon size="md" fill={color} />
  }
}

export function HelpScreen() {
  const t = useTheme()
  const colors = useMemo(
    () => getQuantWaveColors(t.scheme === 'dark'),
    [t.scheme],
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id)

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredGuides = useMemo(() => {
    if (!normalizedQuery) return QUICK_GUIDES
    return QUICK_GUIDES.filter(
      g =>
        g.title.toLowerCase().includes(normalizedQuery) ||
        g.summary.toLowerCase().includes(normalizedQuery) ||
        g.category.toLowerCase().includes(normalizedQuery) ||
        g.steps.some(step => step.toLowerCase().includes(normalizedQuery)),
    )
  }, [normalizedQuery])

  const filteredFaqs = useMemo(() => {
    if (!normalizedQuery) return FAQ_ITEMS
    return FAQ_ITEMS.filter(
      item =>
        item.question.toLowerCase().includes(normalizedQuery) ||
        item.answer.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery),
    )
  }, [normalizedQuery])

  const handleCopySupportEmail = () => {
    void setStringAsync('support@quantwave.in')
    Toast.show('Copied support@quantwave.in to clipboard', {type: 'success'})
  }

  return (
    <Layout.Screen testID="helpScreen" style={{backgroundColor: colors.bg}}>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <View style={[a.flex_row, a.align_center, a.gap_xs]}>
            <QuestionIcon size="md" fill={colors.accent} />
            <Layout.Header.TitleText style={{color: colors.text}}>
              Help Center
            </Layout.Header.TitleText>
          </View>
          <Layout.Header.SubtitleText>
            Guides, FAQs & Direct QuantWave Support
          </Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Layout.Header.Slot />
      </Layout.Header.Outer>

      <Layout.Content
        style={{backgroundColor: colors.bg}}
        contentContainerStyle={[a.p_md, a.gap_md, {paddingBottom: 96}]}>
        {/* Hero Search Banner */}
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
          <View style={[a.gap_xs]}>
            <Text style={[a.text_xl, a.font_bold, {color: colors.text}]}>
              How can we help you on QuantWave?
            </Text>
            <Text style={[a.text_sm, {color: colors.muted}]}>
              Search quick-start guides, Quanty AI setup, creator payouts, or
              account recovery answers.
            </Text>
          </View>

          <View
            style={[
              a.flex_row,
              a.align_center,
              a.gap_sm,
              a.px_md,
              a.py_sm,
              a.rounded_full,
              {
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}>
            <SearchIcon size="sm" fill={colors.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search guides & FAQs (e.g. Quanty, payouts, handle, 2FA)..."
              placeholderTextColor={colors.muted}
              style={[
                a.flex_1,
                a.text_sm,
                {color: colors.text},
                web({outlineStyle: 'none'} as any),
              ]}
            />
            {searchQuery.length > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setSearchQuery('')}>
                <Text
                  style={[a.text_xs, a.font_bold, {color: colors.accent}]}>
                  Clear
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Quick-Start Guides */}
        <View style={[a.gap_sm]}>
          <Text
            style={[
              a.text_md,
              a.font_bold,
              a.px_xs,
              {color: colors.text},
            ]}>
            Quick-Start Guides
          </Text>

          {filteredGuides.length === 0 ? (
            <View
              style={[
                a.p_lg,
                a.rounded_lg,
                {
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <Text style={[a.text_sm, {color: colors.muted}]}>
                No quick-start guides match "{searchQuery}". Try another
                keyword or contact support@quantwave.in below.
              </Text>
            </View>
          ) : (
            filteredGuides.map(guide => (
              <View
                key={guide.id}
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
                <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                  <View
                    style={[
                      a.align_center,
                      a.justify_center,
                      a.rounded_full,
                      {
                        width: 36,
                        height: 36,
                        backgroundColor: colors.accentSubtle,
                      },
                    ]}>
                    <GuideIcon id={guide.id} color={colors.accent} />
                  </View>
                  <View style={[a.flex_1]}>
                    <Text
                      style={[a.text_md, a.font_bold, {color: colors.text}]}>
                      {guide.title}
                    </Text>
                    <Text style={[a.text_xs, {color: colors.accent}]}>
                      {guide.category}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    a.text_sm,
                    a.leading_relaxed,
                    {color: colors.muted},
                  ]}>
                  {guide.summary}
                </Text>

                <View
                  style={[
                    a.gap_xs,
                    a.p_md,
                    a.rounded_md,
                    {
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                    },
                  ]}>
                  {guide.steps.map((step, idx) => (
                    <View key={idx} style={[a.flex_row, a.gap_sm]}>
                      <Text
                        style={[
                          a.text_xs,
                          a.font_bold,
                          {color: colors.accent, minWidth: 16},
                        ]}>
                        {idx + 1}.
                      </Text>
                      <Text
                        style={[
                          a.text_sm,
                          a.leading_snug,
                          a.flex_1,
                          {color: colors.text},
                        ]}>
                        {step}
                      </Text>
                    </View>
                  ))}
                </View>

                {guide.route && guide.routeLabel && (
                  <View style={[a.flex_row, a.pt_2xs]}>
                    <Link
                      to={guide.route}
                      label={guide.routeLabel}
                      style={[
                        a.px_md,
                        a.py_xs,
                        a.rounded_full,
                        {
                          backgroundColor: colors.accentSubtle,
                          borderWidth: 1,
                          borderColor: colors.accent,
                        },
                      ]}>
                      <Text
                        style={[
                          a.text_xs,
                          a.font_bold,
                          {color: colors.accent},
                        ]}>
                        {guide.routeLabel} →
                      </Text>
                    </Link>
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        {/* Interactive FAQ Accordion */}
        <View style={[a.gap_sm]}>
          <Text
            style={[
              a.text_md,
              a.font_bold,
              a.px_xs,
              {color: colors.text},
            ]}>
            Frequently Asked Questions
          </Text>

          <View
            style={[
              a.rounded_lg,
              a.overflow_hidden,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}>
            {filteredFaqs.length === 0 ? (
              <View style={[a.p_lg]}>
                <Text style={[a.text_sm, {color: colors.muted}]}>
                  No FAQs match "{searchQuery}".
                </Text>
              </View>
            ) : (
              filteredFaqs.map((item, idx) => {
                const isOpen = openFaqId === item.id
                return (
                  <View
                    key={item.id}
                    style={[
                      idx > 0 && {
                        borderTopWidth: 1,
                        borderTopColor: colors.border,
                      },
                    ]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{expanded: isOpen}}
                      accessibilityLabel={item.question}
                      onPress={() =>
                        setOpenFaqId(prev =>
                          prev === item.id ? null : item.id,
                        )
                      }
                      style={[
                        a.flex_row,
                        a.align_center,
                        a.justify_between,
                        a.gap_md,
                        a.p_lg,
                      ]}>
                      <View style={[a.flex_1, a.gap_2xs]}>
                        <Text
                          style={[
                            a.text_xs,
                            a.font_semi_bold,
                            {color: colors.accent},
                          ]}>
                          {item.category}
                        </Text>
                        <Text
                          style={[
                            a.text_sm,
                            a.font_bold,
                            {color: colors.text},
                          ]}>
                          {item.question}
                        </Text>
                      </View>
                      {isOpen ? (
                        <ChevronUpIcon size="sm" fill={colors.muted} />
                      ) : (
                        <ChevronDownIcon size="sm" fill={colors.muted} />
                      )}
                    </Pressable>

                    {isOpen && (
                      <View
                        style={[
                          a.px_lg,
                          a.pb_lg,
                          {backgroundColor: colors.card},
                        ]}>
                        <Text
                          style={[
                            a.text_sm,
                            a.leading_relaxed,
                            {color: colors.muted},
                          ]}>
                          {item.answer}
                        </Text>
                      </View>
                    )}
                  </View>
                )
              })
            )}
          </View>
        </View>

        {/* Direct Support Contact Card */}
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
              <EnvelopeIcon size="md" fill={colors.accent} />
            </View>
            <View style={[a.flex_1]}>
              <Text style={[a.text_md, a.font_bold, {color: colors.text}]}>
                Direct QuantWave Support
              </Text>
              <Text style={[a.text_xs, {color: colors.muted}]}>
                Need human help? Reach our team at support@quantwave.in
              </Text>
            </View>
          </View>

          <Text style={[a.text_sm, a.leading_relaxed, {color: colors.muted}]}>
            Include your @handle.quantwave.in username and a short description
            of the issue so we can resolve it quickly. Typical response time:
            under 24 hours.
          </Text>

          <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Email support@quantwave.in"
              onPress={() =>
                void Linking.openURL(
                  'mailto:support@quantwave.in?subject=QuantWave%20Support%20Request',
                )
              }
              style={[
                a.px_lg,
                a.py_sm,
                a.rounded_full,
                {backgroundColor: colors.ctaBg},
              ]}>
              <Text style={[a.text_xs, a.font_bold, {color: colors.ctaText}]}>
                Email support@quantwave.in
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy support email address"
              onPress={handleCopySupportEmail}
              style={[
                a.px_lg,
                a.py_sm,
                a.rounded_full,
                {
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
              ]}>
              <Text
                style={[a.text_xs, a.font_semi_bold, {color: colors.text}]}>
                Copy Email
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              a.flex_row,
              a.flex_wrap,
              a.gap_md,
              a.pt_sm,
              {borderTopWidth: 1, borderTopColor: colors.border},
            ]}>
            <Link
              to="/terms"
              label="Terms of Service"
              style={[a.flex_row, a.align_center, a.gap_xs]}>
              <ArticleIcon size="xs" fill={colors.accent} />
              <Text style={[a.text_xs, a.font_semi_bold, {color: colors.accent}]}>
                Terms of Service
              </Text>
            </Link>
            <Link
              to="/privacy"
              label="Privacy Policy"
              style={[a.flex_row, a.align_center, a.gap_xs]}>
              <ShieldIcon size="xs" fill={colors.accent} />
              <Text style={[a.text_xs, a.font_semi_bold, {color: colors.accent}]}>
                Privacy Policy
              </Text>
            </Link>
          </View>
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
