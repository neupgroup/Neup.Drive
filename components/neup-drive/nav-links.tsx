'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { BarChart3, FolderKanban, Globe, HardDrive, Home, Search, Share, Trash2, Upload, Users } from 'lucide-react';

import { cn } from '@neup/core/utils';
import { NEUP_DRIVE_HOME_PATH, NEUP_DRIVE_SHARED_PATH, NEUP_DRIVE_STORAGE_PATH } from './routes';

const primaryNavLinks = [
  { href: NEUP_DRIVE_HOME_PATH, icon: Home, label: 'Home' },
  { href: '/search', icon: Search, label: 'Search' },
  { href: '/upload', icon: Upload, label: 'Upload' },
  { href: NEUP_DRIVE_STORAGE_PATH, icon: HardDrive, label: 'Storage' },
  { href: '/projects', icon: FolderKanban, label: 'Projects' },
  { href: NEUP_DRIVE_SHARED_PATH, icon: Share, label: 'Shared' },
  { href: '/webdisk', icon: Globe, label: 'WebDisk' },
  { href: '/analytics', icon: BarChart3, label: 'Analytics' },
  { href: '/trash', icon: Trash2, label: 'Trash' },
];

const managementNavLinks = [
  { href: '/manage', icon: Home, label: 'Home' },
  { href: '/manage/profiles', icon: Users, label: 'Profiles' },
  { href: '/manage/storage', icon: HardDrive, label: 'Storage' },
  { href: '/manage/analytics', icon: BarChart3, label: 'Analytics' },
];

// Render one labeled group using the shared Neup.Cloud sidebar spacing and states.
function NavSection({
  title,
  links,
  pathname,
}: {
  title?: string;
  links: Array<{ href: string; icon: React.ComponentType<{ className?: string }>; label: string }>;
  pathname: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      {title ? (
        <div className="px-3 pt-4 text-xs font-semibold uppercase text-muted-foreground">
          {title}
        </div>
      ) : null}
      {links.map((link) => {
        const isActive = pathname === link.href || (link.href !== '/home' && pathname.startsWith(`${link.href}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted',
              isActive && 'bg-primary/15 font-semibold text-primary'
            )}
          >
            <link.icon className="h-4 w-4 shrink-0" />
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}

// Render the primary Drive sections and the management section in the sidebar.
export function NavLinks() {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-1">
      <NavSection links={primaryNavLinks} pathname={pathname} />
      <NavSection title="Management" links={managementNavLinks} pathname={pathname} />
    </div>
  );
}

// Render compact Drive navigation links in the legacy mobile header menu.
export function MobileNavLinks({
  tone = 'default',
}: {
  tone?: 'default' | 'header';
}) {
  const pathname = usePathname();
  const activeClassName =
    tone === 'header' ? 'bg-blue-500/12 text-blue-700' : 'bg-primary/15 font-semibold text-primary';
  const inactiveClassName =
    tone === 'header'
      ? 'text-muted-foreground hover:bg-muted hover:text-foreground'
      : 'text-muted-foreground hover:bg-muted';

  return (
    <>
      <div className="px-3 pt-4 text-xs font-semibold uppercase text-muted-foreground">
        Main
      </div>
      {primaryNavLinks.map((link) => {
        const isActive = pathname === link.href || (link.href !== '/home' && pathname.startsWith(`${link.href}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted',
              isActive ? activeClassName : inactiveClassName
            )}
          >
            <link.icon className="h-4 w-4 shrink-0" />
            {link.label}
          </Link>
        );
      })}
      <div className="px-3 pt-4 text-xs font-semibold uppercase text-muted-foreground">
        Management
      </div>
      {managementNavLinks.map((link) => {
        const isActive = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted',
              isActive ? activeClassName : inactiveClassName
            )}
          >
            <link.icon className="h-4 w-4 shrink-0" />
            {link.label}
          </Link>
        );
      })}
    </>
  );
}
