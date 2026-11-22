import { NormalizedCustomer, NormalizedInvoice, NormalizedPayment } from '../types';

export class QuickBooksProvider {
  private accessToken: string;
  private realmId: string;
  private environment: string;
  private baseUrl: string;

  constructor(accessToken: string, realmId: string) {
    this.accessToken = accessToken;
    this.realmId = realmId;
    this.environment = process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox';
    this.baseUrl = this.environment === 'sandbox' 
      ? `https://sandbox-quickbooks.api.intuit.com/v3/company/${this.realmId}`
      : `https://quickbooks.api.intuit.com/v3/company/${this.realmId}`;
  }

  private async request(endpoint: string, query?: string, method: string = 'GET', body?: any) {
    let url = `${this.baseUrl}${endpoint}`;
    if (query) {
      url += `?query=${encodeURIComponent(query)}&minorversion=69`;
    } else {
      url += url.includes('?') ? '&minorversion=69' : '?minorversion=69';
    }

    const options: RequestInit = {
      method,
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`
      }
    };
    
    if (body) {
      options.headers = {
        ...options.headers,
        'Content-Type': 'application/json'
      };
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`QuickBooks API Error (${url}):`, errorText);
      throw new Error(`QuickBooks API failed: ${response.statusText} - ${errorText}`);
    }

    return response.json();
  }

  async createInvoice(invoiceData: any) {
    const data = await this.request('/invoice', undefined, 'POST', invoiceData);
    return data.Invoice;
  }

  async getInvoiceLink(invoiceId: string): Promise<string | null> {
    const data = await this.request(
      `/invoice/${encodeURIComponent(invoiceId)}?include=invoiceLink`,
    );
    const invoiceLink = data?.Invoice?.InvoiceLink;
    return typeof invoiceLink === 'string' ? invoiceLink : null;
  }

  async getCompanyInfo() {
    const data = await this.request('/companyinfo/' + this.realmId);
    return data.CompanyInfo;
  }

  async getCustomers(): Promise<NormalizedCustomer[]> {
    // Basic query, in a real scenario we might need pagination if > 1000 records
    const query = 'SELECT * FROM Customer';
    const data = await this.request('/query', query);
    
    const customers = data.QueryResponse.Customer || [];
    
    return customers.map((c: any) => ({
      externalId: c.Id,
      externalProvider: 'quickbooks',
      name: c.DisplayName || c.CompanyName || c.GivenName || 'Unknown Customer',
      company: c.CompanyName || null,
      email: c.PrimaryEmailAddr?.Address || null,
      status: c.Active ? 'active' : 'inactive',
      externalUpdatedAt: new Date(c.MetaData.LastUpdatedTime)
    }));
  }

  async getInvoices(): Promise<NormalizedInvoice[]> {
    const query = 'SELECT * FROM Invoice';
    const data = await this.request('/query', query);
    
    const invoices = data.QueryResponse.Invoice || [];
    
    return invoices.map((inv: any) => {
      let status: 'draft' | 'sent' | 'paid' | 'overdue' = 'sent';
      const balance = parseFloat(inv.Balance);
      const dueDate = new Date(inv.DueDate);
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
        clientId: inv.CustomerRef.value, // This is QB's customer ID, will need to be mapped to Aureon's client ID
        amount: Math.round(parseFloat(inv.TotalAmt) * 100), // convert to cents
        currency: inv.CurrencyRef?.value || 'USD',
        issueDate: new Date(inv.TxnDate),
        dueDate: dueDate,
        paidAt: status === 'paid' ? new Date(inv.MetaData.LastUpdatedTime) : null,
        status,
        externalUpdatedAt: new Date(inv.MetaData.LastUpdatedTime)
      };
    });
  }

  async getPayments(): Promise<NormalizedPayment[]> {
    const query = 'SELECT * FROM Payment';
    const data = await this.request('/query', query);
    
    const payments = data.QueryResponse.Payment || [];
    const normalized: NormalizedPayment[] = [];

    for (const p of payments) {
      if (p.Line) {
        for (const line of p.Line) {
          if (line.LinkedTxn && line.LinkedTxn.length > 0) {
            for (const txn of line.LinkedTxn) {
              if (txn.TxnType === 'Invoice') {
                normalized.push({
                  externalId: p.Id,
                  externalProvider: 'quickbooks',
                  invoiceId: txn.TxnId, // QB Invoice ID
                  amount: Math.round(parseFloat(line.Amount) * 100),
                  date: new Date(p.TxnDate)
                });
              }
            }
          }
        }
      }
    }
    
    return normalized;
  }

  async deleteInvoice(externalId: string): Promise<void> {
    // QuickBooks requires a SyncToken to delete — fetch it first
    const readUrl = `${this.baseUrl}/invoice/${externalId}?minorversion=69`;
    const readRes = await fetch(readUrl, {
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`,
      }
    });

    if (!readRes.ok) {
      // Invoice might already be gone — treat as success
      if (readRes.status === 400 || readRes.status === 404) return;
      throw new Error(`QB read failed before delete: ${readRes.status}`);
    }

    const readData = await readRes.json();
    const syncToken = readData?.Invoice?.SyncToken;
    if (!syncToken) return; // Already deleted

    const deleteUrl = `${this.baseUrl}/invoice?operation=delete&minorversion=69`;
    const deleteRes = await fetch(deleteUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.accessToken}`,
      },
      body: JSON.stringify({ Id: externalId, SyncToken: syncToken })
    });

    if (!deleteRes.ok && deleteRes.status !== 400) {
      throw new Error(`QB delete failed: ${deleteRes.status}`);
    }
  }
}

export async function refreshQuickBooksToken(refreshToken: string) {
  const clientId = process.env.QUICKBOOKS_CLIENT_ID;
  const clientSecret = process.env.QUICKBOOKS_CLIENT_SECRET;
  const environment = process.env.QUICKBOOKS_ENVIRONMENT || 'sandbox';

  const tokenUrl = environment === 'sandbox'
    ? 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer'
    : 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';

  const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${authHeader}`
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    })
  });

  if (!response.ok) {
    throw new Error('Failed to refresh QuickBooks token');
  }

  return response.json();
}
