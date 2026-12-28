export async function GET() {
  return Response.json({
    providers: process.env.AUTH_SECRET
      ? ["google", "github"].filter(
          (id) =>
            process.env["AUTH_" + id.toUpperCase() + "_ID"] &&
            process.env["AUTH_" + id.toUpperCase() + "_SECRET"],
        )
      : [],
  });
}
