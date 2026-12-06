import Link from "next/link"
import { Mascot } from "@/components/mascot/mascot"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-secondary)]">
      <header className="px-5 py-5 md:px-8">
        <Link href="/sign-in" className="inline-flex items-center gap-2 text-md font-semibold">
          <Mascot size={28} />
          Carrel
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-[8vh] pb-16">
        <div className="w-full max-w-[24rem]">{children}</div>
      </main>
    </div>
  )
}
