import React from 'react';
import {
  CreditCard,
  Wrench,
  Bell,
  ShieldCheck,
  Building2,
  Users,
  Wallet,
  Home,
  House,
  UserCheck,
  FileText,
  Clock,
  QrCode,
  Car,
  Truck,
  Phone,
  MessageSquare,
  Baby,
  Users2,
  UsersRound,
  Search,
  SearchCode,
  CarFront,
  PackageCheck,
  PhoneCall,
  BarChart3,
  ChartBar,
  ChartPie,
  Plus,
  PlusCircle,
  ListOrdered,
  Kanban,
  BellRing,
  LayoutDashboard,
  FileEdit,
  FilePenLine,
  Vote,
  Calculator,
  Settings,
  Settings2,
  Layers,
  Building,
  FileSpreadsheet,
  ShieldAlert,
  ScanLine,
  ScanQrCode,
  CalendarCheck,
  CalendarDays,
  CalendarCog,
  Receipt,
  ReceiptIndianRupee,
  BookOpenCheck,
  ClipboardList,
  SlidersHorizontal,
  FolderGit2,
  UserPlus,
  ShieldX,
  ShieldBan,
  IdCardLanyard,
  Filter,
  Ticket,
  TicketCheck,
  TicketPlus,
  Route,
  ListTodo,
  UserX,
  UserRoundCog,
  Megaphone,
  Coins,
  Compass,
  KeyRound,
  DoorOpen,
  AlertCircle,
  ScrollText,
  BadgeCheck,
  Sparkles,
  Shield,
  ContactRound,
  History,
  CalendarClock,
  WalletCards,
  Workflow,
  Sliders,
  MonitorCog,
  LineChart,
  ClipboardCheck,
} from 'lucide-react-native';

import { useTheme } from '../../lib/theme/useTheme';

// Feature category palette (encodes the feature group, so it stays literal).
// Each light-mode category colour maps to a brighter tone for dark mode.
const DARK_MODE_COLOR_MAP: Record<string, string> = {
  '#2563EB': '#60A5FA', // Blue
  '#16A34A': '#4ADE80', // Green
  '#EA580C': '#FB923C', // Orange
  '#7C3AED': '#C084FC', // Purple
  '#DB2777': '#F472B6', // Pink
  '#DC2626': '#F87171', // Red
  '#0D9488': '#2DD4BF', // Teal
  '#475569': '#94A3B8', // Slate
  '#6366F1': '#818CF8', // Indigo
};

export interface FeatureIconProps {
  iconName: string;
  color: string;
  size?: number;
  strokeWidth?: number;
  /** Optional soft fill for the duotone look. */
  fill?: string;
}

export const FeatureIcon: React.FC<FeatureIconProps> = ({
  iconName,
  color,
  size = 28,
  strokeWidth = 2.3,
  fill = 'none',
}) => {
  const { isDark } = useTheme();
  const effectiveColor = (isDark && DARK_MODE_COLOR_MAP[color]) ? DARK_MODE_COLOR_MAP[color] : color;

  switch (iconName) {
    // Visitor & Gate Security
    case 'MonitorCog':
      return <MonitorCog size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ContactRound':
      return <ContactRound size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'IdCardLanyard':
      return <IdCardLanyard size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'TicketCheck':
      return <TicketCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ShieldBan':
      return <ShieldBan size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ShieldX':
      return <ShieldX size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'History':
      return <History size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'DoorOpen':
      return <DoorOpen size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'BadgeCheck':
      return <BadgeCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;

    // Amenities & Booking
    case 'LayoutDashboard':
      return <LayoutDashboard size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Compass':
      return <Compass size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'CalendarCheck':
      return <CalendarCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'WalletCards':
      return <WalletCards size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'SlidersHorizontal':
      return <SlidersHorizontal size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Settings2':
      return <Settings2 size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'CalendarCog':
      return <CalendarCog size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'CalendarDays':
      return <CalendarDays size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'BookOpenCheck':
      return <BookOpenCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ReceiptIndianRupee':
      return <ReceiptIndianRupee size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Wrench':
      return <Wrench size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ScanQrCode':
      return <ScanQrCode size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ScanLine':
      return <ScanLine size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ClipboardList':
      return <ClipboardList size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;

    // Complaints & Maintenance
    case 'ChartBar':
    case 'BarChart3':
      return <ChartBar size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'TicketPlus':
      return <TicketPlus size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Plus':
      return <Plus size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'PlusCircle':
      return <PlusCircle size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Route':
      return <Route size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ListTodo':
      return <ListTodo size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'UsersRound':
    case 'Users2':
      return <UsersRound size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'UserCheck':
      return <UserCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;

    // Notice Board & Polls
    case 'Megaphone':
      return <Megaphone size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'FilePenLine':
    case 'FileEdit':
      return <FilePenLine size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Vote':
      return <Vote size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;

    // Billing & Financial Suite
    case 'FileText':
      return <FileText size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'LineChart':
      return <LineChart size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ClipboardCheck':
      return <ClipboardCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ChartPie':
      return <ChartPie size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Calculator':
      return <Calculator size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Receipt':
      return <Receipt size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Wallet':
      return <Wallet size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'CreditCard':
      return <CreditCard size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Coins':
      return <Coins size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;

    // Administration & Security
    case 'UserRoundCog':
      return <UserRoundCog size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Users':
      return <Users size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'House':
    case 'Home':
      return <House size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ShieldCheck':
      return <ShieldCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Settings':
      return <Settings size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Workflow':
      return <Workflow size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Layers':
      return <Layers size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Building':
    case 'Building2':
      return <Building2 size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Sliders':
      return <Sliders size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;

    // Common Fallbacks
    case 'Ticket':
      return <Ticket size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'UserX':
      return <UserX size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'KeyRound':
      return <KeyRound size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'AlertCircle':
      return <AlertCircle size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ScrollText':
      return <ScrollText size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Sparkles':
      return <Sparkles size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Shield':
      return <Shield size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Bell':
      return <Bell size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Clock':
      return <Clock size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'QrCode':
      return <QrCode size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Car':
      return <Car size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Truck':
      return <Truck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Phone':
      return <Phone size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'MessageSquare':
      return <MessageSquare size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Baby':
      return <Baby size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Search':
      return <Search size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'SearchCode':
      return <SearchCode size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'CarFront':
      return <CarFront size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'PackageCheck':
      return <PackageCheck size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'PhoneCall':
      return <PhoneCall size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ListOrdered':
      return <ListOrdered size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Kanban':
      return <Kanban size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'BellRing':
      return <BellRing size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'ShieldAlert':
      return <ShieldAlert size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'FolderGit2':
      return <FolderGit2 size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'UserPlus':
      return <UserPlus size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'Filter':
      return <Filter size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    case 'CalendarClock':
      return <CalendarClock size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
    default:
      return <Building2 size={size} color={effectiveColor} strokeWidth={strokeWidth} fill={fill} />;
  }
};

export default FeatureIcon;

