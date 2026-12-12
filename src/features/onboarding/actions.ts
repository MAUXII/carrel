"use server"

import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"

import { ONBOARDING_COOKIE } from "./constants"

/** Hides the Get started card on this browser. The steps themselves come from real data. */
export async function dismissOnboarding() {
  const jar = await cookies()
  jar.set(ONBOARDING_COOKIE, "hidden", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" })
  revalidatePath("/today")
}
