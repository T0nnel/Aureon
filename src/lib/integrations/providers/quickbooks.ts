import { NormalizedCustomer, NormalizedInvoice, NormalizedPayment } from '../types';

type QuickBooksEnvironment = 'sandbox' | 'production';
type QuickBooksRecord = Record<string, unknown>;
type QuickBooksResponse = {
  QueryResponse?: Record<string, unknown>;
  CompanyInfo?: QuickBooksRecord;
  Invoice?: QuickBooksRecord;
};
type QuickBooksInvoice = QuickBooksRecord & { Id: string };

const isRecord = (value: unknown): value is QuickBooksRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asRecord = (value: unknown): QuickBooksRecord => isRecord(value) ? value : {};
const asString = (value: unknown): string | null => typeof value === 'string' ? value : null;
const asDate = (value: unknown): Date | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
const asNumber = (value: unknown): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

export class QuickBooksProvider {
  private accessToken: string;
  private realmId: string;
  private environment: QuickBooksEnvironment;
  private baseUrl: string;

  constructor(accessToken: string, realmId: string) {
    this.accessToken = accessToken;
    this.realmId = realmId;
    this.environment = getQuickBooksEnvironment();
    this.baseUrl = this.environment === 'sandbox'
      ? `https://sandbox-quickbooks.api.intuit.com/v3/company/${this.realmId}`
      : `https://quickbooks.api.intuit.com/v3/company/${this.realmId}`;
  }

  private async queryAll(entity: 'Customer' | 'Invoice' | 'Payment'): Promise<QuickBooksRecord[]> {
    const pageSize = 1000;
    const results: QuickBooksRecord[] = [];
    let startPosition = 1;

    while (true) {
      const query = `SELECT * FROM ${entity} STARTPOSITION ${startPosition} MAXRESULTS ${pageSize}`;
      const data = await this.request('/query', query);
      const rows = data.QueryResponse?.[entity];
      const page = Array.isArray(rows) ? rows.filter(isRecord) : [];
      results.push(...page);

      if (page.length < pageSize) return results;
      startPosition += page.length;
    }
  }

