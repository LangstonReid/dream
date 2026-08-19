interface SendResult {
  success: boolean;
  error?: string;
}

export function combineEmailSendResult(
  sendResult: SendResult,
  logError: string | null,
): SendResult {
  if (!logError) return sendResult;

  if (sendResult.success) {
    return {
      success: false,
      error:
        "The email was accepted by the mail server, but the send could not be recorded: " +
        logError,
    };
  }

  return {
    success: false,
    error: `${sendResult.error ?? "Email sending failed"}. The failure could not be recorded: ${logError}`,
  };
}

export function shouldSkipDuplicateSend(
  hasSuccessfulSend: boolean,
  allowResend: boolean,
): boolean {
  return hasSuccessfulSend && !allowResend;
}
