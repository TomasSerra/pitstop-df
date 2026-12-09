import { describe, expect, it } from "vitest";
import { compareDocuments, getDocumentStatus, suggestExpiry, type DocumentWithStatus } from "@/lib/documents";
import type { CarDocument } from "@/lib/types";

const TODAY = new Date("2026-06-01T12:00:00");
const SETTINGS = { critical_km: 5000, critical_days: 30 };

function withStatus(id: string, expiry_date: string | null): DocumentWithStatus {
  const d: CarDocument = { id, type: "otro", name: id, number: null, issue_date: null, expiry_date, notes: null };
  return { ...d, statusInfo: getDocumentStatus(d, SETTINGS, TODAY) };
}

describe("getDocumentStatus", () => {
  it("is unknown without an expiry date", () => {
    expect(getDocumentStatus({ expiry_date: null }, SETTINGS, TODAY)).toEqual({ status: "unknown", daysRemaining: null });
  });
  it("is overdue once the expiry date has passed", () => {
    expect(getDocumentStatus({ expiry_date: "2026-05-31" }, SETTINGS, TODAY)).toEqual({ status: "overdue", daysRemaining: -1 });
  });
  it("is critical on the expiry day and within the alert threshold", () => {
    expect(getDocumentStatus({ expiry_date: "2026-06-01" }, SETTINGS, TODAY).status).toBe("critical");
    expect(getDocumentStatus({ expiry_date: "2026-07-01" }, SETTINGS, TODAY).status).toBe("critical");
  });
  it("is ok beyond the threshold", () => {
    expect(getDocumentStatus({ expiry_date: "2026-07-02" }, SETTINGS, TODAY).status).toBe("ok");
  });
});

describe("suggestExpiry", () => {
  it("adds the usual validity of the type", () => {
    expect(suggestExpiry("vtv", "2026-03-15")).toBe("2027-03-15");
    expect(suggestExpiry("licencia", "2026-03-15")).toBe("2031-03-15");
  });
  it("returns null for types without a fixed validity or without issue date", () => {
    expect(suggestExpiry("patente", "2026-03-15")).toBeNull();
    expect(suggestExpiry("vtv", null)).toBeNull();
  });
});

describe("compareDocuments", () => {
  it("sorts expired first, then by closest expiry, no-expiry last", () => {
    const list = [
      withStatus("sin", null),
      withStatus("lejos", "2027-01-01"),
      withStatus("vencido", "2026-01-01"),
      withStatus("pronto", "2026-06-10"),
    ];
    expect(list.sort(compareDocuments).map((d) => d.id)).toEqual(["vencido", "pronto", "lejos", "sin"]);
  });
});
