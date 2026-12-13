import { CalendarDays, CircleUserRound, Fingerprint, UserRound } from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '@neup/components/ui/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/neup-drive/card-group';
import { getSignedInAccountInfo } from '@/lib/signed-in-account';

// Creates a readable initials fallback for the profile avatar.
function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

// Renders the signed-in user's account information.
export default async function ProfilePage() {
  const account = await getSignedInAccountInfo();

  if (!account) {
    return (
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <CardTitle>Your profile</CardTitle>
          <CardDescription>Sign in to view your account information.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const displayName = account.displayName || account.neupid || 'Drive user';
  const details = [
    { label: 'Display name', value: account.displayName || 'Not set', icon: UserRound },
    { label: 'Neup ID', value: account.neupid || 'Not connected', icon: CircleUserRound },
    { label: 'Account ID', value: account.accountId, icon: Fingerprint },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">Account</p>
        <h1 className="text-3xl font-bold font-headline tracking-tight">Your profile</h1>
        <p className="text-muted-foreground">Your account information connected to Neup Drive.</p>
      </header>

      <Card className="overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-blue-600/15 via-primary/10 to-cyan-500/15" />
        <CardContent className="relative pb-7">
          <Avatar className="-mt-12 h-24 w-24 border-4 border-background shadow-sm">
            <AvatarImage src={account.displayImage || undefined} alt={displayName} />
            <AvatarFallback className="text-2xl">{getInitials(displayName)}</AvatarFallback>
          </Avatar>
          <div className="mt-4">
            <h2 className="text-2xl font-semibold">{displayName}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {account.neupid ? `@${account.neupid}` : 'Neup Drive account'}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Personal information</CardTitle>
          <CardDescription>Details provided by your connected account.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          {details.map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex min-w-0 items-start gap-3 rounded-lg border p-4">
              <span className="rounded-md bg-muted p-2 text-muted-foreground"><Icon className="h-4 w-4" /></span>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 break-all font-medium">{value}</p>
              </div>
            </div>
          ))}
          <div className="flex items-start gap-3 rounded-lg border p-4">
            <span className="rounded-md bg-muted p-2 text-muted-foreground"><CalendarDays className="h-4 w-4" /></span>
            <div>
              <p className="text-sm text-muted-foreground">Profile source</p>
              <p className="mt-1 font-medium">Neup account</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
