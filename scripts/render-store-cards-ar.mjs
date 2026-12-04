import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve("PROJECTS/SAVEFIX/assets/store_ar_cards");
fs.mkdirSync(outDir, { recursive: true });

for (let i = 1; i <= 8; i++) {
  const idx = String(i).padStart(2, "0");
  const compId = `SaveFixStoreCardAr-${idx}`;
  const outPng = path.join(outDir, `savefix_store_ar_${idx}.png`);
  console.log(`Rendering ${compId} -> ${outPng}`);
  execSync(`npx remotion still src/index.ts ${compId} "${outPng}" --gl=angle --overwrite`, {
    stdio: "inherit",
  });
}

const qaSheet = "C:/Users/FskaLony/.gemini/antigravity/brain/6526f61d-d83e-4c30-9d93-a79ddec9f331/scratch/store_ar_cards_qa.jpg";
execSync(
  `python -c "import os; from PIL import Image, ImageDraw; d=r'${outDir.replace(/\\/g, "\\\\")}'; files=sorted(f for f in os.listdir(d) if f.endswith('.png')); tw,th,pad=450,800,20; sh=Image.new('RGB',(pad+4*(tw+pad),pad+2*(th+pad)),(8,10,20)); [sh.paste(Image.open(os.path.join(d,f)).convert('RGB').resize((tw,th),Image.Resampling.LANCZOS),(pad+(i%4)*(tw+pad),pad+(i//4)*(th+pad))) for i,f in enumerate(files)]; sh.save(r'${qaSheet}','JPEG',quality=92); print('QA Sheet:', r'${qaSheet}')"`,
  { stdio: "inherit" },
);
