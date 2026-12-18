// The exact shape each agent must hand over. Also the types for the rest of the app.
import { z } from "zod";
import { STRATEGIES } from "./planning";

export const DemandAssessment = z.strictObject({
  understood: z.boolean().describe("False when the request names no product or place you can match"),
  clarifyingQuestion: z.string().nullable().describe("One question for the planner, or null when understood"),
  productIds: z.array(z.string()).describe("Products in scope, e.g. P004"),
  locationIds: z.array(z.string()).describe("Locations in scope, e.g. ST03"),
  relevantSignalIds: z.array(z.string()).describe("Signals that matter for this request, e.g. SIG01"),
  summary: z.string().describe("Two plain sentences for a planner: what is happening and why it matters"),
});
export type DemandAssessment = z.infer<typeof DemandAssessment>;

export const OptimisationChoice = z.strictObject({
  strategy: z.enum(STRATEGIES),
  summary: z.string().describe("Two plain sentences: what to do and why this option"),
  tradeOffs: z.array(z.string()).describe("One to three short risks the planner accepts with this option"),
});
export type OptimisationChoice = z.infer<typeof OptimisationChoice>;

export const Review = z.strictObject({
  verdict: z.enum(["pass", "revise"]),
  concerns: z.array(z.string()).describe("Specific problems. Empty when the verdict is pass"),
  summary: z.string().describe("One plain sentence explaining the verdict"),
});
export type Review = z.infer<typeof Review>;

export const ProposalText = z.strictObject({
  title: z.string(),
  summary: z.string().describe("Two or three plain sentences a busy planner can act on"),
  decisionsNeeded: z.array(z.string()).describe("What the planner is accepting by approving"),
});
export type ProposalText = z.infer<typeof ProposalText>;

export const ChangeRequest = z.strictObject({
  understood: z.boolean(),
  clarifyingQuestion: z.string().nullable(),
  changes: z.array(z.strictObject({ lineId: z.string(), quantity: z.number().int().min(0) })),
});
export type ChangeRequest = z.infer<typeof ChangeRequest>;
