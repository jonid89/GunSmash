import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { packAsync } = createRequire(require.resolve("free-tex-packer-cli/package.json"))(
  "free-tex-packer-core",
);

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

const images = pngs.map((filePath) => ({
  path: path.basename(filePath),
  contents: readFileSync(filePath),
}));

const packed = await packAsync(images, project.packOptions);
if (!Array.isArray(packed)) {
  throw new Error("Texture packer did not return files");
}

for (const file of packed) {
  const out = path.join(outputDir, file.name);
  console.log(`Writing ${path.relative(root, out)}`);
  writeFileSync(out, file.buffer);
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
