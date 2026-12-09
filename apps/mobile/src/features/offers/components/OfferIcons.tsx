import { ArrowLeftRight, Check, Pencil, Plus, Trash2 } from 'lucide-react-native';
import React from 'react';

import { Icon, ICON_SIZE, ICON_SIZE_SMALL, type IconProps } from '../../../components/Icon';

export const PlusIcon = ({ color, size = ICON_SIZE }: IconProps) => (
  <Icon icon={Plus} color={color} size={size} />
);
export const PencilIcon = ({ color, size = ICON_SIZE }: IconProps) => (
  <Icon icon={Pencil} color={color} size={size} />
);
export const TrashIcon = ({ color, size = ICON_SIZE }: IconProps) => (
  <Icon icon={Trash2} color={color} size={size} />
);
export const SwapIcon = ({ color, size = ICON_SIZE }: IconProps) => (
  <Icon icon={ArrowLeftRight} color={color} size={size} />
);
export const CheckIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Check} color={color} size={size} />
);
