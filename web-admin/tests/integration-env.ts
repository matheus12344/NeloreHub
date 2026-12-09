import { config } from "dotenv";
// Explicit opt-in tests use the same local credentials as the app; existing process env wins.
config({ path: [".env.local", ".env"], quiet: true });
