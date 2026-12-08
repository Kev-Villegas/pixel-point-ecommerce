import crypto from "crypto";

/**
 * Per-order access token: an HMAC of the order id signed with AUTH_SECRET.
 * It lets the buyer (even a guest) act on their own order without storing
 * anything extra in the database, and stops anyone from guessing other
 * orders by incrementing the id.
 */
function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("Falta AUTH_SECRET para firmar órdenes.");
  return secret;
}

export function signOrderToken(orderId: number): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(`order:${orderId}`)
    .digest("hex")
    .slice(0, 32);
}

export function verifyOrderToken(
  orderId: number,
  token: unknown,
): token is string {
  if (typeof token !== "string" || token.length !== 32) return false;
  const expected = Buffer.from(signOrderToken(orderId));
  const received = Buffer.from(token);
  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}
