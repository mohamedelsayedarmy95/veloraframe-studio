/**
 * VeloraFrame Studio | Factory — Engine Core Commands
 *
 * SaveFix-specific commands (render, deliver) moved to SaveFix package.
 * This file contains engine-core: init, scan, validate.
 */

import { createHash } from "node:crypto";
import { link, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rmdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { defaultAssetDirectory, isPortablePath, parseBrief, starterBrief } from "../src/engine/client/brief";
import { planProject } from "../src/engine/client/plan";
import { isWithin, scanProject } from "./lib/client-media";

const root = path.resolve(import.meta.dirname, "..");
const usage = [
  "VeloraFrame Studio | Factory (Engine Core)",
  "pnpm factory init --name <new-project> --template mobile-app [--parent <folder>]",
  "pnpm factory scan --project <folder> [--assets-dir <relative-folder> | --brief <file>] [--out <folder>]",
  "pnpm factory validate --project <folder> [--brief <file>] [--out <folder>]",
].join("\n");
const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const isMissing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === "ENOENT";

async function createProject(name: string, parent?: string) {
  const brief = starterBrief(name);
  const conventional = (await readdir(root)).filter((entry) => entry.toLowerCase() === "projects");
  if (!parent && conventional.length > 1) throw new Error("Multiple project roots match projects. Pass --parent explicitly.");
  const base = parent ? path.resolve(parent) : path.join(root, conventional[0] ?? "projects");
  await mkdir(base, { recursive: true });
  const destination = path.join(await realpath(base), name);
  if ((await readdir(base)).some((existing) => existing.toLowerCase() === name)) {
    throw new Error("Project already exists: " + destination + ". Choose a new --name.");
  }
  await mkdir(destination);
  const createdFiles: string[] = [];
  const createdDirs: string[] = [destination];
  try {
    for (const directory of ["assets", defaultAssetDirectory, "assets/logo", "assets/audio"]) {
      const fullPath = path.join(destination, directory);
      await mkdir(fullPath);
      createdDirs.push(fullPath);
    }
    for (const [file, content] of [
      ["brief.json", json(brief)],
      ["README.md", "# Client project\n\nPlace your screenshots and recordings in assets/screenshots. Update the relative hero and feature asset filenames in brief.json, then run factory scan from the VeloraFrame Studio checkout.\n"],
    ]) {
      const fullPath = path.join(destination, file);
      await writeFile(fullPath, content, { flag: "wx" });
      createdFiles.push(fullPath);
    }
  } catch (error) {
    for (const file of createdFiles) await unlink(file);
    for (const directory of createdDirs.reverse()) await rmdir(directory);
    throw error;
  }
  console.log("Project created at " + destination);
  console.log("Edit " + path.join(destination, "brief.json") + " after adding screens to " + path.join(destination, defaultAssetDirectory));
}

async function loadBrief(file: string, optional: boolean, implicitProject?: string) {
  let content: string;
  try {
    if (implicitProject && (!(await lstat(file)).isFile() || !isWithin(implicitProject, await realpath(file)))) {
      throw new Error("Implicit project brief.json must be a regular file inside the project without links");
    }
    content = await readFile(file, "utf8");
  } catch (error) {
    if (isMissing(error) && optional) return null;
    if (isMissing(error)) throw new Error("Brief missing at " + file + ". Use factory init for a new project or pass --brief.");
    throw error;
  }
  try {
    return parseBrief(JSON.parse(content.replace(/^\uFEFF/, "")));
  } catch (error) {
    throw new Error(file + "\n" + (error as Error).message);
  }
}

async function resolveEvidenceDirectory(project: string, output: string): Promise<string> {
  const absolute = path.resolve(output);
  if (isWithin(project, absolute)) throw new Error("Reports must be written outside the input project. Choose a different --out folder.");
  let ancestor = absolute;
  for (;;) {
    try {
      await lstat(ancestor);
      break;
    } catch (error) {
      if (!isMissing(error)) throw error;
      ancestor = path.dirname(ancestor);
    }
  }
  const destination = path.join(await realpath(ancestor), path.relative(ancestor, absolute));
  if (isWithin(project, destination)) throw new Error("Reports must be written outside the input project. This path resolves inside it.");
  await mkdir(destination, { recursive: true });
  return destination;
}

async function publish(directory: string, name: string, value: unknown) {
  const text = json(value);
  const filename = path.join(directory, name + "-" + sha256(text) + ".json");
  const scratch = await mkdtemp(path.join(directory, ".report-"));
  const file = path.join(scratch, "report.json");
  let cleanupError: unknown;
  try {
    await writeFile(file, text, { flag: "wx" });
    try {
      await link(file, filename);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" ||
          !(await lstat(filename)).isFile() || await readFile(filename, "utf8") !== text) throw error;
    }
  } finally {
    try { await unlink(file); } catch (error) { if (!isMissing(error)) cleanupError = error; }
    try { await rmdir(scratch); } catch (error) { cleanupError ??= error; }
  }
  if (cleanupError !== undefined) throw cleanupError;
  console.log((name === "manifest" ? "Manifest" : "Plan") + ": " + filename);
}

