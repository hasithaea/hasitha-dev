export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Name of the honeypot field
export const HONEYPOT_FIELD = "hp_verify";

export function minMessageLength(topic: string) {
  return topic === "hello" ? 2 : 10;
}
