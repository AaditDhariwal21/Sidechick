// npm run dev:bots: the same as npm run dev, with bots switched on so hosts can
// add them in the lobby. Sets the variable here so it works on Windows too.
import { spawn } from "node:child_process";

const child = spawn("npm", ["run", "dev"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, ENABLE_BOTS: "true" },
});
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
