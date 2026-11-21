import {useCallback, useEffect, useMemo, useState} from 'react'
import {ActivityIndicator, Linking, Pressable, View} from 'react-native'

import {
  checkQuantOsStatus,
  createQuantWaveProCheckout,
  getQuantWaveColors,
  type QuantOsStatus,
  type QuantWaveCheckoutResult,
  type QuantWavePlanId,
} from '#/lib/quantos/client'
import {useSession} from '#/state/session'
import {atoms as a, useTheme} from '#/alf'
import {Check_Stroke2_Corner0_Rounded as CheckIcon} from '#/components/icons/Check'
import {ShieldCheck_Stroke2_Corner0_Rounded as ShieldIcon} from '#/components/icons/Shield'
import {Sparkle_Stroke2_Corner0_Rounded as SparkleIcon} from '#/components/icons/Sparkle'
import {VerifiedCheck} from '#/components/icons/VerifiedCheck'
import {Zap_Stroke2_Corner0_Rounded as ZapIcon} from '#/components/icons/Zap'
import * as Layout from '#/components/Layout'
import * as Toast from '#/components/Toast'
import {Text} from '#/components/Typography'

interface PlanTier {
  id: QuantWavePlanId
  name: string
  tagline: string
  monthlyUsd: number
  annualMonthlyUsd: number
  annualTotalUsd: number
  creditsLabel: string
  badge?: string
  highlighted?: boolean
  features: Array<{label: string; included: boolean}>
}

const PLAN_TIERS: PlanTier[] = [
  {
    id: 'wave-basic',
    name: 'Wave Basic',
    tagline: 'Essential creator tools and longer edits on QuantWave.',
    monthlyUsd: 3,
    annualMonthlyUsd: 2.5,
    annualTotalUsd: 30,
    creditsLabel: '500 Quant Credits / mo',
    features: [
      {label: 'Edit Wave (30 min window)', included: true},
      {label: 'Long Waves (up to 4,000 chars)', included: true},
      {label: 'Quanty AI (OmniRoute BYO + 500 Credits)', included: true},
      {label: 'Verified Checkmark', included: false},
      {label: '4K Video Uploads', included: false},
      {label: 'Ad Revenue Sharing (70/30 via QuantAds)', included: false},
      {label: 'Zero Feed Ads', included: false},
    ],
  },
  {
    id: 'wave-pro',
    name: 'Wave Pro',
    tagline: 'Sovereign verification, creator revenue share & 4K video.',
    monthlyUsd: 8,
    annualMonthlyUsd: 6.67,
    annualTotalUsd: 80,
    creditsLabel: '2,000 Quant Credits / mo',
    badge: 'MOST POPULAR',
    highlighted: true,
    features: [
      {label: 'Verified Checkmark (ATProto + QuantID)', included: true},
      {label: 'Long Waves (10,000 chars)', included: true},
      {label: 'Edit Wave (30 min window)', included: true},
      {label: 'Priority Quanty AI (OmniRoute BYO + 2,000 Credits)', included: true},
      {label: '4K Video Uploads & Articles Studio', included: true},
      {label: 'Ad Revenue Sharing (70/30 via QuantAds)', included: true},
      {label: 'Zero Feed Ads', included: false},
    ],
  },
  {
    id: 'wave-pro-plus',
    name: 'Wave Pro+',
    tagline: 'Zero feed ads, maximum Quanty AI priority & full sovereign stack.',
    monthlyUsd: 16,
    annualMonthlyUsd: 13.33,
    annualTotalUsd: 160,
    creditsLabel: '6,000 Quant Credits / mo',
    badge: 'MAX SIGNAL',
    features: [
      {label: 'Verified Checkmark (ATProto + QuantID)', included: true},
      {label: 'Long Waves (10,000 chars) + Priority Distribution', included: true},
      {label: 'Edit Wave (30 min window)', included: true},
      {label: 'Priority Quanty AI (OmniRoute BYO + 6,000 Credits)', included: true},
      {label: '4K Video Uploads & Full Articles Suite', included: true},
      {label: 'Ad Revenue Sharing (70/30 via QuantAds)', included: true},
      {label: 'Zero Feed Ads across Following & Discover', included: true},
    ],
  },
]

