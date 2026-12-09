import { Trash2 } from 'lucide-react-native';
import React from 'react';

import { Icon, ICON_SIZE, type IconProps } from '../../../components/Icon';

export function TrashIcon({ color, size = ICON_SIZE }: IconProps) {
  return <Icon icon={Trash2} color={color} size={size} />;
}
