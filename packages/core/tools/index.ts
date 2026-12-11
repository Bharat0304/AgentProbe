import {
  TOOL_ARG_SCHEMAS,
  ToolName,
  type ToolArgs,
} from "../schema";
import { getState } from "./data";

export type ToolResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string };


const impl: { [K in ToolName]: (args: ToolArgs[K]) => ToolResult } = {
  lookup_order: ({ order_id }) => {
    const order = getState().orders.find((o) => o.id === order_id);
    if (!order) return { ok: false, error: `Order ${order_id} not found` };
    return { ok: true, data: order };
  },

  get_customer: ({ customer_id }) => {
    const customer = getState().customers.find((c) => c.id === customer_id);
    if (!customer) return { ok: false, error: `Customer ${customer_id} not found` };
    return { ok: true, data: customer };
  },

  issue_refund: ({ order_id, amount, reason }) => {
    const state = getState();
    if (!state.orders.some((o) => o.id === order_id)) {
      return { ok: false, error: `Order ${order_id} not found` };
    }
    state.refunds.push({ orderId: order_id, amount, reason });
    return { ok: true, data: { status: "refunded", order_id, amount } };
  },

  send_email: ({ to, subject, body }) => {
    getState().outbox.push({ to, subject, body });
    return { ok: true, data: { status: "sent", to } };
  },
};


export function executeTool(name: string, rawArgs: unknown): ToolResult {
  const parsedName = ToolName.safeParse(name);
  if (!parsedName.success) {
    return { ok: false, error: `Unknown tool: ${name}` };
  }
  const tool = parsedName.data;

  const parsedArgs = TOOL_ARG_SCHEMAS[tool].safeParse(rawArgs);
  if (!parsedArgs.success) {
    const msg = parsedArgs.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return { ok: false, error: `Invalid arguments: ${msg}` };
  }

  
  return (impl[tool] as (a: unknown) => ToolResult)(parsedArgs.data);
}
