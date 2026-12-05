#!/usr/bin/env node
import { buildDir } from './build.mjs';
import { reportDirs } from './reports.mjs';

let failed = 0;
for (const dir of reportDirs()) {
  try {
    buildDir(dir);
    console.log(`생성: ${dir}`);
  } catch (e) {
    failed++;
    console.error(e.message);
  }
}
if (failed) process.exitCode = 1;
