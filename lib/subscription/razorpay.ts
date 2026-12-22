import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export type PaidTier = "pro" | "premium";
export function razorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw new Error("Razorpay API keys are not configured.");
  return { keyId, keySecret };
}
export function planIdForTier(tier: PaidTier) {
  const id = tier === "pro" ? process.env.RAZORPAY_PRO_PLAN_ID : process.env.RAZORPAY_PREMIUM_PLAN_ID;
  if (!id) throw new Error(`Razorpay ${tier} monthly plan is not configured.`);
  return id;
}
export function verifyHmacHex(message: string | Buffer, secret: string, supplied: string) {
  if (!/^[a-f0-9]{64}$/i.test(supplied)) return false;
  const expected = createHmac("sha256", secret).update(message).digest();
  const actual = Buffer.from(supplied, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function verifySubscriptionCheckoutSignature(paymentId: string, subscriptionId: string, signature: string, secret: string) {
  return verifyHmacHex(`${paymentId}|${subscriptionId}`, secret, signature);
}
export function verifyWebhookSignature(rawBody: Buffer, signature: string, secret: string) {
  return verifyHmacHex(rawBody, secret, signature);
}
