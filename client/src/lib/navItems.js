import {
  LayoutDashboard,
  Activity,
  Cpu,
  Terminal,
  FolderOpen,
  Monitor,
  ListChecks,
  Network,
  Wrench,
  Clipboard,
  Clock,
  ShieldCheck,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', icon: LayoutDashboard, group: 'core', mobilePrimary: true },
  { id: 'monitoring', icon: Activity, group: 'core', mobilePrimary: true },
  { id: 'terminal', icon: Terminal, group: 'manage', mobilePrimary: true },
  { id: 'files', icon: FolderOpen, group: 'manage', mobilePrimary: true },
  { id: 'processes', icon: ListChecks, group: 'manage', mobilePrimary: false },
  { id: 'screenshot', icon: Monitor, group: 'core', mobilePrimary: false },
  { id: 'sysinfo', icon: Cpu, group: 'core', mobilePrimary: false },
  { id: 'network', icon: Network, group: 'tools', mobilePrimary: false },
  { id: 'tools', icon: Wrench, group: 'tools', mobilePrimary: false },
  { id: 'clipboard', icon: Clipboard, group: 'tools', mobilePrimary: false },
  { id: 'scheduler', icon: Clock, group: 'tools', mobilePrimary: false },
  { id: 'security', icon: ShieldCheck, group: 'system', mobilePrimary: false },
];
