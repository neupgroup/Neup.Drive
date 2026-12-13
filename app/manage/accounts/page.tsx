import { CircleUserRound, Users } from 'lucide-react';

import { Card, CardContent, CardDescription, CardGroup, CardHeader, CardTitle } from '@/components/neup-drive/card-group';
import { prisma } from '@neup/core/database/prisma';

// Lists the account records created and connected in this Drive database.
export default async function AccountsPage() {
  const accounts = await prisma.account.findMany({
    orderBy: { created_on: 'desc' },
    select: {
      id: true,
      account_type: true,
      display_name: true,
      display_image: true,
      neupid: true,
      created_on: true,
      accessed_on: true,
    },
  });

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-medium text-primary">Manage</p>
        <h1 className="text-3xl font-bold font-headline tracking-tight">Accounts</h1>
        <p className="max-w-2xl text-muted-foreground">All user accounts created or connected to this Drive application.</p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-center gap-4 space-y-0">
          <span className="rounded-lg border bg-background p-3 text-primary"><Users className="h-5 w-5" /></span>
          <div>
            <CardDescription>Accounts in this workspace</CardDescription>
            <CardTitle className="text-2xl">{accounts.length}</CardTitle>
          </div>
        </CardHeader>
      </Card>

      {accounts.length ? (
        <CardGroup className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {accounts.map((account) => (
            <Card key={account.id}>
              <CardContent className="flex items-start gap-4 p-5">
                <span className="rounded-full bg-muted p-3 text-muted-foreground"><CircleUserRound className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <h2 className="truncate font-semibold">{account.display_name || account.neupid || 'Unnamed account'}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{account.neupid ? `@${account.neupid}` : 'No Neup ID connected'}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{account.account_type}</span>
                    {account.accessed_on ? <span className="text-xs text-muted-foreground">Last active {account.accessed_on.toLocaleDateString()}</span> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">Created {account.created_on.toLocaleDateString()}</p>
                </div>
                {account.display_image ? <img src={account.display_image} alt="" className="h-10 w-10 rounded-full object-cover" /> : null}
              </CardContent>
            </Card>
          ))}
        </CardGroup>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No accounts yet</CardTitle>
            <CardDescription>Connected user accounts will appear here.</CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
