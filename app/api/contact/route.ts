import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getSupabaseServerClient } from "@/lib/supabase";
import { getContactTopic } from "@/lib/contact-topics";
import {
  EMAIL_REGEX,
  HONEYPOT_FIELD,
  minMessageLength,
} from "@/lib/contact-validation";
import { checkLimit } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";

const resend = new Resend(process.env.RESEND_API_KEY);

const NOTIFY_TO = "hello@hasitha.dev";
const FROM_ADDRESS = "hasitha.dev <noreply@mail.hasitha.dev>";

const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 5000;
const MAX_TOKEN = 2048;

function singleLine(input: string) {
  return input.replace(/[\u0000-\u001F\u007F]+/g, " ").trim();
}

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

function tooMany(retryAfter: number) {
  return NextResponse.json(
    { ok: false, error: "Too many messages. Please try again later." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

function getClientIp(req: NextRequest) {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: NextRequest) {
  try {
    // 1. Per-IP limit
    const ip = getClientIp(req);
    const ipLimit = await checkLimit("ip", ip);
    if (!ipLimit.allowed) return tooMany(ipLimit.retryAfter);

    const body = await req.json();

    if (typeof body !== "object" || body === null) {
      return bad("Invalid request.");
    }

    // Honeypot
    const honeypot = body[HONEYPOT_FIELD];
    if (typeof honeypot === "string" && honeypot) {
      return NextResponse.json({ ok: true });
    }

    if (
      typeof body.name !== "string" ||
      typeof body.topic !== "string" ||
      typeof body.email !== "string" ||
      typeof body.message !== "string"
    ) {
      return bad("Name, topic, email, and message are all required.");
    }

    const name = singleLine(body.name);
    const email = body.email.trim();
    const message = body.message.trim();
    const topic = getContactTopic(body.topic);

    if (!name || !email || !message) {
      return bad("Name, topic, email, and message are all required.");
    }
    if (!topic) {
      return bad("Please pick a topic.");
    }
    if (name.length > MAX_NAME || email.length > MAX_EMAIL) {
      return bad("Name or email is too long.");
    }
    if (/[\r\n\u0000-\u001F\u007F]/.test(email) || !EMAIL_REGEX.test(email)) {
      return bad("That email address doesn't look right.");
    }
    const minLen = minMessageLength(topic.id);
    if (message.length < minLen) {
      return bad(`Message is too short (min ${minLen} characters).`);
    }
    if (message.length > MAX_MESSAGE) {
      return bad("Message is too long (max 5000 characters).");
    }

    // 2. Turnstile
    const token = body.turnstileToken;
    if (
      typeof token !== "string" ||
      !token ||
      token.length > MAX_TOKEN ||
      !(await verifyTurnstile(token, ip))
    ) {
      return bad("Verification failed. Please try again.");
    }

    // 3. Per-email limit
    const emailLimit = await checkLimit("email", email.toLowerCase());
    if (!emailLimit.allowed) return tooMany(emailLimit.retryAfter);

    // 4. Store in Supabase
    const supabase = getSupabaseServerClient();
    const { error: dbError } = await supabase
      .from("messages")
      .insert({ name, email, message, topic: topic.id });

    if (dbError) {
      console.error("Supabase insert failed:", dbError);
    }

    // 5. Notification 
    let sendFailed = false;
    try {
      const { error: sendError } = await resend.emails.send({
        from: FROM_ADDRESS,
        to: NOTIFY_TO,
        replyTo: email,
        subject: `[${topic.label}] New contact form message from ${name}`,
        text: `Topic: ${topic.label}\nFrom: ${name} <${email}>\n\n${message}`,
      });
      if (sendError) {
        console.error("Notify email failed:", sendError);
        sendFailed = true;
      }
    } catch (err) {
      console.error("Notify email threw:", err);
      sendFailed = true;
    }

    if (dbError && sendFailed) {
      return bad("Something went wrong. Please try again.", 502);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Contact form error:", err);
    return bad("Something went wrong. Please try again.", 500);
  }
}