export async function runFactory([command, ...args]: string[]) {
  if (command === undefined || command === "--help" || (args.length === 1 && args[0] === "--help")) {
    console.log(usage);
    return;
  }
  if (command === "init") {
    const { values } = parseArgs({ args, options: { name: { type: "string" }, template: { type: "string" }, parent: { type: "string" } } });
    if (!values.name || (values.template ?? "mobile-app") !== "mobile-app") throw new Error(usage);
    await createProject(values.name, values.parent);
    return;
  }
  if (command === "scan") {
    const { values } = parseArgs({
      args, options: {
        project: { type: "string" }, brief: { type: "string" }, "assets-dir": { type: "string" }, out: { type: "string" },
      },
    });
    if (!values.project || (values["assets-dir"] !== undefined && values.brief !== undefined)) throw new Error(usage);

    const project = await realpath(values.project);
    if (!(await lstat(project)).isDirectory()) throw new Error("--project must be a directory");

    const brief = values["assets-dir"] === undefined
      ? await loadBrief(path.resolve(values.brief ?? path.join(project, "brief.json")), values.brief === undefined, values.brief === undefined ? project : undefined)
      : null;

    const assetDirectory = (values["assets-dir"] ?? brief?.brief.assets.directory ?? defaultAssetDirectory).replaceAll("\\", "/");
    if (!isPortablePath(assetDirectory)) throw new Error("Asset directory must be a portable project-relative path.");

    const output = await resolveEvidenceDirectory(project, values.out ?? path.join(root, "out", "factory", sha256(project).slice(0, 16)));
    const manifest = await scanProject(project, assetDirectory, output);
    await publish(output, "manifest", manifest);

    const errors = manifest.diagnostics.filter((item) => item.severity === "error");
    console.log("Scanned " + manifest.assets.length + " readable assets, " + errors.length + " errors and " +
      (manifest.diagnostics.length - errors.length) + " warnings. Licensing and privacy are unverified.");
    for (const issue of errors) console.error(issue.code + " " + issue.path + ": " + issue.message);

    if (errors.length) process.exitCode = 1;
    return;
  }
  if (command === "validate") {
    const { values } = parseArgs({
      args, options: {
        project: { type: "string" }, brief: { type: "string" }, out: { type: "string" },
      },
    });
    if (!values.project) throw new Error(usage);

    const project = await realpath(values.project);
    if (!(await lstat(project)).isDirectory()) throw new Error("--project must be a directory");

    const brief = await loadBrief(path.resolve(values.brief ?? path.join(project, "brief.json")), false, project);
    if (!brief) throw new Error("Brief resolution failed unexpectedly");
    const assetDirectory = (brief.brief.assets.directory ?? defaultAssetDirectory).replaceAll("\\", "/");
    if (!isPortablePath(assetDirectory)) throw new Error("Asset directory must be a portable project-relative path.");

    const output = await resolveEvidenceDirectory(project, values.out ?? path.join(root, "out", "factory", sha256(project).slice(0, 16)));
    const manifest = await scanProject(project, assetDirectory, output);

    const plan = planProject(brief.brief, manifest.assets);

    const usedPaths = new Set<string>();
    for (const shot of plan.shots) {
      if (shot.asset?.path) usedPaths.add(shot.asset.path);
    }
    const relevantErrors = manifest.diagnostics.filter((item) =>
      item.severity === "error" && usedPaths.has(item.path)
    );
    if (relevantErrors.length) {
      console.log("Scanned " + manifest.assets.length + " readable assets, " + relevantErrors.length + " relevant errors and " +
        (manifest.diagnostics.length - relevantErrors.length) + " other issues. Licensing and privacy are unverified.");
      for (const issue of relevantErrors) console.error(issue.code + " " + issue.path + ": " + issue.message);
      throw new Error("Validation requires usable media for all referenced assets.");
    }

    await publish(output, "plan", {
      ...plan, sourceBriefVersion: brief.sourceVersion, manifestSha256: sha256(json(manifest)),
      clearance: { licensing: manifest.analysis.licensing, privacy: manifest.analysis.privacy },
    });
    console.log("Validated " + plan.shots.length + " shots and " + plan.totalFrames + " frames.");
    return;
  }
  throw new Error(usage);
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  runFactory(process.argv.slice(2)).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}