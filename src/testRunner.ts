import { readdirSync, statSync } from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

import { AssertionError } from './errors';
import { Config } from './types';

export type TestRunSummary = {
  total: number;
  passed: number;
  failed: number;
  errors: number;
};

type TestClass = new () => object;
type TestHook = () => void | Promise<void>;

export default class TestRunner {
  private config: Config;

  constructor(config: Config) {
    this.config = config;
  }

  async run(): Promise<TestRunSummary> {
    const testFiles = this.config.paths
      .flatMap((testPath) => this.getTestFilesPath(path.resolve(process.cwd(), testPath)))
      .sort();

    if (testFiles.length === 0) {
      throw new Error('No test files found in the configured paths.');
    }

    const summary: TestRunSummary = {
      total: 0,
      passed: 0,
      failed: 0,
      errors: 0,
    };

    for (const testFile of testFiles) {
      const testModule = await import(pathToFileURL(testFile).href);

      for (const exportedValue of Object.values(testModule) as unknown[]) {
        if (typeof exportedValue !== 'function') {
          continue;
        }

        const testClass = exportedValue as TestClass;
        const testClassName = testClass.name;

        if (!testClassName.endsWith('Test') || !testClass.prototype) {
          continue;
        }

        const test = new testClass();
        const testMethods = Object.getOwnPropertyNames(testClass.prototype)
          .filter((name) => name.startsWith('test'));

        for (const methodName of testMethods) {
          summary.total += 1;

          try {
            await this.runTest(test, methodName);
            summary.passed += 1;
            console.log(`${testClassName}.${methodName} ... ok`);
          } catch (error) {
            if (error instanceof AssertionError) {
              summary.failed += 1;
              console.error(`${testClassName}.${methodName} ... failed`);
            } else {
              summary.errors += 1;
              console.error(`${testClassName}.${methodName} ... error`);
            }

            console.error(error);
          }
        }
      }
    }

    console.info(
      `Tests: ${summary.total}, passed: ${summary.passed}, `
        + `failed: ${summary.failed}, errors: ${summary.errors}`
    );

    return summary;
  }

  private async runTest(test: object, methodName: string): Promise<void> {
    const instance = test as Record<string, unknown>;
    const setUp = instance.setUp as TestHook | undefined;
    const tearDown = instance.tearDown as TestHook | undefined;
    const testMethod = instance[methodName];

    let testError: unknown;
    let testFailed = false;

    try {
      await setUp?.call(test);

      if (typeof testMethod !== 'function') {
        throw new Error(`Test method "${methodName}" is not a function.`);
      }

      await testMethod.call(test);
    } catch (error) {
      testError = error;
      testFailed = true;
    }

    try {
      await tearDown?.call(test);
    } catch (error) {
      if (testFailed) {
        throw new AggregateError([testError, error], 'Test and tearDown both failed.');
      }

      throw error;
    }

    if (testFailed) {
      throw testError;
    }
  }

  private getTestFilesPath(testPath: string): string[] {
    const pathInfo = statSync(testPath);

    if (pathInfo.isFile()) {
      return this.isTestFile(testPath) ? [testPath] : [];
    }

    if (!pathInfo.isDirectory()) {
      return [];
    }

    return readdirSync(testPath, { withFileTypes: true })
      .flatMap((entry) => {
        const entryPath = path.join(testPath, entry.name);

        if (entry.isFile()) {
          return this.isTestFile(entryPath) ? [entryPath] : [];
        }

        return entry.isDirectory() ? this.getTestFilesPath(entryPath) : [];
      });
  }

  private isTestFile(filePath: string): boolean {
    return /\.test\.(?:js|mjs|cjs|ts|mts|cts)$/.test(filePath);
  }
}
