#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Validate that no files import from old paths during transition
const FORBIDDEN_PATTERNS = [
  /from ['"]@\/components['"]/,
  /from ['"]@\/context['"]/,
  /from ['"]@\/data['"]/,
  /from ['"]@\/lib['"]/,
];

const SRC_DIR = path.join(__dirname, '..', 'src');

function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const violations = [];

  lines.forEach((line, index) => {
    FORBIDDEN_PATTERNS.forEach(pattern => {
      if (pattern.test(line)) {
        violations.push({
          file: filePath,
          line: index + 1,
          content: line.trim(),
        });
      }
    });
  });

  return violations;
}

function scanDirectory(dir) {
  const violations = [];
  const items = fs.readdirSync(dir);

  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory() && !item.includes('node_modules')) {
      violations.push(...scanDirectory(fullPath));
    } else if (stat.isFile() && (item.endsWith('.ts') || item.endsWith('.tsx'))) {
      violations.push(...scanFile(fullPath));
    }
  }

  return violations;
}

const violations = scanDirectory(SRC_DIR);

if (violations.length > 0) {
  console.error('❌ Import violations found:');
  violations.forEach(v => {
    console.error(`  ${v.file}:${v.line} - ${v.content}`);
  });
  process.exit(1);
} else {
  console.log('✅ No import violations found');
  process.exit(0);
}
