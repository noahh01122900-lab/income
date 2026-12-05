import { iconResponse } from "@/lib/icon";

const SIZES = ["192", "512"] as const;

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }));
}

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  const n = (SIZES as readonly string[]).includes(size) ? Number(size) : 192;
  return iconResponse(n);
}
