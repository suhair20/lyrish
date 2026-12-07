import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import Jwt from "@/lib/services/jwt.js";
import { upsertVerifiedUser } from "@/lib/data/customers";
import { otpService } from "@/lib/services/otpService.js";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/services/rateLimit";
import { sessionCookieOptions } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const otp = String(body.otp ?? "").trim();
    if (!email || !/^\d{6}$/.test(otp)) {
      return NextResponse.json({ success: false, message: "Enter the 6-digit code" }, { status: 400 });
    }

    const wait = await rateLimit(`otp-verify:ip:${clientIp()}`, 30, 15 * 60);
    if (wait) return tooManyRequests(wait);

    if (!(await otpService.verifyOtp(email, otp))) {
      return NextResponse.json(
        { success: false, message: "That code is wrong or has expired. Try again or resend it." },
        { status: 400 }
      );
    }

    const user = await upsertVerifiedUser(email);
    if (!user) throw new Error("Account could not be created");
    if (user.is_blocked) {
      return NextResponse.json(
        { success: false, message: "This account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    const token = Jwt.genrateToken({ id: user._id, email: user.email });
    cookies().set("token", token, sessionCookieOptions(7 * 24 * 60 * 60));

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("[auth:verify-otp]", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
