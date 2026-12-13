'use client';
import * as React from 'react';
import { PanelLeft } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import { Link } from '@neup/components/ui/link';
import { Sheet, SheetContent, SheetTrigger } from '@neup/components/ui/sheet';
import { Logo } from '@/components/icons';
import { MobileNavLinks } from './nav-links';
import { NEUP_DRIVE_HOME_PATH } from './routes';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/neup-drive/card-group';


function MobileSidebar() {
  return (
    <Sheet>
      <SheetTrigger asChild>
          <Button
            size="icon"
            type="outlined"
            variant="tertiary"
            preIcon={<PanelLeft />}
          className="sm:hidden border-border bg-white text-foreground hover:bg-blue-500/8 hover:text-blue-700 active:bg-blue-500/8"
        >
          <span className="sr-only">Toggle Menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="sm:max-w-xs bg-card">
        <nav className="flex h-full flex-col gap-6 text-lg font-medium">
          <Link
            href={NEUP_DRIVE_HOME_PATH}
            className="group flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-full border border-border bg-white text-lg font-semibold text-foreground md:text-base"
          >
            <Logo className="h-5 w-5 transition-all group-hover:scale-110" />
            <span className="sr-only">Neup.Drive</span>
          </Link>
          <MobileNavLinks tone="header" />
          <div className="mt-auto">
            <Card>
              <CardHeader>
                <CardTitle>Upgrade to Pro</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 mt-2 text-center text-2xl font-bold">$10 <span className="text-base font-normal text-muted-foreground">/month</span></div>
                <Button
                  size="sm"
                  className="w-full bg-blue-600 text-white hover:bg-blue-600/90 active:bg-blue-600/90"
                >
                  Upgrade
                </Button>
              </CardContent>
            </Card>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}


export function Header() {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center border-b bg-white backdrop-blur-sm shadow-lg">
      <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-10 flex items-center gap-4">
        <MobileSidebar />
        <Link href={NEUP_DRIVE_HOME_PATH} className="flex items-center gap-2 text-lg font-semibold">
          <Logo className="h-6 w-6 transition-all hover:scale-110" />
          <span className="font-bold">Neup.Drive</span>
        </Link>
      </div>
    </header>
  );
}
