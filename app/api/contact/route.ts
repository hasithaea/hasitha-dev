import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getSupabaseServerClient } from "@/lib/supabase";
import { getContactTopic } from "@/lib/contact-topics";
import {
  EMAIL_REGEX,
  HONEYPOT_FIELD,
  minMessageLength,
} from "@/lib/contact-validation";

const resend = new Resend(process.env.RESEND_API_KEY);

const NOTIFY_TO = "hello@hasitha.dev";
const FROM_ADDRESS = "hasitha.dev <noreply@mail.hasitha.dev>";

const MAX_NAME = 100;
const MAX_EMAIL = 200;
const MAX_MESSAGE = 5000;

function singleLine(input: string) {
  return input.replace(/[\u0000-\u001F\u007F]+/g, " ").trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (typeof body !== "object" || body === null) {
      return NextResponse.json(
        { ok: false, error: "Invalid request." },
        { status: 400 }
      );
    }

    // Honeypot
    if (typeof body.website === "string" && body.website) {
      return NextResponse.json({ ok: true });
    }

    if (
      typeof body.name !== "string" ||
      typeof body.email !== "string" ||
      typeof body.message !== "string" ||
      typeof body.topic !== "string"
    ) {
      return NextResponse.json(
        { ok: false, error: "Name, email, and message are all required." },
        { status: 400 }
      );
    }

    const name = singleLine(body.name);
    const email = body.email.trim();
    const message = body.message.trim();
    const topic = getContactTopic(body.topic);

    if (!name || !email || !message) {
      return NextResponse.json(
        { ok: false, error: "Name, email, and message are all required." },
        { status: 400 }
      );
    }
    if (name.length > MAX_NAME || email.length > MAX_EMAIL) {
      return NextResponse.json(
        { ok: false, error: "Name or email is too long." },
        { status: 400 }
      );
    }
    if (/[\r\n\u0000-\u001F\u007F]/.test(email) || !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, error: "That email address doesn't look right." },
        { status: 400 }
      );
    }
    if (message.length > MAX_MESSAGE) {
      return NextResponse.json(
        { ok: false, error: "Message is too long (max 5000 characters)." },
        { status: 400 }
      );
    }
    if (!topic) {
      return NextResponse.json(
        { ok: false, error: "Please pick a topic." },
        { status: 400 }
      );
    }

    // 1. Store in Supabase
    const supabase = getSupabaseServerClient();
    const { error: dbError } = await supabase
      .from("messages")
      .insert({ name, email, message, topic: topic.id });

    if (dbError) {
      console.error("Supabase insert failed:", dbError);
    }

    // 2. Notification
    const { error: sendError } = await resend.emails.send({
      from: FROM_ADDRESS,
      to: NOTIFY_TO,
      replyTo: email,
      subject: `[${topic.label}] New contact form message from ${name}`,
      text: `Topic: ${topic.label}\nFrom: ${name} <${email}>\n\n${message}`,
    });

    if (sendError) {
      console.error("Notify email failed:", sendError);
      return NextResponse.json(
        { ok: false, error: "Something went wrong. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Contact form error:", err);
    return NextResponse.json(
      { ok: false, error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
