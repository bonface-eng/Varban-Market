import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import ts from "typescript";

const sourceRoot = "src";
const extensions = new Set([".ts", ".tsx", ".js", ".jsx"]);
const ignoredDirectories = new Set(["node_modules", ".next", "dist", "build"]);
const files = [];

function collect(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) collect(join(directory, entry.name));
      continue;
    }
    if (entry.isFile() && extensions.has(extname(entry.name))) {
      files.push(join(directory, entry.name));
    }
  }
}

collect(sourceRoot);

const failures = [];
for (const file of files) {
  const content = readFileSync(file, "utf8");
  const scriptKind = extname(file) === ".tsx" ? ts.ScriptKind.TSX
    : extname(file) === ".jsx" ? ts.ScriptKind.JSX
    : extname(file) === ".js" ? ts.ScriptKind.JS
    : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, scriptKind);

  for (const diagnostic of source.parseDiagnostics) {
    const position = source.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
    failures.push(`${relative(".", file)}:${position.line + 1}:${position.character + 1} ${message}`);
  }

  if (/^(<<<<<<<|=======|>>>>>>>)(?: |$)/m.test(content)) {
    failures.push(`${relative(".", file)} contains unresolved merge-conflict markers`);
  }
}

if (failures.length) {
  for (const failure of failures) process.stderr.write(`✖ ${failure}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`Source syntax lint passed (${files.length} TypeScript/JavaScript files).\n`);
}
