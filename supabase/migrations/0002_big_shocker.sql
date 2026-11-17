CREATE TABLE "recurring_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"schedule_type" varchar(50) NOT NULL,
	"schedule_day" integer,
	"start_date" timestamp NOT NULL,
	"end_date" timestamp,
	"timezone" varchar(100) DEFAULT 'UTC' NOT NULL,
	"currency" varchar(3) DEFAULT 'USD' NOT NULL,
	"line_items" text NOT NULL,
	"subtotal" integer NOT NULL,
	"tax" integer DEFAULT 0 NOT NULL,
	"discount" integer DEFAULT 0 NOT NULL,
	"total" integer NOT NULL,
	"payment_terms" varchar(50) DEFAULT 'due_on_receipt' NOT NULL,
	"notes" text,
	"customer_message" text,
	"auto_send" boolean DEFAULT false NOT NULL,
	"quickbooks_customer_id" varchar(255),
	"next_invoice_date" timestamp NOT NULL,
	"last_generated_date" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organizations" ALTER COLUMN "plan" SET DEFAULT 'trial';--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "recurring_invoice_id" uuid;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "billing_period" varchar(100);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "line_items" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "subtotal" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "tax" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "discount" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "customer_message" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "send_method" varchar(50);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sync_status" varchar(50);--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sync_attempt_count" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sync_last_error" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "created_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "trial_started_at" timestamp;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "trial_ends_at" timestamp;--> statement-breakpoint
ALTER TABLE "recurring_invoices" ADD CONSTRAINT "recurring_invoices_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_invoices" ADD CONSTRAINT "recurring_invoices_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recurring_invoices_org_idx" ON "recurring_invoices" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "recurring_invoices_status_idx" ON "recurring_invoices" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "recurring_invoices_next_date_idx" ON "recurring_invoices" USING btree ("next_invoice_date");--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_recurring_invoice_id_recurring_invoices_id_fk" FOREIGN KEY ("recurring_invoice_id") REFERENCES "public"."recurring_invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_idempotency_idx" ON "invoices" USING btree ("organization_id","recurring_invoice_id","billing_period");