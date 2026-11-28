#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { SHARD_COUNT } from './lib/collocations-core.mjs';
import { mergeAndBuild } from './merge-and-build-collocations.mjs';

const FINAL_ZIP_NAME = 'khangflash-collocations-final-push.zip';

export function packageFinalPush({
  repoRoot = process.cwd(),
  workDir = path.join(repoRoot, '.collocations-work'),
  outPath = path.join(repoRoot, FINAL_ZIP_NAME),
  bumpCacheVersion = '3'
} = {}) {
  const report = mergeAndBuild({
    repoRoot,
    workDir,
    bumpCacheVersion,
    requireReview: true,
    allowPartial: false
  });

  if (report.verifiedWith4BilingualCollocations !== report.eligibleVocabCards) {
    throw new Error(
      `Refusing to create ${FINAL_ZIP_NAME}: verified ${report.verifiedWith4BilingualCollocations}/${report.eligibleVocabCards}`
    );
  }

  const relFiles = [
    'flashcard-back.js',
    'flashcard-back.css',
    'flashcard-collocations-curated.txt',
    'scripts/lib/collocations-core.mjs',
    'scripts/audit-collocations.mjs',
    'scripts/generate-collocations-all.mjs',
    'scripts/merge-and-build-collocations.mjs',
    'scripts/package-final-push.mjs',
    'tests/collocations-pipeline.test.mjs'
  ];

  for (let i = 0; i < SHARD_COUNT; i++) {
    relFiles.push(`flashcard-collocations/${i}.json`);
  }

  const existingFiles = relFiles.filter(rel => fs.existsSync(path.join(repoRoot, rel)));
  const pyCode = [
    'import os, sys, zipfile, json',
    'repo_root, out_path = sys.argv[1], sys.argv[2]',
    'files = json.loads(sys.argv[3])',
    'with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zf:',
    '    for rel in files:',
    '        zf.write(os.path.join(repo_root, rel), rel)'
  ].join('\n');

  if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
  execFileSync('python3', ['-c', pyCode, repoRoot, outPath, JSON.stringify(existingFiles)], {
    stdio: 'pipe'
  });

  return { zipPath: outPath, fileCount: existingFiles.length, files: existingFiles, report };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const repoRoot = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
  try {
    const result = packageFinalPush({ repoRoot });
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
