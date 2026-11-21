import {forwardRef} from 'react'
import {type TextProps} from 'react-native'
import Svg, {
  Path,
  type PathProps,
  Rect,
  type SvgProps,
} from 'react-native-svg'

import {flatten, useTheme} from '#/alf'

type Props = {
  allowVariants?: boolean
  fill?: PathProps['fill']
  style?: TextProps['style']
} & Omit<SvgProps, 'style'>

function isWhiteColor(value: PathProps['fill']): boolean {
  if (typeof value !== 'string') return false
  const normalized = value.trim().toLowerCase()
  return (
    normalized === 'white' ||
    normalized === '#fff' ||
    normalized === '#ffffff' ||
    normalized === 'rgb(255, 255, 255)'
  )
}

export const Logo = forwardRef(function LogoImpl(props: Props, ref) {
  const t = useTheme()
  const {allowVariants: _allowVariants = true, fill, ...rest} = props
  const styles = flatten(props.style)
  // @ts-expect-error numeric width coercion matches upstream Logo contract
  const size = parseInt(rest.width || 32, 10)

  const whiteRequested = isWhiteColor(fill)
  const useDefaultMark = !fill || fill === 'sky'

  let markFill: PathProps['fill']
  let markStroke: string | undefined
  let primaryWaveFill: string
  let secondaryArcFill: string
  let secondaryArcOpacity: number

  if (whiteRequested) {
    // Avoid white-on-white when callers pass fill="white" over dark or gradient surfaces
    markFill = 'rgba(255, 255, 255, 0.14)'
    markStroke = 'rgba(255, 255, 255, 0.35)'
    primaryWaveFill = '#FFFFFF'
    secondaryArcFill = '#FFFFFF'
    secondaryArcOpacity = 0.65
  } else if (useDefaultMark) {
    markFill = t.scheme === 'dark' ? '#16181C' : '#0F1419'
    markStroke = t.scheme === 'dark' ? '#2F3336' : '#272C30'
    primaryWaveFill = t.scheme === 'dark' ? '#E7E9EA' : '#FFFFFF'
    secondaryArcFill = '#1D9BF0'
    secondaryArcOpacity = 0.92
  } else {
    markFill = fill
    markStroke = undefined
    primaryWaveFill = '#FFFFFF'
    secondaryArcFill = '#FFFFFF'
    secondaryArcOpacity = 0.55
  }

  return (
    <Svg
      fill="none"
      // @ts-expect-error ref forwarding matches upstream Logo contract
      ref={ref}
      viewBox="0 0 64 64"
      accessibilityLabel="QuantWave"
      {...rest}
      style={[{width: size, height: size}, styles]}>
      <Rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill={markFill}
        stroke={markStroke}
        strokeWidth={markStroke ? 2 : 0}
      />
      <Path
        fill={primaryWaveFill}
        d="M14 36.5C18.5 23 23.2 19 26.8 19c3.4 0 5.3 4.8 7.5 11.2 1.7 4.9 3.1 7.6 5.1 7.6 2.2 0 4.3-3.8 6.4-11.3a2.6 2.6 0 1 1 5 1.4C47.9 38.6 44.4 43 39.2 43c-4.7 0-7.5-4.3-9.8-11-1.4-4-2.4-6.4-3.6-6.4-1.6 0-4.1 3.7-6.9 12.6a2.6 2.6 0 1 1-4.9-1.7Z"
      />
      <Path
        fill={secondaryArcFill}
        fillOpacity={secondaryArcOpacity}
        d="M17.5 46.5c6.2-3.4 13.8-3.4 20 0 3.7 2 7.7 2.2 11.5.5a2 2 0 1 1 1.6 3.7c-5 2.2-10.3 2-15-.5-5-2.7-11.2-2.7-16.2 0a2 2 0 1 1-1.9-3.7Z"
      />
    </Svg>
  )
})
