import React, { useCallback } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { SocketProvider } from './context/SocketContext';
import { LoginScreen } from './components/LoginScreen';
import { AppShellLayout } from './components/layouts/AppShellLayout';
import { BentoLayout } from './components/layouts/BentoLayout';
import { TopTabsLayout } from './components/layouts/TopTabsLayout';
import { SplitWorkspaceLayout } from './components/layouts/SplitWorkspaceLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { QrShareModal } from './components/ui/QrShareModal';
import { CommandPalette } from './components/ui/CommandPalette';

import { OverviewModule } from './components/modules/OverviewModule';
import { MonitoringModule } from './components/modules/MonitoringModule';
import { SystemInfoModule } from './components/modules/SystemInfoModule';
import { TerminalModule } from './components/modules/TerminalModule';
import { FileExplorerModule } from './components/modules/FileExplorerModule';
import { ScreenshotModule } from './components/modules/ScreenshotModule';
import { ProcessManagerModule } from './components/modules/ProcessManagerModule';
import { NetworkModule } from './components/modules/NetworkModule';
import { SystemToolsModule } from './components/modules/SystemToolsModule';
import { ClipboardModule } from './components/modules/ClipboardModule';
import { SchedulerModule } from './components/modules/SchedulerModule';
import { SecurityAuditModule } from './components/modules/SecurityAuditModule';

function AuthenticatedWorkspace() {
  const { layout } = useApp();

  const renderModule = useCallback((id, props = {}) => {
    switch (id) {
      case 'overview':
        return <OverviewModule {...props} />;
      case 'monitoring':
        return <MonitoringModule {...props} />;
      case 'sysinfo':
        return <SystemInfoModule {...props} />;
      case 'terminal':
        return <TerminalModule {...props} />;
      case 'files':
        return <FileExplorerModule {...props} />;
      case 'screenshot':
        return <ScreenshotModule {...props} />;
      case 'processes':
        return <ProcessManagerModule {...props} />;
      case 'network':
        return <NetworkModule {...props} />;
      case 'tools':
        return <SystemToolsModule {...props} />;
      case 'clipboard':
        return <ClipboardModule {...props} />;
      case 'scheduler':
        return <SchedulerModule {...props} />;
      case 'security':
        return <SecurityAuditModule {...props} />;
      default:
        return <OverviewModule {...props} />;
    }
  }, []);

  let LayoutComponent = AppShellLayout;
  if (layout === 'bento') LayoutComponent = BentoLayout;
  else if (layout === 'topTabs') LayoutComponent = TopTabsLayout;
  else if (layout === 'split') LayoutComponent = SplitWorkspaceLayout;

  return (
    <>
      <LayoutComponent renderModule={renderModule} />
      <QrShareModal />
      <CommandPalette />
    </>
  );
}

function AppRouter() {
  const { isAuthenticated, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)]">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
      </div>
    );
  }

  return isAuthenticated ? <AuthenticatedWorkspace /> : <LoginScreen />;
}

export default function App() {
  return (
    <AppProvider>
      <SocketProvider>
        <AppRouter />
        <ToastContainer />
      </SocketProvider>
    </AppProvider>
  );
}
