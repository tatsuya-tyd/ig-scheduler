export async function register() {
  // node-cron and Prisma require the Node.js runtime — this hook also runs
  // for the edge runtime, so guard against starting the scheduler there.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startScheduler } = await import("./lib/scheduler/runner");
    startScheduler();
  }
}
