import {
  Bell,
  CalendarDays,
  ChartColumn,
  Columns3,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Rows3,
  Settings,
  Trash2,
  X,
} from 'lucide-react-native';
import React from 'react';

import { Icon } from '../Icon';

export interface NavIconProps {
  color: string;
}

export const ApplicationsIcon = ({ color }: NavIconProps) => <Icon icon={Rows3} color={color} />;
export const BoardIcon = ({ color }: NavIconProps) => <Icon icon={Columns3} color={color} />;
export const CalendarIcon = ({ color }: NavIconProps) => <Icon icon={CalendarDays} color={color} />;
export const DashboardIcon = ({ color }: NavIconProps) => (
  <Icon icon={LayoutDashboard} color={color} />
);
export const AnalyticsIcon = ({ color }: NavIconProps) => <Icon icon={ChartColumn} color={color} />;
export const AssistantIcon = ({ color }: NavIconProps) => (
  <Icon icon={MessageCircle} color={color} />
);
export const NotificationsIcon = ({ color }: NavIconProps) => <Icon icon={Bell} color={color} />;
export const SettingsIcon = ({ color }: NavIconProps) => <Icon icon={Settings} color={color} />;
export const TrashIcon = ({ color }: NavIconProps) => <Icon icon={Trash2} color={color} />;
export const SignOutIcon = ({ color }: NavIconProps) => <Icon icon={LogOut} color={color} />;
export const CloseIcon = ({ color }: NavIconProps) => <Icon icon={X} color={color} />;
