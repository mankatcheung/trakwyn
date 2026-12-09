import {
  Bell,
  ChartColumn,
  ChevronRight,
  Database,
  FileText,
  Globe,
  Palette,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Star,
  Trash2,
  TriangleAlert,
} from 'lucide-react-native';
import React from 'react';

import { Icon } from '../../../components/Icon';

export interface SettingsIconProps {
  color: string;
}

export const SlidersIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={SlidersHorizontal} color={color} />
);
export const ShieldIcon = ({ color }: SettingsIconProps) => <Icon icon={Shield} color={color} />;
export const StarIcon = ({ color }: SettingsIconProps) => <Icon icon={Star} color={color} />;
export const RefreshIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={RefreshCw} color={color} />
);
export const BellIcon = ({ color }: SettingsIconProps) => <Icon icon={Bell} color={color} />;
export const DatabaseIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={Database} color={color} />
);
export const WarningIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={TriangleAlert} color={color} />
);
export const PaletteIcon = ({ color }: SettingsIconProps) => <Icon icon={Palette} color={color} />;
export const GlobeIcon = ({ color }: SettingsIconProps) => <Icon icon={Globe} color={color} />;
export const ChartIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={ChartColumn} color={color} />
);
export const TrashSettingsIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={Trash2} color={color} />
);
export const DocumentIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={FileText} color={color} />
);
export const ChevronRightIcon = ({ color }: SettingsIconProps) => (
  <Icon icon={ChevronRight} color={color} />
);
