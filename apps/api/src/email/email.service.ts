import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import * as nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import * as fs from "node:fs";
import * as path from "node:path";
import * as Handlebars from "handlebars";

type TemplateName =
  | "verify-email"
  | "reset-password"
  | "set-password"
  | "notice"
  | "donation-receipt"
  | "certificate-delivery";

const NOTICE_FALLBACK = `<!doctype html><html><body style="margin:0;padding:24px;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;">
<div style="background:#14532d;padding:24px 32px;color:#ffffff;"><img src="https://www.mosoriotenvironmentalcbo.co.ke/logo.png" width="56" height="56" alt="Mosoriot Environmental CBO" style="display:block;border:0;border-radius:12px;background:#ffffff;margin:0 0 12px;"><h1 style="margin:0;font-size:20px;">Mosoriot Environmental CBO</h1></div>
<div style="padding:32px;"><h2 style="margin:0 0 12px;font-size:22px;color:#0f172a;">{{heading}}</h2>
{{#each lines}}<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#475569;">{{this}}</p>{{/each}}
{{#if ctaUrl}}<p style="margin:8px 0 24px;"><a href="{{ctaUrl}}" style="display:inline-block;background:#d97706;color:#ffffff;font-weight:700;padding:12px 24px;border-radius:8px;text-decoration:none;">{{#if ctaLabel}}{{ctaLabel}}{{else}}Open ME_CBO{{/if}}</a></p>{{/if}}
<p style="margin:0;font-size:13px;color:#64748b;">You are receiving this because you have an account with Mosoriot Environmental CBO.</p></div></div></body></html>`;

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private transporter!: Transporter;
  private readonly from: string;
  private readonly templates = new Map<TemplateName, Handlebars.TemplateDelegate>();

  constructor() {
    this.from = process.env.SMTP_FROM ?? "ME_CBO <noreply@mecbo.org>";
  }

  async onModuleInit() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "localhost",
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      // Fail fast instead of hanging a request when the mail server is slow.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
        : undefined,
    });

    // The build copies the .hbs files next to this file; if that ever fails, look in the source folder.
    const dirs = [
      path.join(__dirname, "templates"),
      path.join(process.cwd(), "dist", "email", "templates"),
      path.join(process.cwd(), "src", "email", "templates"),
      path.join(process.cwd(), "apps", "api", "src", "email", "templates"),
    ];
    const names: TemplateName[] = [
      "verify-email",
      "reset-password",
      "set-password",
      "notice",
      "donation-receipt",
      "certificate-delivery",
    ];
    for (const name of names) {
      const found = dirs.map((d) => path.join(d, `${name}.hbs`)).find((p) => fs.existsSync(p));
      if (found) {
        this.templates.set(name, Handlebars.compile(fs.readFileSync(found, "utf8")));
      } else if (name === "notice") {
        // Built in, so security notices and the test email can never fail on a missing file.
        this.templates.set(name, Handlebars.compile(NOTICE_FALLBACK));
        this.logger.warn("notice.hbs not found; using the built-in version");
      } else {
        this.logger.warn(`Template not found: ${name}.hbs (searched ${dirs.join(", ")})`);
      }
    }

    if (this.useApi) {
      this.logger.log("Email: sending through the Resend HTTPS API");
      return;
    }

    // Do not block start-up on the mail server.
    void this.transporter
      .verify()
      .then(() => this.logger.log("SMTP transporter ready"))
      .catch((err) =>
        this.logger.warn(`SMTP verify failed (dev continues): ${(err as Error).message}`),
      );
  }

  /**
   * Render's free plan blocks outbound SMTP ports (25, 465, 587), so when
   * RESEND_API_KEY is set we send over HTTPS (port 443) through Resend's API.
   * Without it we fall back to SMTP (works locally and on paid hosting).
   */
  private get useApi(): boolean {
    return Boolean(process.env.RESEND_API_KEY);
  }

  private async send(
    to: string,
    subject: string,
    html: string,
    attachments?: Array<{ filename: string; content: Buffer | string; contentType?: string }>,
  ): Promise<void> {
    try {
      if (this.useApi) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: this.from,
            to: [to],
            subject,
            html,
            ...(attachments?.length
              ? {
                  attachments: attachments.map((a) => ({
                    filename: a.filename,
                    content: Buffer.isBuffer(a.content)
                      ? a.content.toString("base64")
                      : Buffer.from(a.content).toString("base64"),
                  })),
                }
              : {}),
          }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(body.message ?? `Resend answered ${res.status}`);
        }
      } else {
        await this.transporter.sendMail({ from: this.from, to, subject, html, attachments });
      }
      this.logger.log(`Email sent → ${to} — "${subject}"`);
    } catch (err) {
      this.logger.error(`Email send failed → ${to}: ${(err as Error).message}`);
      throw err;
    }
  }

  async sendVerification(to: string, fullName: string, verifyUrl: string): Promise<void> {
    const tpl = this.templates.get("verify-email");
    if (!tpl) throw new Error("verify-email template missing");
    await this.send(to, "Verify your ME_CBO email", tpl({ fullName, verifyUrl }));
  }

  async sendPasswordReset(to: string, resetUrl: string): Promise<void> {
    const tpl = this.templates.get("reset-password");
    if (!tpl) throw new Error("reset-password template missing");
    await this.send(to, "Reset your ME_CBO password", tpl({ resetUrl }));
  }

  /** Welcome email for members added or approved by an admin: set your password. */
  async sendInvite(to: string, fullName: string, setPasswordUrl: string): Promise<void> {
    const tpl = this.templates.get("set-password");
    if (!tpl) throw new Error("set-password template missing");
    await this.send(
      to,
      "Welcome to ME_CBO — set your password",
      tpl({ fullName, setPasswordUrl }),
    );
  }

  /**
   * Generic notification (security notices, decisions, announcements).
   * Never throws: returns false when the email could not be sent, so a mail
   * problem can never break the action that triggered it.
   */
  async sendNotice(
    to: string,
    subject: string,
    opts: { heading: string; lines: string[]; ctaUrl?: string; ctaLabel?: string },
  ): Promise<boolean> {
    try {
      const tpl = this.templates.get("notice");
      if (!tpl) throw new Error("notice template missing");
      await this.send(to, subject, tpl(opts));
      return true;
    } catch (err) {
      this.logger.warn(`Notice email not sent to ${to}: ${(err as Error).message}`);
      return false;
    }
  }

  /** Is mail set up, and can we reach the mail service? (no secrets returned) */
  async status() {
    const base = {
      from: this.from,
      appOrigin: process.env.APP_ORIGIN?.split(",")[0]?.trim() || null,
    };

    if (this.useApi) {
      let verified = false;
      let error: string | null = null;
      try {
        const res = await fetch("https://api.resend.com/domains", {
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
          signal: AbortSignal.timeout(10_000),
        });
        const body = (await res.json().catch(() => ({}))) as { name?: string; message?: string };
        // A sending-only key is "restricted" for this call, which still proves the key is valid.
        verified = res.ok || body.name === "restricted_api_key";
        if (!verified) error = body.message ?? `Resend answered ${res.status}`;
      } catch (err) {
        error = (err as Error).message;
      }
      return { ...base, configured: true, verified, error, host: "api.resend.com (HTTPS)", port: 443 };
    }

    const host = process.env.SMTP_HOST ?? "";
    const configured = Boolean(host && process.env.SMTP_USER && process.env.SMTP_PASS);
    let verified = false;
    let error: string | null = null;
    if (configured) {
      try {
        await this.transporter.verify();
        verified = true;
      } catch (err) {
        error = (err as Error).message;
      }
    }
    return { ...base, configured, verified, error, host: host || null, port: Number(process.env.SMTP_PORT ?? 587) };
  }

  async sendTest(to: string): Promise<void> {
    const tpl = this.templates.get("notice");
    if (!tpl) throw new Error("notice template missing");
    await this.send(
      to,
      "ME_CBO test email",
      tpl({
        heading: "Email is working",
        lines: ["This is a test message from the ME_CBO system.", "If you can read this, members will receive their notifications."],
      }),
    );
  }

  async sendDonationReceipt(
    to: string,
    data: {
      donorName: string;
      amountKes: string;
      receiptNumber: string;
      method: string;
      date: string;
    },
  ): Promise<void> {
    const tpl = this.templates.get("donation-receipt");
    if (!tpl) throw new Error("donation-receipt template missing");
    await this.send(to, `Thank you for your donation — ${data.amountKes}`, tpl(data));
  }

  async sendCertificate(
    to: string,
    data: {
      memberName: string;
      certificateTitle: string;
      verificationCode: string;
      pdfBuffer: Buffer;
    },
  ): Promise<void> {
    const tpl = this.templates.get("certificate-delivery");
    if (!tpl) throw new Error("certificate-delivery template missing");
    await this.send(
      to,
      "Your ME_CBO impact certificate",
      tpl(data),
      [{ filename: "ME_CBO-certificate.pdf", content: data.pdfBuffer, contentType: "application/pdf" }],
    );
  }
}
