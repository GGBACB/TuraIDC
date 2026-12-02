// 校验 vendor 到 src/shared 的 statusConfig 与 TuraIDC/shared 源头是否一致
// 用法：node scripts/statusconfig-sync-check.mjs [--fix]
// 环境变量：TURA_SHARED 指向 TuraIDC/shared（默认 ../TuraIDC/shared）
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const localDir = path.resolve(here, "../src/shared");
const sharedDir = path.resolve(process.env.TURA_SHARED || process.env.TURA_SHARED_DIR || path.resolve(here, "../../TuraIDC/shared"));

const FILES = ["statusConfig.js", "statusConfig.d.ts"];
const normalize = (text) => text.replace(/\r\n/g, "\n");
const fix = process.argv.includes("--fix");

if (!existsSync(sharedDir)) {
  console.error(`找不到 TuraIDC/shared：${sharedDir}\n用 TURA_SHARED=<路径> 指定。`);
  process.exit(2);
}

let drift = 0;

for (const file of FILES) {
  const source = normalize(await readFile(path.join(sharedDir, file), "utf8"));
  const localPath = path.join(localDir, file);
  const local = existsSync(localPath) ? normalize(await readFile(localPath, "utf8")) : "";

  if (source === local) {
    console.log(`✔ ${file} 与源头一致`);
    continue;
  }

  drift += 1;
  if (fix) {
    await writeFile(localPath, source, "utf8");
    console.log(`✎ ${file} 已用源头内容覆盖`);
  } else {
    console.log(`✘ ${file} 与源头不一致（${local ? "内容不同" : "本地缺失"}）`);
  }
}

if (drift > 0 && !fix) {
  console.error(
    `\n${drift} 个文件与 TuraIDC/shared 不一致：状态文案可能已分叉。\n` +
      `确认源头是对的之后，用 --fix 覆盖本地副本，别在这里手改。`,
  );
  process.exit(1);
}

console.log(drift > 0 ? "\n已同步。" : "\n状态映射未分叉。");