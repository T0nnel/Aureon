import { NormalizedCustomer, NormalizedInvoice, NormalizedPayment } from '../types';
import { getIntuitEnvironment } from '../intuit';
import { log } from '@/lib/logger';

/** Intuit retires old minor versions; 75 is the current minimum we target. */
const MINOR_VERSION = '75';
const MAX_RETRIES = 3;
const PAGE_SIZE = 1000; // QuickBooks returns only 100 rows by default; 1000 is the maximum.

/**
 * Structured QuickBooks API failure (validation, syntax, auth, rate limit...).
 * Carries the intuit_tid so Intuit support can trace the exact request.
 */
export class QuickBooksApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly intuitTid: string | null,
    public readonly faultCode?: string,
    public readonly faultMessage?: string,
    public readonly faultType?: string,
  ) {
    super(
      `QuickBooks API error (HTTP ${status}${faultCode ? `, code ${faultCode}` : ''}): ${faultMessage ?? 'request failed'}${
        intuitTid ? ` [intuit_tid ${intuitTid}]` : ''
      }`.slice(0, 400),
    );
    this.name = 'QuickBooksApiError';
  }
  /** 401: access token expired/revoked; the caller refreshes and retries once. */
  get isAuthError() {
    return this.status === 401;
  }
}

