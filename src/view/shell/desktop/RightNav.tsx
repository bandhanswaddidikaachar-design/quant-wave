import {useEffect, useState} from 'react'
import {View} from 'react-native'
import {useNavigation} from '@react-navigation/native'

import {FEEDBACK_FORM_URL, HELP_DESK_URL} from '#/lib/constants'
import {useSession} from '#/state/session'
import {DesktopFeeds} from '#/view/shell/desktop/Feeds'
import {DesktopSearch} from '#/view/shell/desktop/Search'
import {SidebarTrendingTopics} from '#/view/shell/desktop/SidebarTrendingTopics'
import {SidebarWhoToFollow} from '#/view/shell/desktop/SidebarWhoToFollow'
import {
  atoms as a,
  useGutters,
  useLayoutBreakpoints,
  useTheme,
  web,
} from '#/alf'
import {AppLanguageDropdown} from '#/components/AppLanguageDropdown'
import {CENTER_COLUMN_OFFSET} from '#/components/Layout'
import {InlineLinkText} from '#/components/Link'
import {ProgressGuideList} from '#/components/ProgressGuide/List'
import {Text} from '#/components/Typography'
import {SidebarLiveEventFeedsBanner} from '#/features/liveEvents/components/SidebarLiveEventFeedsBanner'

function useWebQueryParams() {
  const navigation = useNavigation()
  const [params, setParams] = useState<Record<string, string>>({})

  useEffect(() => {
    return navigation.addListener('state', e => {
      try {
        const {state} = e.data
        const lastRoute = state.routes[state.routes.length - 1]
        setParams(lastRoute.params)
      } catch (err) {}
    })
  }, [navigation, setParams])

  return params
}

export function DesktopRightNav({routeName}: {routeName: string}) {
  const t = useTheme()
  const {hasSession, currentAccount} = useSession()
  const gutters = useGutters(['base', 0, 'base', 'wide'])
  const isSearchScreen = routeName === 'Search'
  const isMessagesRelatedScreen = routeName.startsWith('Messages')
  const webqueryParams = useWebQueryParams()
  const searchQuery = webqueryParams?.q
  const showExploreScreenDuplicatedContent =
    !isSearchScreen || (isSearchScreen && !!searchQuery)
  const {rightNavVisible, centerColumnOffset, leftNavMinimal} =
    useLayoutBreakpoints()

  if (!rightNavVisible || isMessagesRelatedScreen) {
    return null
  }

  const width = centerColumnOffset ? 250 : 320

  return (
    <View
      style={[
        gutters,
        a.gap_lg,
        a.pr_2xs,
        web({
          position: 'fixed',
          left: '50%',
          transform: [
            {
              translateX: 300 + (centerColumnOffset ? CENTER_COLUMN_OFFSET : 0),
            },
            ...a.scrollbar_offset.transform,
          ],
          /**
           * Compensate for the right padding above (2px) to retain intended width.
           */
          width: width + gutters.paddingLeft + 2,
          maxHeight: '100vh',
          overflowY: 'auto',
          scrollbarWidth: 'none',
          paddingBottom: 96,
        }),
      ]}>
      {!isSearchScreen && <DesktopSearch />}

      {showExploreScreenDuplicatedContent && <SidebarLiveEventFeedsBanner />}
      {showExploreScreenDuplicatedContent && <SidebarTrendingTopics />}
      <SidebarWhoToFollow />

      {hasSession && (
        <>
          <DesktopFeeds />
          <ProgressGuideList />
        </>
      )}

      <Text style={[a.text_xs, a.leading_snug, t.atoms.text_contrast_low]}>
        {hasSession && (
          <>
            <InlineLinkText
              to={FEEDBACK_FORM_URL({
                email: currentAccount?.email,
                handle: currentAccount?.handle,
              })}
              style={[a.text_xs, t.atoms.text_contrast_medium]}
              label="Feedback">
              Feedback
            </InlineLinkText>
            <Text style={[a.text_xs, t.atoms.text_contrast_low]}>{' · '}</Text>
          </>
        )}
        <InlineLinkText
          to="https://quantwave.in/privacy"
          style={[a.text_xs, t.atoms.text_contrast_medium]}
          label="Privacy">
          Privacy
        </InlineLinkText>
        <Text style={[a.text_xs, t.atoms.text_contrast_low]}>{' · '}</Text>
        <InlineLinkText
          to="https://quantwave.in/terms"
          style={[a.text_xs, t.atoms.text_contrast_medium]}
          label="Terms">
          Terms
        </InlineLinkText>
        <Text style={[a.text_xs, t.atoms.text_contrast_low]}>{' · '}</Text>
        <InlineLinkText
          label="Help"
          to={HELP_DESK_URL}
          style={[a.text_xs, t.atoms.text_contrast_medium]}>
          Help
        </InlineLinkText>
        <Text style={[a.text_xs, t.atoms.text_contrast_low]}>
          {' · © QuantWave'}
        </Text>
      </Text>

      {!hasSession && leftNavMinimal && (
        <View style={[a.w_full, {height: 32}]}>
          <AppLanguageDropdown />
        </View>
      )}
    </View>
  )
}
