import { createAdminClient } from "@/lib/supabase/admin";
import { getValidZohoAccessToken } from "@/lib/zoho/token";

export async function sendZohoMessage(input: {
  organizationId: string;
  toEmail: string;
  subject: string;
  body: string;
  contactId?: string;
  mailFormat?: "html" | "plaintext";
}) {
  const supabase = createAdminClient();
  const toEmail = input.toEmail.trim().toLowerCase();
  const subject = input.subject.trim();
  const body = input.body.trim();

  if (!toEmail.includes("@")) throw new Error("Invalid recipient email");
  if (!subject) throw new Error("Subject is required");
  if (!body) throw new Error("Message body is required");

  const { accessToken, connectedEmail, accountId, mailBase } =
    await getValidZohoAccessToken(input.organizationId);

  if (!connectedEmail) {
    throw new Error("Connected Zoho account has no email");
  }
  if (!accountId) {
    throw new Error("Zoho account ID is missing. Reconnect Zoho.");
  }

  const payload = {
    fromAddress: connectedEmail,
    toAddress: toEmail,
    subject,
    content: body,
    mailFormat: input.mailFormat === "html" ? "html" : "plaintext",
  };

  const sendRes = await fetch(`${mailBase}/api/accounts/${accountId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!sendRes.ok) {
    const errText = await sendRes.text();
    await supabase.from("email_activity").insert({
      organization_id: input.organizationId,
      contact_id: input.contactId ?? null,
      service_key: "manual_email",
      direction: "outbound",
      to_email: toEmail,
      from_email: connectedEmail,
      subject,
      status: "failed",
      error_message: errText.slice(0, 1000),
    });
    throw new Error(`Zoho send failed: ${errText.slice(0, 300)}`);
  }

  const sent = await sendRes.json();
  const messageId =
    sent?.data?.messageId ?? sent?.data?.mailId ?? sent?.messageId ?? null;

  await supabase.from("email_activity").insert({
    organization_id: input.organizationId,
    contact_id: input.contactId ?? null,
    service_key: "manual_email",
    direction: "outbound",
    to_email: toEmail,
    from_email: connectedEmail,
    subject,
    status: "sent",
    gmail_message_id: messageId, // reuse column for provider message id
  });

  return { messageId: messageId as string | null };
}
