import { randomScrambleForEvent } from "cubing/scramble";

export async function GET(request: Request) {
  const event = new URL(request.url).searchParams.get("event");
  if (event !== "333" && event !== "444" && event !== "skewb") {
    return Response.json({ error: "Unsupported event" }, { status: 400 });
  }

  try {
    const scramble = await randomScrambleForEvent(event);
    return Response.json({ scramble: scramble.toString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Scramble generation failed:", error);
    return Response.json({ error: "Scramble generation failed" }, { status: 500 });
  }
}
