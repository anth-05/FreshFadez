// Emails go out through Branch's server (POST /api/mail/freshfadez there), which sends them from its
// own mailbox in the shop's name. MAIL_KEY is the same secret as FRESHFADEZ_MAIL_KEY at Branch.
export function mailEnabled() {
  return Boolean(process.env.MAIL_URL && process.env.MAIL_KEY && process.env.SHOP_EMAIL && process.env.FRONTEND_URL);
}

export async function sendMail(message) {
  const res = await fetch(process.env.MAIL_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.MAIL_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(message),
    // Branch's server may have to wake up first; nobody is waiting for this.
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    const err = new Error(`Sending mail failed: ${res.status}`);
    // The message itself was refused (e.g. an impossible address): trying again won't help.
    err.refused = res.status === 400;
    throw err;
  }
}
