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

    const dir = path.join(__dirname, "templates");
    const names: TemplateName[] = [
      "verify-email",
      "reset-password",
      "set-password",
      "notice",
      "donation-receipt",
      "certificate-delivery",
    ];
    for (const name of names) {
      const p = path.join(dir, `${name}.hbs`);
      if (fs.existsSync(p)) {
        const src = fs.readFileSync(p, "utf8");
        this.templates.set(name, Handlebars.compile(src));
      } else {
        this.logger.warn(`Template not found: ${p}`);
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
