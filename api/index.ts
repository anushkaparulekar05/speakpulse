import os from "node:os";
import path from "node:path";
import { createApp } from "../server/dist/src/index.js";

const dataDir = process.env.DATA_DIR || path.join(os.tmpdir(), "speakpulse-data");
const app = createApp(dataDir);

export default app;
