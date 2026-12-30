import { welcome } from "@/lib/mail-outbox";
import NextAuth, { type NextAuthOptions } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { cookies } from "next/headers";
import {
  createSession,
  ensureAuthIndexes,
  getMongoDb,
  makeInitials,
  normalizeEmail,
  type AuthUserDoc,
} from "@strata/db";
import { REAL_SESSION_COOKIE, setSessionCookieOptions } from "@/lib/real-auth";
import { randomUUID } from "node:crypto";
export const runtime = "nodejs";
const providers: NextAuthOptions["providers"] = [];
const env = process.env;
if (env.AUTH_SECRET && env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET)
  providers.push(Google({ clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET }));
if (env.AUTH_SECRET && env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET)
  providers.push(GitHub({ clientId: env.AUTH_GITHUB_ID, clientSecret: env.AUTH_GITHUB_SECRET }));
const handler = NextAuth({
  secret: env.AUTH_SECRET,
  providers,
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!account || !user.email) return false;
      const email = normalizeEmail(user.email);
      if (
        account.provider === "google" &&
        !(profile as { email_verified?: boolean })?.email_verified
      )
        return false;
      if (account.provider === "github") {
        const res = await fetch("https://api.github.com/user/emails", {
          headers: { Authorization: "Bearer " + account.access_token },
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        });
        if (
          !res.ok ||
          !((await res.json()) as { email: string; verified: boolean }[]).some(
            (x) => x.verified && normalizeEmail(x.email) === email,
          )
        )
          return false;
      }
      await ensureAuthIndexes();
      const users = (await getMongoDb()).collection<AuthUserDoc & { identity?: string }>("users");
      const identity = account.provider + ":" + account.providerAccountId;
      await users.createIndex({ identity: 1 }, { unique: true, sparse: true });
      let person = await users.findOne({ identity });
      if (!person) {
        if (await users.findOne({ normalizedEmail: email })) return false;
        const name = user.name || email.split("@")[0] || "Member",
          now = new Date();
        const id = "usr_" + randomUUID();
        await users.insertOne({
          identity,
          id,
          email,
          normalizedEmail: email,
          name,
          initials: makeInitials(name),
          avatarColor: "#2453D6",
          passwordHash: null,
          professionalRole: null,
          timezone: "UTC",
          emailVerified: true,
          onboardingStep: 1,
          preferredWorkspaceId: null,
          createdAt: now,
          updatedAt: now,
          lastLoginAt: now,
        });
        person = await users.findOne({ id });
        await welcome(id);
      }
      if (!person) return false;
      const session = await createSession(person.id);
      (await cookies()).set(
        REAL_SESSION_COOKIE,
        session.rawToken,
        setSessionCookieOptions(session.expiresAt),
      );
      // Finish through the same revocable database session as password sign-in.
      return (
        (
          process.env.NEXTAUTH_URL ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000"
        ).replace(/\/$/, "") + "/app"
      );
    },
  },
});
export { handler as GET, handler as POST };
