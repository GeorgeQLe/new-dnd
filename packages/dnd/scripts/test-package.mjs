// Run via npm run test:package. Use the workspace's existing React and TypeScript
// versions while resolving kanban-dnd itself from the packed files.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const dir = mkdtempSync(join(process.cwd(), ".package-test-"));
const npm = (...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
  stdio: "inherit",
});

try {
  npm("pack", "--silent", "--pack-destination", dir);
  const files = readdirSync(dir).filter(name => name.endsWith(".tgz"));
  assert.equal(files.length, 1);
  writeFileSync(join(dir, "package.json"), '{"private":true}');
  npm("install", "--prefix", dir, "--workspaces=false", "--offline", "--ignore-scripts",
    "--no-package-lock", "--legacy-peer-deps", "--no-audit", "--no-fund", join(dir, files[0]));

  const options = {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    target: ts.ScriptTarget.ES2022,
    strict: true,
    noEmit: true,
  };
  const sources = [];
  for (const [mode, suffix, declaration] of [
    [ts.ModuleKind.ESNext, "mts", "index.d.mts"],
    [ts.ModuleKind.CommonJS, "cts", "index.d.ts"],
  ]) {
    const file = join(dir, "consumer." + suffix);
    const code = `import { DndProvider, useSortable } from "kanban-dnd";
if (typeof DndProvider !== "function" || typeof useSortable !== "function") throw Error("missing export");
`;
    writeFileSync(file, code);
    sources.push(file);
    const result = ts.resolveModuleName("kanban-dnd", file, options, ts.sys, undefined, undefined, mode);
    assert.equal(result.resolvedModule?.resolvedFileName.replaceAll("\\", "/"),
      join(dir, "node_modules", "kanban-dnd", "dist", declaration).replaceAll("\\", "/"));
    const runtime = ts.transpileModule(code, { fileName: file, compilerOptions: options }).outputText;
    execFileSync(process.execPath, ["--input-type", suffix === "mts" ? "module" : "commonjs", "-e", runtime],
      { cwd: dir, stdio: "inherit" });
  }
  const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram(sources, options));
  if (diagnostics.length) throw new Error(ts.formatDiagnostics(diagnostics, {
    getCanonicalFileName: name => name,
    getCurrentDirectory: () => dir,
    getNewLine: () => "\n",
  }));
  console.log("Packed ESM and CommonJS consumers passed.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
