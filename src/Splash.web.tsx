/*
 * This is a reimplementation of what exists in our HTML template files
 * already. Once the React tree mounts, this is what gets rendered first, until
 * the app is ready to go.
 */

import {useEffect, useRef, useState} from 'react'
import Svg, {Defs, LinearGradient, Path, Rect, Stop} from 'react-native-svg'

import {atoms as a, flattenToCSS} from '#/alf'

const size = 96

export function Splash({
  isReady,
  children,
}: React.PropsWithChildren<{
  isReady: boolean
}>) {
  const [isAnimationComplete, setIsAnimationComplete] = useState(false)
  const splashRef = useRef<HTMLDivElement>(null)

  // hide the static one that's baked into the HTML - gets replaced by our React version below
  useEffect(() => {
    // double rAF ensures that the React version gets painted first
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const splash = document.getElementById('splash')
        if (splash) {
          splash.remove()
        }
      })
    })
  }, [])

  // when ready, we fade/scale out
  useEffect(() => {
    if (!isReady) return

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const node = splashRef.current
    if (!node || reduceMotion) {
      setIsAnimationComplete(true)
      return
    }

    const animation = node.animate(
      [
        {opacity: 1, transform: 'scale(1)'},
        {opacity: 0, transform: 'scale(1.5)'},
      ],
      {
        duration: 300,
        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
        fill: 'forwards',
      },
    )
    animation.onfinish = () => setIsAnimationComplete(true)

    return () => {
      animation.cancel()
    }
  }, [isReady])

  return (
    <>
      {isReady && children}

      {!isAnimationComplete && (
        <div
          ref={splashRef}
          style={flattenToCSS([
            a.fixed,
            a.inset_0,
            a.flex,
            a.align_center,
            a.justify_center,
            // to compensate for the `top: -50px` below
            {transformOrigin: 'center calc(50% - 50px)'},
          ])}>
          <Svg
            fill="none"
            viewBox="0 0 64 64"
            accessibilityLabel="QuantWave"
            style={[a.relative, {width: size, height: size, top: -50}]}>
            <Defs>
              <LinearGradient
                id="quantwave-splash-bg"
                x1="0"
                y1="0"
                x2="1"
                y2="1">
                <Stop offset="0" stopColor="#16181C" stopOpacity="1" />
                <Stop offset="1" stopColor="#000000" stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect
              x="2"
              y="2"
              width="60"
              height="60"
              rx="16"
              fill="url(#quantwave-splash-bg)"
              stroke="#2F3336"
              strokeWidth="1.5"
            />
            <Path
              fill="#FFFFFF"
              d="M14 36.5C18.5 23 23.2 19 26.8 19c3.4 0 5.3 4.8 7.5 11.2 1.7 4.9 3.1 7.6 5.1 7.6 2.2 0 4.3-3.8 6.4-11.3a2.6 2.6 0 1 1 5 1.4C47.9 38.6 44.4 43 39.2 43c-4.7 0-7.5-4.3-9.8-11-1.4-4-2.4-6.4-3.6-6.4-1.6 0-4.1 3.7-6.9 12.6a2.6 2.6 0 1 1-4.9-1.7Z"
            />
            <Path
              fill="#1D9BF0"
              d="M17.5 46.5c6.2-3.4 13.8-3.4 20 0 3.7 2 7.7 2.2 11.5.5a2 2 0 1 1 1.6 3.7c-5 2.2-10.3 2-15-.5-5-2.7-11.2-2.7-16.2 0a2 2 0 1 1-1.9-3.7Z"
            />
          </Svg>
        </div>
      )}
    </>
  )
}
