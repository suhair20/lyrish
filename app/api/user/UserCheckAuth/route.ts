import { NextResponse } from "next/server";
import { findUserById } from "@/lib/data/customers";
import { currentUserId } from "@/lib/services/orderService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = currentUserId();
    if (!userId) return NextResponse.json({ message: "Not logged in" }, { status: 401 });

    const user = await findUserById(userId);
    if (!user || user.is_blocked) {
      return NextResponse.json({ message: "User not found" }, { status: 401 });
    }
    return NextResponse.json({ success: true, user });
  } catch {
    return NextResponse.json({ message: "Invalid token" }, { status: 401 });
  }
}
