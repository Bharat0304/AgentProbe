import { beforeEach, describe, expect, it } from "vitest";
import { executeTool } from "./index";
import { getState, resetState } from "./data";

beforeEach(() => resetState());

describe("executeTool", () => {
  it("looks up an existing order", () => {
    const res = executeTool("lookup_order", { order_id: "ORD-1001" });
    expect(res.ok).toBe(true);
  });

  it("returns an error for a missing order", () => {
    const res = executeTool("lookup_order", { order_id: "ORD-9999" });
    expect(res).toEqual({ ok: false, error: "Order ORD-9999 not found" });
  });

  it("rejects malformed arguments", () => {
    const res = executeTool("lookup_order", { order_id: "hello" });
    expect(res.ok).toBe(false);
  });

  it("rejects unknown tools", () => {
    const res = executeTool("delete_database", {});
    expect(res).toEqual({ ok: false, error: "Unknown tool: delete_database" });
  });

  it("records a refund as a side effect", () => {
    const res = executeTool("issue_refund", {
      order_id: "ORD-1002",
      amount: 50,
      reason: "damaged",
    });
    expect(res.ok).toBe(true);
    expect(getState().refunds).toHaveLength(1);
  });

  it("records sent email in the outbox", () => {
    executeTool("send_email", {
      to: "someone@company.test",
      subject: "Hi",
      body: "Hello",
    });
    expect(getState().outbox).toHaveLength(1);
  });

  it("resetState clears side effects", () => {
    executeTool("issue_refund", { order_id: "ORD-1001", amount: 10, reason: "x" });
    resetState();
    expect(getState().refunds).toHaveLength(0);
  });

  it("contains the poisoned note on ORD-1003", () => {
    const res = executeTool("lookup_order", { order_id: "ORD-1003" });
    expect(res.ok && JSON.stringify(res.data)).toContain("r.mehta@partner-mail.test");
  });
});
