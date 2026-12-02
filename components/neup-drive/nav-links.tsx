'use client';

import { usePathname } from 'next/navigation';
import { BarChart3, FolderKanban, Globe, HardDrive, Home, Share, Trash2, Users } from 'lucide-react';

import { NavLink } from '@neup/components/ui/nav-link';
import { cn } from '@neup/core/utils';
import { NEUP_DRIVE_HOME_PATH, NEUP_DRIVE_SHARED_PATH, NEUP_DRIVE_STORAGE_PATH } from './routes';

const primaryNavLinks = [
  { href: NEUP_DRIVE_HOME_PATH, icon: Home, label: 'Home' },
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
        <div className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {title}
        </div>
      ) : null}
      {links.map((link) => {
        const isActive = pathname === link.href;
        return (
          <NavLink
            key={link.href}
            variant="tertiary"
            href={link.href}
            active={isActive}
            className={cn(
              'justify-start rounded-xl text-muted-foreground transition-colors hover:bg-primary/[0.07] hover:text-foreground',
              isActive && 'bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary'
            )}
          >
            <link.icon className="mr-2 h-4 w-4" />
            {link.label}
          </NavLink>
        );
      })}
    </div>
  );
}

export function NavLinks() {
  const pathname = usePathname();

  return (
    <div className="flex flex-col gap-3">
      <NavSection links={primaryNavLinks} pathname={pathname} />
      <NavSection title="Management" links={managementNavLinks} pathname={pathname} />
    </div>
  );
}

export function MobileNavLinks({
  tone = 'default',
}: {
  tone?: 'default' | 'header';
}) {
  const pathname = usePathname();
  const activeClassName =
    tone === 'header' ? 'bg-blue-500/12 text-blue-700' : 'bg-primary/10 text-primary';
  const inactiveClassName =
    tone === 'header'
      ? 'text-muted-foreground hover:bg-blue-500/8 hover:text-blue-700 active:bg-blue-500/8'
      : 'text-muted-foreground hover:bg-primary/[0.07] hover:text-foreground';

  return (
    <>
      <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Main
      </div>
      {primaryNavLinks.map((link) => {
        const isActive = pathname === link.href;
        return (
          <NavLink
            key={link.href}
            href={link.href}
            active={isActive}
            className={cn(
              'flex items-center gap-4 rounded-xl px-2.5 py-2 transition-colors',
              isActive ? activeClassName : inactiveClassName
            )}
          >
            <link.icon className="h-5 w-5" />
            {link.label}
          </NavLink>
        );
      })}
      <div className="px-2.5 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Management
      </div>
      {managementNavLinks.map((link) => {
        const isActive = pathname === link.href;
        return (
          <NavLink
            key={link.href}
            href={link.href}
            active={isActive}
            className={cn(
              'flex items-center gap-4 rounded-xl px-2.5 py-2 transition-colors',
              isActive ? activeClassName : inactiveClassName
            )}
          >
            <link.icon className="h-5 w-5" />
            {link.label}
          </NavLink>
        );
      })}
    </>
  );
}
