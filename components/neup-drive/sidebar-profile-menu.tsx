'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Avatar, AvatarFallback, AvatarImage } from '@neup/components/ui/avatar';
import { Button } from '@neup/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@neup/components/ui/dropdown-menu';
import { Separator } from '@neup/components/ui/separator';

// Shows the account profile control only on the homepage.
export function SidebarProfileMenu({
  displayName,
  displayImage,
  secondaryLabel,
}: {
  displayName: string;
  displayImage?: string;
  secondaryLabel: string;
}) {
  const pathname = usePathname();
  if (pathname !== '/home') return null;

  const avatarFallback = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((segment) => segment[0]?.toUpperCase() || '')
    .join('') || 'NA';

  return (
    <>
      <Separator />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="tertiary" type="ghost" className="flex h-auto items-center justify-start gap-2 p-1">
            <Avatar className="h-9 w-9 border">
              <AvatarImage src={displayImage} alt={displayName} data-ai-hint="person face" />
              <AvatarFallback>{avatarFallback}</AvatarFallback>
            </Avatar>
            <div className="text-left">
              <div className="font-medium">{displayName}</div>
              <div className="text-xs text-muted-foreground">{secondaryLabel}</div>
            </div>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem asChild><Link href="/profile">My Account</Link></DropdownMenuItem>
          <DropdownMenuItem>Settings</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Logout</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
