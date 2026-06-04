import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
  host: "smtp.resend.com",
  port: 465,
  secure: true,
  auth: {
    user: "resend",
    pass: process.env.RESEND_API_KEY,
  },
});

export const EMAIL_FROM = `"Dream" <${process.env.EMAIL_FROM}>`;

export interface SendResult {
  success: boolean;
  error?: string;
}
