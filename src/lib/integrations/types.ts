export interface NormalizedCustomer {
  externalId: string;
  externalProvider: string;
  name: string;
  company: string | null;
  email: string | null;
  status: string;
  externalUpdatedAt: Date;
}

export interface NormalizedInvoice {
  externalId: string;
  externalProvider: string;
  invoiceNumber: string;
  clientId: string; // Internal Aureon client ID once resolved
  amount: number; // in cents
  currency: string;
  issueDate: Date;
  dueDate: Date;
  paidAt: Date | null;
  status: 'draft' | 'sent' | 'paid' | 'overdue';
  externalUpdatedAt: Date;
}

export interface NormalizedPayment {
  externalId: string;
  externalProvider: string;
  invoiceId: string; // Internal Aureon invoice ID
  amount: number; // in cents
  date: Date;
}
