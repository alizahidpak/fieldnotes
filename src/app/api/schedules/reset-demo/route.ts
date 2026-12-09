import { handleSchedule } from "@vercel/schedules";
import { resetDemoEnvironment } from "@/lib/demo-reset";

export const POST = handleSchedule(async (metadata) => {
  const summary = await resetDemoEnvironment();
  console.log(
    `[reset-demo] execution=${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`,
    summary
  );
});
