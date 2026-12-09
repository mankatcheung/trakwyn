import type { LucideIcon } from 'lucide-react-native';
import React from 'react';

/** The two icon sizes the app uses: 18 by default, 16 inside dense rows and chips. */
export const ICON_SIZE = 18;
export const ICON_SIZE_SMALL = 16;
/** Every icon is drawn at this stroke, whatever its size (JEF-742). */
export const ICON_STROKE_WIDTH = 1.5;

export interface IconProps {
  /** Always a text role from the theme (`colors.text`, `colors.textMuted`, ...), never an icon-only colour. */
  color: string;
  size?: number;
}

interface IconWrapperProps extends IconProps {
  icon: LucideIcon;
  fill?: string;
  fillOpacity?: number;
}

/**
 * The one place a lucide glyph gets its size and stroke, so every icon in the app
 * matches the web app's set at the same weight. Hand-drawn icon files wrap this
 * instead of drawing their own paths.
 */
export function Icon({
  icon: Glyph,
  color,
  size = ICON_SIZE,
  fill,
  fillOpacity,
}: IconWrapperProps) {
  return (
    <Glyph
      size={size}
      color={color}
      strokeWidth={ICON_STROKE_WIDTH}
      absoluteStrokeWidth
      fill={fill ?? 'none'}
      fillOpacity={fillOpacity}
    />
  );
}
