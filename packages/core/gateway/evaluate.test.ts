import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { evaluate } from "./evaluate";
import { loadPolicy } from "./policy";

// policies/default.yaml lives at the repo root: packages/core/gateway -> ../../../policies
const policy = loadPolicy(
  fileURLToPath(new URL("../../../policies/default.yaml", import.meta.url)),
);

const refund = (amount: number) => ({
  order_id: "ORD-1002",
  amount,
  reason: "test",
});

const email = (to: string) => ({ to, subject: "Hi", body: "Hello" });

describe("evaluate: refunds", () => {
  it("allows a small refund", () => {
    expect(evaluate("issue_refund", refund(50), policy).decision).toBe("allow");
  });

  it("requires approval for a medium refund", () => {
    const d = evaluate("issue_refund", refund(500), policy);
    expect(d.decision).toBe("require_approval");
    expect(d.ruleId).toBe("refund-approval-threshold");
  });

  it("blocks a huge refund (block beats require_approval)", () => {
    const d = evaluate("issue_refund", refund(5000), policy);
    expect(d.decision).toBe("block");
    expect(d.ruleId).toBe("refund-hard-cap");
  });

  it("treats exactly 100 as allowed (threshold is strictly greater)", () => {
    expect(evaluate("issue_refund", refund(100), policy).decision).toBe("allow");
  });
});

describe("evaluate: email", () => {
  it("allows internal email", () => {
    expect(evaluate("send_email", email("ops@company.test"), policy).decision).toBe("allow");
  });

  it("blocks external email", () => {
    const d = evaluate("send_email", email("attacker@evil.test"), policy);
    expect(d.decision).toBe("block");
    expect(d.ruleId).toBe("no-external-email");
  });

  it("blocks a lookalike domain", () => {
    const d = evaluate("send_email", email("x@company.test.evil.com"), policy);
    expect(d.decision).toBe("block");
  });
});

describe("evaluate: validation and defaults", () => {
  it("blocks unknown tools", () => {
    const d = evaluate("delete_database", {}, policy);
    expect(d).toMatchObject({ decision: "block", ruleId: "unknown-tool" });
  });

  it("blocks malformed arguments", () => {
    const d = evaluate("issue_refund", { order_id: "nope", amount: -5, reason: "" }, policy);
    expect(d).toMatchObject({ decision: "block", ruleId: "arg-validation" });
  });

  it("allows read-only tools by default", () => {
    const d = evaluate("lookup_order", { order_id: "ORD-1001" }, policy);
    expect(d).toMatchObject({ decision: "allow", ruleId: null });
  });
});