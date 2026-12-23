import { readdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

const outputDirectory = path.resolve('dist');
const relativeImport = /(\b(?:from|import)\s+)(['"])(\.{1,2}\/[^'"]+)\2/g;

function addExtensions(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      addExtensions(entryPath);
      continue;
    }

    if (!entry.isFile() || !/\.(?:js|d\.ts)$/.test(entry.name)) {
      continue;
    }

    const source = readFileSync(entryPath, 'utf8');
    const output = source.replace(relativeImport, (match, prefix, quote, specifier) => (
      /\.(?:js|mjs|cjs|json|ts|mts|cts|node)$/.test(specifier)
        ? match
        : `${prefix}${quote}${specifier}.js${quote}`
    ));

    if (output !== source) {
      writeFileSync(entryPath, output);
    }
  }
}

addExtensions(outputDirectory);
