import {
  Briefcase,
  ChevronDown,
  Circle,
  CircleAlert,
  CircleCheck,
  Clock,
  FileText,
  X,
} from 'lucide-react-native';
import React from 'react';

import { Icon } from '../../../components/Icon';

export interface DashboardIconProps {
  color: string;
}

export const BriefcaseIcon = ({ color }: DashboardIconProps) => (
  <Icon icon={Briefcase} color={color} />
);
export const DocumentIcon = ({ color }: DashboardIconProps) => (
  <Icon icon={FileText} color={color} />
);
export const ClockIcon = ({ color }: DashboardIconProps) => <Icon icon={Clock} color={color} />;
export const CheckCircleIcon = ({ color }: DashboardIconProps) => (
  <Icon icon={CircleCheck} color={color} />
);
export const AlertCircleIcon = ({ color }: DashboardIconProps) => (
  <Icon icon={CircleAlert} color={color} />
);
export const OutlineCircleIcon = ({ color }: DashboardIconProps) => (
  <Icon icon={Circle} color={color} />
);
export const CloseIcon = ({ color }: DashboardIconProps) => <Icon icon={X} color={color} />;
export const ChevronDownIcon = ({ color }: DashboardIconProps) => (
  <Icon icon={ChevronDown} color={color} />
);
