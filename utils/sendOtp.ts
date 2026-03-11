// utils/sendOtp.ts
// 🚫 DO NOT USE THIS FILE FOR DELIVERY OTP
// ✅ This file is ONLY for login / signup / email verification OTP

type SendOtpPayload = {
  email: string;
};

export const sendOtp = async ({ email }: SendOtpPayload): Promise<void> => {
  if (!email) {
    throw new Error("Email is required to send OTP");
  }

  const res = await fetch(
    "https://us-central1-sashan-1730060718.cloudfunctions.net/sendEmailOtp",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email }),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Failed to send email OTP");
  }
};
