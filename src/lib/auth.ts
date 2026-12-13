import { requireIdentity } from "../../cursor/identity.js";

export type Viewer = {
  sub: string;
  name: string;
  email: string;
  kind: "person" | "key";
};

export async function requireParent(request: Request): Promise<Viewer | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (identity.kind === "key") {
    return Response.json(
      { error: "API keys cannot use the family coach UI" },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return {
    sub: identity.sub,
    name: identity.name || "Parent",
    email: identity.email || "",
    kind: "person",
  };
}

export const privateJson = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
