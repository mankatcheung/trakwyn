import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import React from 'react';

import { Icon, ICON_SIZE, type IconProps } from '../../../components/Icon';

interface ThumbIconProps extends IconProps {
  direction: 'up' | 'down';
  /** Filled in when the thumb is the chosen one. */
  filled?: boolean;
}

export function ThumbIcon({ direction, color, filled = false, size = ICON_SIZE }: ThumbIconProps) {
  return (
    <Icon
      icon={direction === 'up' ? ThumbsUp : ThumbsDown}
      color={color}
      size={size}
      fill={filled ? color : undefined}
      fillOpacity={filled ? 0.25 : undefined}
    />
  );
}