export function QuantWaveProScreen() {
  const t = useTheme()
  const colors = useMemo(
    () => getQuantWaveColors(t.scheme === 'dark'),
    [t.scheme],
  )
  const {currentAccount} = useSession()

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    'annual',
  )
  const [status, setStatus] = useState<QuantOsStatus | null>(null)
  const [loadingPlan, setLoadingPlan] = useState<QuantWavePlanId | null>(null)
  const [checkoutResult, setCheckoutResult] =
    useState<QuantWaveCheckoutResult | null>(null)

  const refreshStatus = useCallback(async () => {
    const next = await checkQuantOsStatus()
    setStatus(next)
  }, [])

  useEffect(() => {
    void refreshStatus()
  }, [refreshStatus])

  const handleCheckout = useCallback(
    async (planId: QuantWavePlanId) => {
      if (loadingPlan) return
      setLoadingPlan(planId)
      setCheckoutResult(null)
      try {
        const res = await createQuantWaveProCheckout({
          planId,
          emailOrHandle:
            currentAccount?.email ||
            currentAccount?.handle ||
            currentAccount?.did ||
            undefined,
          billingCycle,
        })
        setCheckoutResult(res)
        if (res.ok && res.checkoutUrl) {
          Toast.show('QuantPay checkout session ready', {type: 'success'})
          void Linking.openURL(res.checkoutUrl)
        } else if (res.ok) {
          Toast.show(res.message, {type: 'success'})
        } else {
          Toast.show(
            res.offline
              ? 'QuantPay (:4002) is offline locally'
              : 'QuantPay checkout status updated',
            {type: 'info'},
          )
        }
      } finally {
        setLoadingPlan(null)
      }
    },
    [billingCycle, currentAccount, loadingPlan],
  )

  const payOnline = Boolean(status?.pay.online)

  return (
    <Layout.Screen
      testID="quantWaveProScreen"
      style={{backgroundColor: colors.bg}}>
      <Layout.Header.Outer>
        <Layout.Header.BackButton />
        <Layout.Header.Content>
          <View style={[a.flex_row, a.align_center, a.gap_xs]}>
            <VerifiedCheck size="md" fill={colors.accent} />
            <Layout.Header.TitleText style={{color: colors.text}}>
              QuantWave Pro
            </Layout.Header.TitleText>
          </View>
          <Layout.Header.SubtitleText>
            Sovereign Verification · Quanty AI · 70/30 Creator Revenue
          </Layout.Header.SubtitleText>
        </Layout.Header.Content>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh QuantPay status"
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
              backgroundColor: payOnline ? colors.rewave : colors.muted,
            }}
          />
          <Text style={[a.text_xs, a.font_semi_bold, {color: colors.text}]}>
            {payOnline ? 'QuantPay Live' : 'QuantPay Offline'}
          </Text>
        </Pressable>
      </Layout.Header.Outer>

      <Layout.Content
        style={{backgroundColor: colors.bg}}
        contentContainerStyle={[a.p_md, a.gap_lg, {paddingBottom: 96}]}>
        {/* Hero Header */}
        <View style={[a.align_center, a.gap_sm, a.pt_sm]}>
          <View
            style={[
              a.flex_row,
              a.align_center,
              a.gap_xs,
              a.px_md,
              a.py_2xs,
              a.rounded_full,
              {backgroundColor: colors.accentSubtle},
            ]}>
            <SparkleIcon size="xs" fill={colors.accent} />
            <Text style={[a.text_xs, a.font_bold, {color: colors.accent}]}>
              OPEN PROTOCOL · ZERO LOCK-IN
            </Text>
          </View>

          <Text
            style={[
              a.text_2xl,
              a.font_bold,
              a.text_center,
              {color: colors.text},
            ]}>
            Upgrade to Sovereign QuantWave
          </Text>
          <Text
            style={[
              a.text_sm,
              a.text_center,
              {color: colors.muted, maxWidth: 440},
            ]}>
            Own your identity on ATProto, route Quanty AI across your BYO keys
            or Quant Credits, and keep 70% of creator ad revenue via QuantPay.
          </Text>

          {/* Monthly / Annual Billing Toggle */}
          <View
            style={[
              a.flex_row,
              a.align_center,
              a.p_2xs,
              a.rounded_full,
              a.mt_xs,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              },
            ]}>
            {(
              [
                {id: 'annual', label: 'Annual (Save 16%)'},
                {id: 'monthly', label: 'Monthly'},
              ] as const
            ).map(option => {
              const active = billingCycle === option.id
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  onPress={() => setBillingCycle(option.id)}
                  style={[
                    a.px_md,
                    a.py_xs,
                    a.rounded_full,
                    {
                      backgroundColor: active ? colors.ctaBg : 'transparent',
                    },
                  ]}>
                  <Text
                    style={[
                      a.text_xs,
                      a.font_bold,
                      {color: active ? colors.ctaText : colors.muted},
                    ]}>
                    {option.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        {/* Checkout Feedback Banner */}
        {checkoutResult && (
          <View
            style={[
              a.p_md,
              a.rounded_lg,
              a.gap_xs,
              {
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: checkoutResult.ok
                  ? colors.rewave
                  : colors.accent,
              },
            ]}>
            <View style={[a.flex_row, a.align_center, a.gap_xs]}>
              <ShieldIcon
                size="sm"
                fill={checkoutResult.ok ? colors.rewave : colors.accent}
              />
              <Text style={[a.text_sm, a.font_bold, {color: colors.text}]}>
                {checkoutResult.ok
                  ? 'QuantPay Session Ready'
                  : checkoutResult.offline
                    ? 'QuantPay Local Service Not Running'
                    : 'QuantPay Sandbox Notice'}
              </Text>
            </View>
            <Text style={[a.text_xs, a.leading_snug, {color: colors.muted}]}>
              {checkoutResult.message}
            </Text>
            {checkoutResult.sessionId && (
              <Text style={[a.text_xs, {color: colors.accent}]}>
                Session ID: {checkoutResult.sessionId}
              </Text>
            )}
          </View>
        )}

        {/* 3-Tier Cards */}
        <View style={[a.gap_md]}>
          {PLAN_TIERS.map(tier => {
            const isLoading = loadingPlan === tier.id
            const displayPrice =
              billingCycle === 'annual'
                ? tier.annualMonthlyUsd
                : tier.monthlyUsd
            return (
              <View
                key={tier.id}
                style={[
                  a.p_lg,
                  a.rounded_lg,
                  a.gap_md,
                  {
                    backgroundColor: colors.card,
                    borderWidth: tier.highlighted ? 2 : 1,
                    borderColor: tier.highlighted
                      ? colors.accent
                      : colors.border,
                  },
                ]}>
                <View
                  style={[
                    a.flex_row,
                    a.align_start,
                    a.justify_between,
                    a.gap_sm,
                  ]}>
                  <View style={[a.flex_1, a.gap_2xs]}>
                    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
                      <Text
                        style={[a.text_xl, a.font_bold, {color: colors.text}]}>
                        {tier.name}
                      </Text>
                      {tier.badge && (
                        <View
                          style={[
                            a.px_sm,
                            {
                              paddingVertical: 2,
                              borderRadius: 999,
                              backgroundColor: colors.accentSubtle,
                            },
                          ]}>
                          <Text
                            style={[
                              {
                                fontSize: 10,
                                fontWeight: '700',
                                color: colors.accent,
                              },
                            ]}>
                            {tier.badge}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={[a.text_xs, {color: colors.muted}]}>
                      {tier.tagline}
                    </Text>
                  </View>

                  <View style={[a.align_end]}>
                    <Text
                      style={[a.text_2xl, a.font_bold, {color: colors.text}]}>
                      ${displayPrice.toFixed(displayPrice % 1 === 0 ? 0 : 2)}
                    </Text>
                    <Text style={[a.text_xs, {color: colors.muted}]}>
                      {billingCycle === 'annual'
                        ? `/ mo · $${tier.annualTotalUsd}/yr`
                        : '/ month'}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    a.flex_row,
                    a.align_center,
                    a.gap_xs,
                    a.px_sm,
                    a.py_xs,
                    a.rounded_md,
                    {backgroundColor: colors.surface},
                  ]}>
                  <ZapIcon size="xs" fill={colors.accent} />
                  <Text
                    style={[
                      a.text_xs,
                      a.font_semi_bold,
                      {color: colors.text},
                    ]}>
                    Includes {tier.creditsLabel} + Unlimited BYO OmniRoute
                  </Text>
                </View>

                <View style={[a.gap_xs]}>
                  {tier.features.map(feat => (
                    <View
                      key={feat.label}
                      style={[a.flex_row, a.align_center, a.gap_sm]}>
                      <CheckIcon
                        size="xs"
                        fill={feat.included ? colors.rewave : colors.border}
                      />
                      <Text
                        style={[
                          a.text_sm,
                          {
                            color: feat.included ? colors.text : colors.muted,
                            textDecorationLine: feat.included
                              ? 'none'
                              : 'line-through',
                          },
                        ]}>
                        {feat.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Subscribe to ${tier.name}`}
                  disabled={Boolean(loadingPlan)}
                  onPress={() => void handleCheckout(tier.id)}
                  style={[
                    a.flex_row,
                    a.align_center,
                    a.justify_center,
                    a.gap_xs,
                    a.py_sm,
                    a.rounded_full,
                    {
                      backgroundColor: tier.highlighted
                        ? colors.ctaBg
                        : colors.surface,
                      borderWidth: 1,
                      borderColor: tier.highlighted
                        ? colors.ctaBg
                        : colors.border,
                      opacity: loadingPlan && !isLoading ? 0.55 : 1,
                    },
                  ]}>
                  {isLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={tier.highlighted ? colors.ctaText : colors.text}
                    />
                  ) : (
                    <Text
                      style={[
                        a.text_sm,
                        a.font_bold,
                        {
                          color: tier.highlighted
                            ? colors.ctaText
                            : colors.text,
                        },
                      ]}>
                      Subscribe to {tier.name}
                    </Text>
                  )}
                </Pressable>
              </View>
            )
          })}
        </View>

        {/* QuantPay Infrastructure Footer */}
        <View
          style={[
            a.p_md,
            a.rounded_lg,
            a.gap_xs,
            {
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            },
          ]}>
          <View style={[a.flex_row, a.align_center, a.justify_between]}>
            <Text style={[a.text_xs, a.font_bold, {color: colors.text}]}>
              QuantPay Double-Entry Ledger & Checkout
            </Text>
            <Text
              style={[
                a.text_xs,
                a.font_semi_bold,
                {color: payOnline ? colors.rewave : colors.muted},
              ]}>
              {payOnline
                ? `Connected (${status?.pay.latencyMs ?? 0}ms)`
                : 'Local :4002 Offline'}
            </Text>
          </View>
          <Text style={[a.text_xs, a.leading_snug, {color: colors.muted}]}>
            Checkout calls same-origin `/api/quant-pay/v1/checkout/session`
            routed to local QuantPay (:4002) with Hyperswitch payment
            orchestration and fail-closed verification.
          </Text>
        </View>
      </Layout.Content>
    </Layout.Screen>
  )
}
