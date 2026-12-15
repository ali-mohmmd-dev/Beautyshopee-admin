import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { checkOrigin, requireAdmin } from "@/lib/auth";
import { Conflict } from "@/lib/content";
import { homepageRequest, saveHomepage } from "@/lib/homepage-content";
import { refreshStorefront } from "@/lib/storefront-cache";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    await checkOrigin();
    if (Number(request.headers.get("content-length") ?? 0) > 2_000_000) {
      return Response.json({ error: "Content is too large." }, { status: 413 });
    }
    const body = await request.text();
    if (body.length > 2_000_000)
      return Response.json({ error: "Content is too large." }, { status: 413 });
    const input = homepageRequest.parse(JSON.parse(body));
    const version = await saveHomepage(input);
    const refreshed = input.action === "save" || (await refreshStorefront());
    return Response.json({
      version,
      warning: refreshed ? undefined : "Published. The storefront cache will refresh shortly.",
    });
  } catch (error) {
    if (
      error instanceof Conflict ||
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
    ) {
      return Response.json(
        {
          error:
            error instanceof Conflict ? error.message : "Content changed. Reload before saving.",
        },
        { status: 409 },
      );
    }
    if (error instanceof ZodError) {
      return Response.json(
        {
          error: error.issues
            .map((issue) => issue.path.join(".") + ": " + issue.message)
            .join("\n"),
        },
        { status: 400 },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      console.error("Homepage update failed", error.code);
      return Response.json({ error: "Unable to save the homepage." }, { status: 500 });
    }
    const message = error instanceof Error ? error.message : "Unable to save the homepage.";
    return Response.json({ error: message }, { status: message === "Unauthorized" ? 401 : 400 });
  }
}
