'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { AlertCircle, CheckCircle2, RefreshCw, Unplug, Lock } from 'lucide-react';
import { useSearchParams } from 'next/navigation';

export default function IntegrationsClient({ orgId, quickbooks, isEnterprise, isPro, quickbooksLive = false }: { orgId: string, quickbooks: any, isEnterprise?: boolean, isPro?: boolean, quickbooksLive?: boolean }) {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const success = searchParams.get('success');
  const isConnected = quickbooks?.status === 'connected' || quickbooks?.status === 'syncing';
  const isExpired = quickbooks?.status === 'expired';
  const supportHref = 'mailto:aureonservices@outlook.com?subject=QuickBooks%20integration%20help';

  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleConnect = () => {
    window.location.href = `/api/integrations/quickbooks/connect?orgId=${orgId}`;
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetch('/api/integrations/quickbooks/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      setSyncMessage(`✓ ${data.invoicesSynced || 0} invoices updated, ${data.clientsSynced || 0} clients updated`);
      window.location.reload(); // Simple reload to refresh data
    } catch (err: any) {
      setSyncMessage(`Error: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      const res = await fetch('/api/integrations/quickbooks/disconnect', {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to disconnect');
      window.location.reload();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 text-red-900 p-4 rounded-md flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-red-600" />
          <span>We couldn't connect your QuickBooks account. ({error})</span>
        </div>
      )}
      
      {success && (
        <div className="bg-green-50 text-green-900 p-4 rounded-md flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-green-600" />
          <span>QuickBooks connected successfully.</span>
        </div>
      )}

      {/* QuickBooks Integration */}
      <div className="relative">
        <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center justify-between gap-2">
            <span>QuickBooks Online</span>
            {isConnected && (
              <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full flex items-center gap-1 font-medium">
                <CheckCircle2 className="h-3 w-3" /> Connected
              </span>
            )}
          </CardTitle>
          <CardDescription>
            {isConnected 
              ? `Automatically sync your invoices and customer data from QuickBooks.`
              : `Connect your QuickBooks account to automatically sync invoices and customer payment information.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isPro ? (
            <div className="bg-muted/50 border rounded-lg p-6 flex flex-col items-center justify-center text-center space-y-3">
              <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                <Lock className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">🔒 Pro Feature</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                Stop manually importing invoices. Connect QuickBooks and let Aureon automatically sync and monitor your receivables.
              </p>
            </div>
          ) : isConnected ? (
            <div className="space-y-4 text-sm">
              <div className="flex justify-between gap-4 py-2 border-b">
                <span className="text-muted-foreground">Company</span>
                <span className="min-w-0 break-words text-right font-medium">{quickbooks.externalCompanyName || quickbooks.externalAccountId}</span>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium capitalize">{quickbooks.status}</span>
              </div>
              <div className="flex justify-between gap-4 py-2 border-b">
                <span className="text-muted-foreground">Last Synced</span>
                <span className="font-medium">
                  {quickbooks.lastSyncedAt ? new Date(quickbooks.lastSyncedAt).toLocaleString() : 'Never'}
                </span>
              </div>
              {quickbooks.lastSyncError && (
                <div className="text-red-600 bg-red-50 p-3 rounded-md mt-2">
                  Last sync error: {quickbooks.lastSyncError}{' '}
                  <a href={supportHref} className="underline font-medium">Contact support</a>
                </div>
              )}
              {syncMessage && (
                <div className="text-green-700 bg-green-50 p-3 rounded-md mt-2">
                  {syncMessage}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-muted/50 border rounded-lg p-6 flex flex-col items-center justify-center text-center space-y-3">
              <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
              </div>
              <p className="text-sm text-muted-foreground max-w-sm">
                {isExpired
                  ? 'Your QuickBooks authorization expired or was revoked, so syncing has paused. Reconnect to resume. Your existing Aureon data is safe.'
                  : 'Aureon reads your customers and invoices from QuickBooks. If you use Recurring Invoice Automation, it also creates those invoices in QuickBooks for you. Aureon does not move money or access bank data.'}
              </p>
              {isExpired && (
                <a href={supportHref} className="text-sm underline font-medium">Need help? Contact support</a>
              )}
            </div>
          )}
        </CardContent>
        {isPro && (
          <p className="px-4 sm:px-6 pb-3 text-xs text-muted-foreground">
            Questions about this integration? <a href={supportHref} className="underline">Contact support</a>.
          </p>
        )}
        <CardFooter className="flex flex-wrap justify-between gap-3 bg-muted/50 border-t px-4 py-4 sm:px-6">
          {!isPro ? (
            <Button className="w-full sm:w-auto ml-auto" onClick={() => window.location.href = '/pricing'}>
              Upgrade to Pro
            </Button>
          ) : isConnected ? (
            <>
              <Button variant="outline" size="sm" onClick={handleDisconnect} disabled={isDisconnecting || isSyncing} className="text-red-600 hover:text-red-700 hover:bg-red-50">
                <Unplug className="mr-2 h-4 w-4" /> Disconnect
              </Button>
              <Button size="sm" onClick={handleSync} disabled={isSyncing}>
                {isSyncing ? (
                  <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Syncing...</>
                ) : (
                  <><RefreshCw className="mr-2 h-4 w-4" /> Sync Now</>
                )}
              </Button>
            </>
          ) : (
            quickbooksLive ? (
              <Button className="w-full sm:w-auto ml-auto" onClick={handleConnect}>
                {isExpired ? 'Reconnect QuickBooks' : 'Connect QuickBooks'}
              </Button>
            ) : (
              <p className="ml-auto text-sm text-muted-foreground">
                QuickBooks connection is coming soon. Use CSV import in the meantime.
              </p>
            )
          )}
        </CardFooter>
      </Card>
      </div>

      {/* Enterprise ERP Integrations */}
      {isEnterprise && (
        <div className="space-y-4">
          {['NetSuite', 'Xero', 'Sage'].map((erp) => (
            <Card key={erp} className="opacity-60">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center justify-between">
                  {erp}
                  <span className="text-xs bg-muted text-muted-foreground px-2 py-1 rounded-full font-medium">Coming Soon</span>
                </CardTitle>
                <CardDescription>Sync invoices and clients from {erp}.</CardDescription>
              </CardHeader>
              <CardFooter className="bg-muted/30 border-t">
                <Button variant="outline" className="ml-auto" disabled>Connect {erp}</Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
