import nodemailer from "nodemailer";

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  const from = (
    process.env.EMAIL_FROM ||
    (user ? `Krikbuzz Live <${user}>` : "Krikbuzz Live <no-reply@krickbuzz.local>")
  ).trim();

  return { host, port, user, pass, from };
}

function isEmailConfigured() {
  const { host, user, pass } = getSmtpConfig();
  return Boolean(host && user && pass);
}

function buildOtpEmailTemplate({ name, otp }) {
  const safeName = name ? String(name).trim() : "Cricket Fan";
  const subject = "Krikbuzz Live – Your Password Reset OTP";

  const text = [
    `Hi ${safeName},`,
    "",
    "We received a request to reset your Krikbuzz Live account password.",
    `Your 6-digit verification code (OTP) is: ${otp}`,
    "",
    "This OTP will expire in 5 minutes.",
    "If you did not request a password reset, please ignore this email and keep your account secure.",
    "",
    "— Krikbuzz Live Security Team",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #ffffff;">
      <div style="background: linear-gradient(90deg, #0b2a7c, #0b318e); padding: 20px 24px; color: #ffffff;">
        <h2 style="margin: 0; font-size: 20px; letter-spacing: 0.3px;">Krikbuzz Live</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #bfdbfe;">Password Reset Verification</p>
      </div>
      <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.6;">
        <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
        <p>We received a request to reset the password for your Krikbuzz Live account. Enter the 6-digit OTP below to continue:</p>
        <div style="margin: 20px 0; padding: 14px 20px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; text-align: center;">
          <span style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0b318e;">${otp}</span>
        </div>
        <p style="margin: 0 0 12px;"><strong>Notice:</strong> This OTP is valid for <strong>5 minutes</strong> and can only be used once.</p>
        <p style="margin: 0; padding: 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; font-size: 12px; color: #92400e;">
          <strong>Security Warning:</strong> If you did not request this password reset, someone else may have entered your email address. You can safely ignore this message—your password will not be changed.
        </p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function sendPasswordResetOtpEmail({ to, name, otp }, deps = {}) {
  const config = getSmtpConfig();
  if (!config.host || !config.user || !config.pass) {
    const error = new Error(
      "Email service is not configured on the server. Please contact support."
    );
    error.statusCode = 503;
    throw error;
  }

  const transporter =
    deps.transporter ||
    nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    });

  const template = buildOtpEmailTemplate({ name, otp });

  try {
    await transporter.sendMail({
      from: config.from,
      to,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
  } catch (_err) {
    const error = new Error(
      "Failed to send OTP email. Please try again shortly."
    );
    error.statusCode = 502;
    throw error;
  }
}

export { isEmailConfigured, buildOtpEmailTemplate, sendPasswordResetOtpEmail };