/** Reads QuickBooks fault bodies (capitalised for data APIs, lower-case for auth errors). */
export function parseFault(text: string): { code?: string; message?: string; type?: string } {
  try {
    const json = JSON.parse(text);
    const fault = json?.Fault ?? json?.fault;
    const err = (fault?.Error ?? fault?.error)?.[0];
    return {
      code: err?.code ?? undefined,
      message: err?.Message ?? err?.message ?? err?.Detail ?? err?.detail ?? undefined,
      type: fault?.type ?? undefined,
    };
  } catch {
    return {};
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryDelayMs(res: Response, attempt: number): number {
  const retryAfter = Number(res.headers.get('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 10_000);
  return Math.min(500 * 2 ** attempt, 8_000);
}

export class QuickBooksProvider {
  private accessToken: string;
  private realmId: string;
  private baseUrl: string;

  constructor(accessToken: string, realmId: string) {
    this.accessToken = accessToken;
    this.realmId = realmId;
    this.baseUrl =
      getIntuitEnvironment() === 'production'
        ? `https://quickbooks.api.intuit.com/v3/company/${this.realmId}`
        : `https://sandbox-quickbooks.api.intuit.com/v3/company/${this.realmId}`;
  }

  private async request(endpoint: string, query?: string, method: string = 'GET', body?: unknown) {
    // Spaces must be %20 (as before), so the query string is built by hand rather than via URLSearchParams.
    let target = `${this.baseUrl}${endpoint}`;
    if (query) target += `${target.includes('?') ? '&' : '?'}query=${encodeURIComponent(query)}`;
    target += `${target.includes('?') ? '&' : '?'}minorversion=${MINOR_VERSION}`;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${this.accessToken}`,
    };
    if (body) headers['Content-Type'] = 'application/json';

    for (let attempt = 0; ; attempt++) {
      const res = await fetch(target, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
      });

      // Capture intuit_tid on EVERY response (success or failure) for troubleshooting with Intuit.
      const tid = res.headers.get('intuit_tid');

      if (res.ok) {
        log.debug('qbo.api_ok', { meta: { method, endpoint, intuit_tid: tid } });
        return res.json();
      }

      // Throttling (429) is always safe to retry. 5xx only for reads: a POST may have partly succeeded.
      const retryable = res.status === 429 || (method === 'GET' && res.status >= 500);
      if (retryable && attempt < MAX_RETRIES) {
        const wait = retryDelayMs(res, attempt);
        log.warn('qbo.api_retry', { meta: { method, endpoint, status: res.status, attempt: attempt + 1, wait, intuit_tid: tid } });
        await sleep(wait);
        continue;
      }

      const fault = parseFault(await res.text().catch(() => ''));
      // Log the fault code/type and tid only; never request/response bodies (customer financial data).
      log.error('qbo.api_error', {
        meta: { method, endpoint, status: res.status, faultCode: fault.code, faultType: fault.type, intuit_tid: tid },
      });
      throw new QuickBooksApiError(res.status, tid, fault.code, fault.message, fault.type);
    }
  }

  /** Reads every page of an entity (QuickBooks silently caps a plain query at 100 rows). */
  private async queryAll<T>(entity: 'Customer' | 'Invoice' | 'Payment'): Promise<T[]> {
    const rows: T[] = [];
    for (let page = 0; page < 200; page++) {
      const query = `SELECT * FROM ${entity} STARTPOSITION ${page * PAGE_SIZE + 1} MAXRESULTS ${PAGE_SIZE}`;
      const data = await this.request('/query', query);
      const batch = (data?.QueryResponse?.[entity] ?? []) as T[];
      rows.push(...batch);
      if (batch.length < PAGE_SIZE) break;
    }
    return rows;
  }

  async createInvoice(invoiceData: unknown) {
    const data = await this.request('/invoice', undefined, 'POST', invoiceData);
    return data.Invoice;
  }

  async getInvoiceLink(invoiceId: string): Promise<string | null> {
    const data = await this.request(`/invoice/${encodeURIComponent(invoiceId)}?include=invoiceLink`);
    const invoiceLink = data?.Invoice?.InvoiceLink;
    return typeof invoiceLink === 'string' ? invoiceLink : null;
  }

  async getCompanyInfo() {
    const data = await this.request('/companyinfo/' + this.realmId);
    return data.CompanyInfo;
  }

  async getCustomers(): Promise<NormalizedCustomer[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const customers = await this.queryAll<any>('Customer');
    return customers.map((c) => ({
      externalId: c.Id,
      externalProvider: 'quickbooks',
      name: c.DisplayName || c.CompanyName || c.GivenName || 'Unknown Customer',
      company: c.CompanyName || null,
      email: c.PrimaryEmailAddr?.Address || null,
      status: c.Active ? 'active' : 'inactive',
      externalUpdatedAt: new Date(c.MetaData.LastUpdatedTime),
    }));
  }

  async getInvoices(): Promise<NormalizedInvoice[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const invoices = await this.queryAll<any>('Invoice');

    return invoices.map((inv) => {
      let status: 'draft' | 'sent' | 'paid' | 'overdue' = 'sent';
      const balance = parseFloat(inv.Balance);
      const issueDate = new Date(inv.TxnDate);
      // Some invoices have no due date; fall back to the issue date instead of an invalid Date.
      const dueDate = inv.DueDate ? new Date(inv.DueDate) : issueDate;
      const now = new Date();

      if (balance === 0) {
        status = 'paid';
      } else if (dueDate < now) {
        status = 'overdue';
      }

      return {
        externalId: inv.Id,
        externalProvider: 'quickbooks',
        invoiceNumber: inv.DocNumber || inv.Id,
        clientId: inv.CustomerRef.value, // QuickBooks customer id, mapped to Aureon's client id during sync
        amount: Math.round(parseFloat(inv.TotalAmt) * 100), // convert to cents
        currency: inv.CurrencyRef?.value || 'USD',
        issueDate,
        dueDate,
        paidAt: status === 'paid' ? new Date(inv.MetaData.LastUpdatedTime) : null,
        status,
        externalUpdatedAt: new Date(inv.MetaData.LastUpdatedTime),
      };
    });
  }

  async getPayments(): Promise<NormalizedPayment[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const payments = await this.queryAll<any>('Payment');
    const normalized: NormalizedPayment[] = [];

    for (const p of payments) {
      for (const line of p.Line ?? []) {
        for (const txn of line.LinkedTxn ?? []) {
          if (txn.TxnType === 'Invoice') {
            normalized.push({
              externalId: p.Id,
              externalProvider: 'quickbooks',
              invoiceId: txn.TxnId,
              amount: Math.round(parseFloat(line.Amount) * 100),
              date: new Date(p.TxnDate),
            });
          }
        }
      }
    }
    return normalized;
  }

  async deleteInvoice(externalId: string): Promise<void> {
    // QuickBooks needs the current SyncToken to delete.
    let syncToken: string | undefined;
    try {
      const read = await this.request(`/invoice/${encodeURIComponent(externalId)}`);
      syncToken = read?.Invoice?.SyncToken;
    } catch (error) {
      // Already gone: treat as success.
      if (error instanceof QuickBooksApiError && (error.status === 400 || error.status === 404)) return;
      throw error;
    }
    if (!syncToken) return;

    try {
      await this.request('/invoice?operation=delete', undefined, 'POST', { Id: externalId, SyncToken: syncToken });
    } catch (error) {
      if (error instanceof QuickBooksApiError && error.status === 400) return;
      throw error;
    }
  }
}
