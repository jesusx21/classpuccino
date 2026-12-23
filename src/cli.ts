#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';

import getConfigSample from './config.sample';
import TestRunner from './testRunner';
import { ClasspuccinoNotInitialized } from './errors';
import { Config } from './types';

const configPath = path.resolve(process.cwd(), '.classpuccino.config.json');
const program = new Command();

program
  .name('classpuccino')
  .description('Run class-based tests');

program.command('init')
  .description('Create a default configuration file')
  .action(() => {
    writeFileSync(configPath, getConfigSample(), { flag: 'wx' });
    console.log(`Created ${configPath}`);
  });

program.command('run')
  .description('Run tests from the configured paths')
  .option('-d, --dir <path>', 'Use a test path instead of the configured paths')
  .action(async ({ dir }: { dir?: string }) => {
    const runner = new TestRunner(dir ? { paths: [dir] } : loadConfig());
    const summary = await runner.run();

    if (summary.failed > 0 || summary.errors > 0) {
      process.exitCode = 1;
    }
  });

function loadConfig(): Config {
  let file: string;

  try {
    file = readFileSync(configPath, 'utf8');
  } catch (error) {
    if (
      error instanceof Error
      && 'code' in error
      && error.code === 'ENOENT'
    ) {
      throw new ClasspuccinoNotInitialized();
    }

    throw error;
  }

  const config: unknown = JSON.parse(file);

  if (
    typeof config !== 'object'
    || config === null
    || !('paths' in config)
    || !Array.isArray(config.paths)
    || !config.paths.every((testPath) => typeof testPath === 'string')
  ) {
    throw new Error(`Invalid configuration in ${configPath}: "paths" must be an array of strings.`);
  }

  return { paths: config.paths };
}

program.parseAsync()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
