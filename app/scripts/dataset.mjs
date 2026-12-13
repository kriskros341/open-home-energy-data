/**
 * Makes the dataset of one place of `data/places.json` with the code of the app, outside the browser.
 *
 *     CAMS_KEY=... node scripts/dataset.mjs Berlin out
 *     CAMS_KEY=... node scripts/dataset.mjs Berlin out 2024-01-01 2024-12-31
 */
import { runnerImport } from "vite";

const { module } = await runnerImport("/src/places.ts", { configFile: false, root: new URL("..", import.meta.url).pathname });
await module.makeDataset(process.argv.slice(2), process.env.CAMS_KEY);
