import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="sidebar-gradient relative hidden flex-col justify-between overflow-hidden p-12 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG brand mark */}
          <img src="/brand/RichBakeMark.svg" alt="" className="size-11 rounded-xl" />
          <span className="text-xl font-extrabold">RichBake</span>
        </div>
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-primary uppercase">
            Sales. Stock. Growth.
          </p>
          <h2 className="mt-3 max-w-md text-4xl leading-tight font-extrabold">
            Every sale, every loaf and every rep, in one place.
          </h2>
          <p className="mt-4 max-w-md text-sm text-sidebar-foreground/70">
            The RichBake operations portal works alongside the RichBake Go app. Everything you see
            here comes straight from the same live data.
          </p>
        </div>
        <p className="text-xs text-sidebar-foreground/50">© {new Date().getFullYear()} RichBake</p>
        <div
          className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full bg-primary/20 blur-3xl"
          aria-hidden
        />
      </section>
      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element -- static SVG brand mark */}
            <img src="/brand/RichBakeMark.svg" alt="" className="size-10 rounded-xl" />
            <span className="text-lg font-extrabold">RichBake Admin</span>
          </div>
          <h1 className="text-3xl font-extrabold">Welcome back</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with the administrator phone number and password.
          </p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
