import { createHash } from "node:crypto";
import { SignJWT } from "jose";
export function subscribeToken(key: string, userId: string, workspace: string) {
  const [kid, secret] = key.split(":");
  if (!kid || !secret) throw Error("Missing Ably configuration.");
  return new SignJWT({
    "x-ably-clientId": userId,
    "x-ably-capability": JSON.stringify({ ["team:" + workspace]: ["subscribe"] }),
  })
    .setProtectedHeader({ alg: "HS256", kid })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(new TextEncoder().encode(secret));
}

export function channelScope(workspace: string, members: { id: string }[]) {
  return (
    workspace +
    "." +
    createHash("sha256")
      .update(JSON.stringify(members.map((m) => m.id).sort()))
      .digest("hex")
      .slice(0, 32)
  );
}
