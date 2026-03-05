#!/usr/bin/env node

import { Command } from 'commander';
import { publishCommand } from './commands/publish.js';

const program = new Command();

program
  .name('mdx-publisher')
  .description('CLI tool to publish MDX blogs to multiple platforms')
  .version('0.1.0');

// Add publish command
program.addCommand(publishCommand);

// Parse command line arguments
program.parse(process.argv);

// If no arguments, show help
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
