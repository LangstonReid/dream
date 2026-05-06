import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export const EMAIL_FROM = `"Dream" <${process.env.GMAIL_USER}>`;

export interface SendResult {
  success: boolean;
  error?: string;
}