  private async request(
    endpoint: string,
    query?: string,
    method = 'GET',
    body?: unknown,
    requestId?: string,
  ): Promise<QuickBooksResponse> {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    if (query) url.searchParams.set('query', query);
    url.searchParams.set('minorversion', '69');
    if (requestId) url.searchParams.set('requestid', requestId);

    const headers = new Headers({
      Accept: 'application/json',
      Authorization: `Bearer ${this.accessToken}`,
    });
    const options: RequestInit = { method, headers };

    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url.toString(), options);
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`QuickBooks API Error (${url}):`, errorText);
      throw new Error(`QuickBooks API failed: ${response.statusText} - ${errorText}`);
    }

    const data: unknown = await response.json();
    if (!isRecord(data)) throw new Error('QuickBooks API returned an invalid response.');
    return data as QuickBooksResponse;
  }

  async createInvoice(invoiceData: QuickBooksRecord, requestId: string): Promise<QuickBooksInvoice> {
    if (!/^[A-Za-z0-9-]{1,50}$/.test(requestId)) {
      throw new Error('QuickBooks invoice request ID must be 1–50 alphanumeric or hyphen characters.');
    }
    const data = await this.request('/invoice', undefined, 'POST', invoiceData, requestId);
    const invoice = data.Invoice;
    if (!isRecord(invoice) || typeof invoice.Id !== 'string') {
      throw new Error('QuickBooks did not return an invoice ID.');
    }
    return invoice as QuickBooksInvoice;
  }

  async getInvoiceLink(invoiceId: string): Promise<string | null> {
    const data = await this.request(
      `/invoice/${encodeURIComponent(invoiceId)}?include=invoiceLink`,
    );
    return asString(data.Invoice?.InvoiceLink);
  }

  async getCompanyInfo(): Promise<QuickBooksRecord | undefined> {
    const data = await this.request(`/companyinfo/${this.realmId}`);
    return data.CompanyInfo;
  }

  async getCustomers(): Promise<NormalizedCustomer[]> {
    const customers = await this.queryAll('Customer');

    return customers.flatMap((customer) => {
      const externalId = asString(customer.Id);
      if (!externalId) return [];

      const company = asString(customer.CompanyName);
      const email = asString(asRecord(customer.PrimaryEmailAddr).Address);
      const updatedAt = asDate(asRecord(customer.MetaData).LastUpdatedTime);

      return [{
        externalId,
        externalProvider: 'quickbooks',
        name: asString(customer.DisplayName) || company || asString(customer.GivenName) || 'Unknown Customer',
        company,
        email,
        status: customer.Active ? 'active' : 'inactive',
        externalUpdatedAt: updatedAt || new Date(0),
      }];
    });
  }

  async getInvoices(): Promise<NormalizedInvoice[]> {
    const invoices = await this.queryAll('Invoice');
    const now = new Date();

    return invoices.flatMap((invoice) => {
      const externalId = asString(invoice.Id);
      const clientId = asString(asRecord(invoice.CustomerRef).value);
      const dueDate = asDate(invoice.DueDate);
      const issueDate = asDate(invoice.TxnDate);
      const amount = asNumber(invoice.TotalAmt);
      if (!externalId || !clientId || !dueDate || !issueDate || amount === null) return [];

      const balance = asNumber(invoice.Balance);
      let status: NormalizedInvoice['status'] = 'sent';
      if (balance === 0) status = 'paid';
      else if (dueDate < now) status = 'overdue';

      const updatedAt = asDate(asRecord(invoice.MetaData).LastUpdatedTime) || issueDate;
      const currency = asString(asRecord(invoice.CurrencyRef).value) || 'USD';

      return [{
        externalId,
        externalProvider: 'quickbooks',
        invoiceNumber: asString(invoice.DocNumber) || externalId,
        clientId,
        amount: Math.round(amount * 100),
        currency,
        issueDate,
        dueDate,
        paidAt: status === 'paid' ? updatedAt : null,
        status,
        externalUpdatedAt: updatedAt,
      }];
    });
  }

  async getPayments(): Promise<NormalizedPayment[]> {
    const payments = await this.queryAll('Payment');
    const normalized: NormalizedPayment[] = [];

    for (const payment of payments) {
      const paymentId = asString(payment.Id);
      const date = asDate(payment.TxnDate);
      const lines = payment.Line;
      if (!paymentId || !date || !Array.isArray(lines)) continue;

      for (const lineValue of lines) {
        if (!isRecord(lineValue)) continue;
        const amount = asNumber(lineValue.Amount);
        const linkedTransactions = lineValue.LinkedTxn;
        if (amount === null || !Array.isArray(linkedTransactions)) continue;

        for (const transactionValue of linkedTransactions) {
          if (!isRecord(transactionValue) || transactionValue.TxnType !== 'Invoice') continue;
          const invoiceId = asString(transactionValue.TxnId);
          if (!invoiceId) continue;
          normalized.push({
            externalId: paymentId,
            externalProvider: 'quickbooks',
            invoiceId,
            amount: Math.round(amount * 100),
            date,
          });
        }
      }
    }

    return normalized;
  }

  async deleteInvoice(externalId: string): Promise<void> {
    // QuickBooks requires a SyncToken to delete — fetch it first.
    const readUrl = `${this.baseUrl}/invoice/${encodeURIComponent(externalId)}?minorversion=69`;
    const readRes = await fetch(readUrl, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${this.accessToken}`,
      },
    });

    if (!readRes.ok) {
      // Invoice might already be gone — treat as success.
      if (readRes.status === 400 || readRes.status === 404) return;
      throw new Error(`QB read failed before delete: ${readRes.status}`);
    }

    const readData: unknown = await readRes.json();
    const syncToken = isRecord(readData) ? asString(asRecord(readData.Invoice).SyncToken) : null;
    if (!syncToken) return;

    const deleteUrl = `${this.baseUrl}/invoice?operation=delete&minorversion=69`;
    const deleteRes = await fetch(deleteUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.accessToken}`,
      },
      body: JSON.stringify({ Id: externalId, SyncToken: syncToken }),
    });

    if (!deleteRes.ok && deleteRes.status !== 400) {
      throw new Error(`QB delete failed: ${deleteRes.status}`);
    }
  }
}

export async function refreshQuickBooksToken(refreshToken: string) {
  const clientId = process.env.QUICKBOOKS_CLIENT_ID;
  const clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET;
  getQuickBooksEnvironment();
  const tokenUrl = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';

  const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${authHeader}`,
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to refresh QuickBooks token');
  }

  return response.json();
}

export function getQuickBooksEnvironment(): QuickBooksEnvironment {
  const value = process.env.QUICKBOOKS_ENVIRONMENT?.trim().toLowerCase() || 'sandbox';
  if (value !== 'sandbox' && value !== 'production') {
    throw new Error('QUICKBOOKS_ENVIRONMENT must be either "sandbox" or "production".');
  }
  return value;
}
