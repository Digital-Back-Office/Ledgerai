/**
 * Sends a form on this site to Ledger AI's own server, where it is stored and the team is told in Discord.
 * (These forms used to go to a third-party form service.)
 *
 * The server limits how often one visitor can submit. A hidden field named "website" is a trap for bots: people never see
 * it, so a filled one is dropped by the server without telling the sender.
 */
export const LEAD_API =
  import.meta.env.PUBLIC_LEAD_API ?? "https://la.backoffice.digital/api/v1/public/leads";

export type LeadOutcome = "ok" | "invalid" | "rate_limited" | "error";

export const RATE_LIMIT_MESSAGE = "Too many attempts. Please wait a few minutes and try again.";
export const INVALID_MESSAGE = "Please check your email address and try again.";

/** Posts the form. Resolves with what happened; rejects only when the server can't be reached at all. */
export async function submitLead(form: HTMLFormElement): Promise<LeadOutcome> {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "").trim();

  const response = await fetch(LEAD_API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: text("email"),
      name: text("name") || null,
      firm: text("firm") || null,
      phone: text("phone") || null,
      source: text("source") || null,
      website: text("website") || null, // the bot trap
      page: window.location.pathname,
    }),
  });

  if (response.ok) return "ok";
  if (response.status === 429) return "rate_limited";
  if (response.status === 400 || response.status === 422) return "invalid";
  return "error";
}
