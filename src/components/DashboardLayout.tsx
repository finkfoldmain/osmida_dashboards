'use client';

import { useState } from 'react';
import { Menu, Eye, LogOut } from 'lucide-react';
import Sidebar from './Sidebar';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '@/context/AuthContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isImpersonating, client, stopImpersonating } = useAuth();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-primary">
        <Sidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Main content — offset for tablet (icon sidebar) and desktop (full sidebar) */}
        <div className="md:pl-16 lg:pl-60">
          {/* Master Admin Impersonation Persistent Banner */}
          {isImpersonating && (
            <div className="sticky top-0 z-30 bg-accent text-white px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-semibold shadow-lg">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 animate-pulse shrink-0" />
                <span>
                  <strong>Impersonation Mode:</strong> Viewing as &quot;{client?.name || 'Client'}&quot; {client?.city ? `(${client.city})` : ''}
                </span>
              </div>
              <button
                onClick={stopImpersonating}
                className="bg-black/30 hover:bg-black/50 text-white px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-white/20 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Exit & Return to Admin</span>
              </button>
            </div>
          )}

          {/* Mobile header */}
          <header className="md:hidden sticky top-0 z-20 bg-secondary/80 backdrop-blur-sm border-b border-border px-4 py-3 flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-text-secondary hover:text-text-primary p-1 cursor-pointer"
            >
              <Menu className="w-6 h-6" />
            </button>
            <span className="text-sm font-semibold text-text-primary">Osmida AI Platform</span>
          </header>

          <main className="p-3 sm:p-4 md:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
