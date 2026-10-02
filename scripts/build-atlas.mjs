import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const spritesDir = path.join(root, "raw_assets", "sprites");
const outputDir = path.join(root, "client", "public");
const projectPath = path.join(root, "raw_assets", "atlas.ftpp");
const pngs = listPngs(spritesDir);

if (pngs.length === 0) {
  console.error(`No PNG files in ${path.relative(root, spritesDir)} or its subfolders. Add sprites there first.`);
  process.exit(1);
}

console.log(`Packing ${pngs.length} sprites (all subfolders except old/):`);
for (const filePath of pngs) {
  console.log(`  ${path.relative(root, filePath)}`);
}

mkdirSync(outputDir, { recursive: true });

const project = {
  savePath: toPosix(path.relative(root, outputDir)),
  images: pngs.map((filePath) => ({
    name: path.basename(filePath),
    path: toPosix(path.relative(root, filePath)),
  })),
  folders: [],
  packOptions: {
    textureName: "atlas",
    textureFormat: "png",
    exporter: "Pixi",
    width: 4096,
    height: 4096,
    fixedSize: false,
    powerOfTwo: false,
    padding: 8,
    extrude: 0,
    allowRotation: false,
    detectIdentical: false,
    allowTrim: false,
    removeFileExtension: false,
    prependFolderName: false,
    tinify: false,
    packer: "MaxRectsPacker",
  },
};

writeFileSync(projectPath, `${JSON.stringify(project, null, 2)}\n`);

const result = spawnSync(
  "pnpm",
  ["exec", "free-tex-packer-cli", "--project", path.relative(root, projectPath), "--output", path.relative(root, outputDir)],
  { cwd: root, stdio: "inherit", shell: true },
);

if ((result.status ?? 1) !== 0) {
  process.exit(result.status ?? 1);
}

const atlasPng = path.join(outputDir, "atlas.png");
const clean = spawnSync(
  "powershell",
  ["-NoProfile", "-File", path.join(root, "scripts", "clean-atlas-alpha.ps1"), atlasPng],
  { cwd: root, stdio: "inherit" },
);
process.exit(clean.status ?? 1);

function listPngs(dir) {
  const byName = new Map();
  collectPngs(dir, byName);
  return [...byName.values()].sort((a, b) => a.localeCompare(b));
}

function collectPngs(dir, byName) {
  if (!existsDir(dir)) {
    return;
  }
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith(".") || entry === "__MACOSX" || entry === "old") {
      continue;
    }
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectPngs(full, byName);
      continue;
    }
    if (!entry.toLowerCase().endsWith(".png")) {
      continue;
    }
    const prev = byName.get(entry);
    if (!prev || pathDepth(full) >= pathDepth(prev)) {
      byName.set(entry, full);
    }
  }
}

function pathDepth(filePath) {
  return filePath.split(path.sep).length;
}

function existsDir(dir) {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function toPosix(value) {
  return value.split(path.sep).join("/");
}
