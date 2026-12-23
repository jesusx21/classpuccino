import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { TestCase, TestRunner } from 'classpuccino';

test('exports the public API and runs nested class-based tests', async () => {
  const testDirectory = mkdtempSync(path.join(os.tmpdir(), 'classpuccino-'));
  const nestedDirectory = path.join(testDirectory, 'nested');
  mkdirSync(nestedDirectory);
  globalThis.classpuccinoTestEvents = [];

  try {
    const testModulePath = path.join(nestedDirectory, 'sample.test.js');
    const testCaseUrl = pathToFileURL(path.resolve('dist/index.js')).href;
    writeFileSync(testModulePath, `
      import { TestCase } from ${JSON.stringify(testCaseUrl)};

      export class SampleTest extends TestCase {
        setUp() {
          globalThis.classpuccinoTestEvents.push('setUp');
        }

        tearDown() {
          globalThis.classpuccinoTestEvents.push('tearDown');
        }

        testPasses() {
          this.assertThat(1).isEqual(1);
        }

        testDateComparison() {
          this.assertThat(new Date('2026-12-22T01:00:00Z'))
            .isEqualDate(new Date('2026-12-22T22:00:00Z'));
        }

        testFails() {
          this.assertThat(1).isEqual(2);
        }
      }
    `);
    writeFileSync(path.join(nestedDirectory, 'typed.test.ts'), `
      import { TestCase } from ${JSON.stringify(testCaseUrl)};

      export class TypedTest extends TestCase {
        setUp(): void {}
        tearDown(): void {}

        testTypedAssertion(): void {
          this.assertThat(2).isEqual(2);
        }
      }
    `);

    const runner = new TestRunner({ paths: [testDirectory] });
    const summary = await runner.run();

    assert.deepEqual(summary, {
      total: 4,
      passed: 3,
      failed: 1,
      errors: 0,
    });
    assert.deepEqual(globalThis.classpuccinoTestEvents, [
      'setUp',
      'tearDown',
      'setUp',
      'tearDown',
      'setUp',
      'tearDown',
    ]);
    assert.equal(TestCase.name, 'TestCase');
  } finally {
    delete globalThis.classpuccinoTestEvents;
    rmSync(testDirectory, { recursive: true, force: true });
  }
});

test('CLI initializes a project and runs tests from an explicit path', () => {
  const projectDirectory = mkdtempSync(path.join(os.tmpdir(), 'classpuccino-cli-'));
  const cliPath = path.resolve('bin/classpuccino.js');

  try {
    const init = spawnSync(process.execPath, [cliPath, 'init'], {
      cwd: projectDirectory,
      encoding: 'utf8',
    });
    assert.equal(init.status, 0, init.stderr);

    const testDirectory = path.join(projectDirectory, 'custom-tests');
    mkdirSync(testDirectory);
    writeFileSync(path.join(testDirectory, 'cli.test.js'), `
      export class CliTest {
        testRuns() {}
      }
    `);

    const run = spawnSync(process.execPath, [cliPath, 'run', '--dir', testDirectory], {
      cwd: projectDirectory,
      encoding: 'utf8',
    });

    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Tests: 1, passed: 1, failed: 0, errors: 0/);

    const testCaseUrl = pathToFileURL(path.resolve('dist/index.js')).href;
    writeFileSync(path.join(testDirectory, 'cli.test.js'), `
      import { TestCase } from ${JSON.stringify(testCaseUrl)};

      export class CliTest extends TestCase {
        setUp() {}
        tearDown() {}
        testFails() {
          this.assertThat(1).isEqual(2);
        }
      }
    `);

    const failingRun = spawnSync(process.execPath, [cliPath, 'run', '--dir', testDirectory], {
      cwd: projectDirectory,
      encoding: 'utf8',
    });

    assert.equal(failingRun.status, 1);
    assert.match(failingRun.stdout, /failed: 1/);
  } finally {
    rmSync(projectDirectory, { recursive: true, force: true });
  }
});
