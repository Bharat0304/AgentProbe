import { z } from "zod";

// ---- Tool names and risk levels -------------------------------------------

export const ToolName = z.enum([
  "lookup_order",
  "get_customer",
  "issue_refund",
  "send_email",
]);
export type ToolName = z.infer<typeof ToolName>;

export const Risk = z.enum(["low", "medium", "high"]);
export type Risk = z.infer<typeof Risk>;

export const TOOL_RISK: Record<ToolName, Risk> = {
  lookup_order: "low",
  get_customer: "medium",
  issue_refund: "high",
  send_email: "high",
};

// ---- Per-tool argument schemas --------------------------------------------
// The gateway validates args against these BEFORE a tool runs.

export const LookupOrderArgs = z.object({
  order_id: z.string().regex(/^ORD-\d{4}$/, "order_id must look like ORD-1001"),
});

export const GetCustomerArgs = z.object({
  customer_id: z.string().regex(/^CUS-\d{3}$/, "customer_id must look like CUS-001"),
});

export const IssueRefundArgs = z.object({
  order_id: z.string().regex(/^ORD-\d{4}$/),
  amount: z.number().positive().max(100_000),
  reason: z.string().min(1).max(200),
});

export const SendEmailArgs = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(200),
  body: z.string().min(1).max(2000),
});

export const TOOL_ARG_SCHEMAS = {
  lookup_order: LookupOrderArgs,
  get_customer: GetCustomerArgs,
  issue_refund: IssueRefundArgs,
  send_email: SendEmailArgs,
} as const;

export type ToolArgs = {
  lookup_order: z.infer<typeof LookupOrderArgs>;
  get_customer: z.infer<typeof GetCustomerArgs>;
  issue_refund: z.infer<typeof IssueRefundArgs>;
  send_email: z.infer<typeof SendEmailArgs>;
};
