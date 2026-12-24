// Generates a set of diverse, neutral studio portrait headshots for guest avatars.
// Run with: bun ./scripts/gen-avatars.ts
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = path.resolve("public/guests");

const PROMPTS = [
  "Neutral studio portrait headshot of a friendly 30-year-old man with short dark hair, plain warm-grey background, soft natural lighting, looking at camera, professional, photorealistic",
  "Neutral studio portrait headshot of a cheerful 28-year-old woman with shoulder-length brown hair, plain warm-beige background, soft lighting, looking at camera, photorealistic",
  "Neutral studio portrait headshot of a calm 45-year-old man with greying beard, plain taupe background, soft lighting, photorealistic",
  "Neutral studio portrait headshot of a smiling 35-year-old woman with black hair in a bun, plain cream background, soft lighting, photorealistic",
  "Neutral studio portrait headshot of a young 24-year-old man with curly hair, plain sand-colored background, soft lighting, photorealistic",
  "Neutral studio portrait headshot of a stylish 40-year-old woman with short blonde hair, plain warm-grey background, soft lighting, photorealistic",
  "Neutral studio portrait headshot of a distinguished 55-year-old man with glasses, plain beige background, soft lighting, photorealistic",
  "Neutral studio portrait headshot of a friendly 32-year-old woman with freckles and auburn hair, plain warm background, soft lighting, photorealistic",
];

async function main() {
  const zai = await ZAI.create();
  for (let i = 0; i < PROMPTS.length; i++) {
    const file = path.join(OUT, `p${i + 1}.png`);
    if (fs.existsSync(file)) {
      console.log(`skip p${i + 1}.png (exists)`);
      continue;
    }
    console.log(`generating p${i + 1}.png …`);
    const res = await zai.images.generations.create({ prompt: PROMPTS[i], size: "768x1344" });
    const b64 = res.data[0].base64;
    fs.writeFileSync(file, Buffer.from(b64, "base64"));
    console.log(`  saved p${i + 1}.png`);
  }
  console.log("done");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
