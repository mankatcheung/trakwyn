import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Check,
  CircleQuestionMark,
  EllipsisVertical,
  File,
  Funnel,
  Ghost,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
} from 'lucide-react-native';
import React from 'react';

import { Icon, ICON_SIZE, ICON_SIZE_SMALL, type IconProps } from '../../../components/Icon';

export const SearchIcon = ({ color, size = ICON_SIZE }: IconProps) => (
  <Icon icon={Search} color={color} size={size} />
);
export const RestoreIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={RotateCcw} color={color} size={size} />
);
export const DeleteForeverIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Trash2} color={color} size={size} />
);

interface FillableIconProps extends IconProps {
  filled?: boolean;
}

export const StarIcon = ({ color, size = ICON_SIZE_SMALL, filled = false }: FillableIconProps) => (
  <Icon icon={Star} color={color} size={size} fill={filled ? color : undefined} />
);
export const GhostIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Ghost} color={color} size={size} />
);
export const SlidersIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={SlidersHorizontal} color={color} size={size} />
);
export const TrashIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Trash2} color={color} size={size} />
);
export const FilterIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Funnel} color={color} size={size} />
);
export const ChevronDownIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={ChevronDown} color={color} size={size} />
);
export const ChevronUpIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={ChevronUp} color={color} size={size} />
);
export const ChevronRightIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={ChevronRight} color={color} size={size} />
);
export const QuestionIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={CircleQuestionMark} color={color} size={size} />
);
export const MessageIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={MessageCircle} color={color} size={size} />
);
export const PlusIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Plus} color={color} size={size} />
);
export const PencilIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Pencil} color={color} size={size} />
);
export const CheckIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Check} color={color} size={size} />
);
export const FileIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={File} color={color} size={size} />
);
export const MoreVerticalIcon = ({ color, size = ICON_SIZE }: IconProps) => (
  <Icon icon={EllipsisVertical} color={color} size={size} />
);
export const UploadIcon = ({ color, size = ICON_SIZE_SMALL }: IconProps) => (
  <Icon icon={Upload} color={color} size={size} />
);
