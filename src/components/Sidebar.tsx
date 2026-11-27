'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Settings,
  LogOut,
  X,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import OsmidaBrand from './OsmidaBrand';

const clientNavItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/leads', label: 'Leads', icon: Users },
  { href: '/dashboard/visits', label: 'Site Visits', icon: CalendarCheck },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

const adminNavItems = [
  { href: '/dashboard/admin', label: 'Admin Panel', icon: ShieldCheck },
  { href: '/dashboard/settings', label: 'Platform Settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { client, isAdmin, isImpersonating, userRole, signOut, stopImpersonating } = useAuth();

  const isMasterAdminMode = isAdmin && !isImpersonating;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-secondary border-r border-border">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <Image
          src="/logo.png"
          alt="Osmida Ai"
          width={40}
          height={40}
          className="h-10 w-10 rounded-xl object-cover shadow-md border border-accent/25"
          priority
        />
        <OsmidaBrand size="md" showSubtitle subtitleText={isMasterAdminMode ? 'Platform' : 'Workspace'} />
        <button
          onClick={onClose}
          className="ml-auto lg:hidden text-text-muted hover:text-text-primary cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Organization / Header Card */}
      {isMasterAdminMode ? (
        <div className="px-5 py-3 border-b border-border bg-accent/5">
          <p className="text-[10px] text-accent uppercase font-bold tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            Platform Administrator
          </p>
          <p className="text-sm font-bold text-text-primary truncate mt-0.5">
            Osmida AI Master Admin
          </p>
          <p className="text-xs text-text-muted">Master Control Center</p>
        </div>
      ) : isImpersonating ? (
        <div className="px-5 py-3 border-b border-border bg-amber-500/10 border-l-2 border-l-amber-500">
          <p className="text-[10px] text-amber-400 uppercase font-bold tracking-wider flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 animate-pulse" />
            Impersonating Client
          </p>
          <p className="text-sm font-bold text-text-primary truncate mt-0.5">
            {client?.name || 'Client Workspace'}
          </p>
          {client?.city && (
            <p className="text-xs text-text-muted">{client.city}</p>
          )}
        </div>
      ) : client ? (
        <div className="px-5 py-3 border-b border-border">
          <p className="text-[10px] text-text-muted uppercase font-bold tracking-wider">
            {userRole === 'agent' ? 'Sales Agent' : (userRole === 'manager' ? 'Project Manager' : 'Client Workspace')}
          </p>
          <p className="text-sm font-bold text-text-primary truncate mt-0.5">
            {client.name}
          </p>
          {client.city && (
            <p className="text-xs text-text-muted">{client.city}</p>
          )}
        </div>
      ) : null}

      {/* Nav links */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {isMasterAdminMode ? (
          // Admin navigation
          adminNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-accent text-white shadow-md shadow-accent/20'
                    : 'text-text-secondary hover:text-text-primary hover:bg-card'
                }`}
              >
                <item.icon className="w-4.5 h-4.5" />
                {item.label}
              </Link>
            );
          })
        ) : (
          // Client & Impersonation navigation
          clientNavItems
            .filter((item) => userRole !== 'agent' || item.href !== '/dashboard/settings')
            .map((item) => {
              const isActive = pathname === item.href ||
                (item.href !== '/dashboard' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent/15 text-accent border border-accent/25 font-semibold'
                      : 'text-text-secondary hover:text-text-primary hover:bg-card'
                  }`}
                >
                  <item.icon className="w-4.5 h-4.5" />
                  {item.label}
                </Link>
              );
            })
        )}
      </nav>

      {/* Impersonation Exit & Sign out footer */}
      <div className="px-3 py-4 border-t border-border space-y-2">
        {isImpersonating && (
          <button
            onClick={stopImpersonating}
            className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 transition-all w-full cursor-pointer shadow-sm"
          >
            <LogOut className="w-3.5 h-3.5" />
            Exit Impersonation
          </button>
        )}

        <button
          onClick={signOut}
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-text-secondary hover:text-hot hover:bg-card transition-colors w-full cursor-pointer"
        >
          <LogOut className="w-4.5 h-4.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar — full width */}
      <aside className="hidden lg:block w-60 fixed inset-y-0 left-0 z-30">
        {sidebarContent}
      </aside>

      {/* Tablet sidebar — compact icon-only */}
      <aside className="hidden md:flex lg:hidden w-16 fixed inset-y-0 left-0 z-30 flex-col items-center bg-secondary border-r border-border py-4 gap-1">
        <div className="mb-4 px-2">
          <Image
            src="/logo.png"
            alt="Osmida AI"
            width={36}
            height={36}
            className="h-9 w-9 rounded-xl object-cover border border-accent/25"
          />
        </div>
        {(isMasterAdminMode ? adminNavItems : clientNavItems).map((item) => {
          const isActive = pathname === item.href || 
            (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`p-3 rounded-lg transition-colors ${
                isActive
                  ? 'bg-accent/15 text-accent border border-accent/25'
                  : 'text-text-secondary hover:text-text-primary hover:bg-card'
              }`}
            >
              <item.icon className="w-5 h-5" />
            </Link>
          );
        })}
        <button
          onClick={signOut}
          title="Sign Out"
          className="mt-auto p-3 text-text-secondary hover:text-hot transition-colors cursor-pointer"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="lg:hidden fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="lg:hidden fixed inset-y-0 left-0 w-72 z-50 shadow-2xl"
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
