import { Send } from 'lucide-react-native';
import React from 'react';

import { Icon, ICON_SIZE, type IconProps } from '../../../components/Icon';

export function SendIcon({ color, size = ICON_SIZE }: IconProps) {
  return <Icon icon={Send} color={color} size={size} />;
}
