import "dotenv/config";
import { app } from "./app.js";
import { connectDB } from "./db/index.js";

const port = Number(process.env.PORT || 3000);
try {
  await connectDB();
  app.listen(port, "0.0.0.0", () =>
    console.info(`SafeCircle API listening on port ${port}`),
  );
} catch (error) {
  console.error("Unable to start SafeCircle API", error);
  process.exit(1);
}
