import chalk from 'chalk';
import ora, { Ora } from 'ora';

/**
 * CLI Logger utility
 *
 * Provides colored console output and spinner functionality
 */
export class Logger {
  private spinner: Ora | null = null;

  /**
   * Log informational message
   */
  info(message: string): void {
    console.log(chalk.blue('ℹ'), message);
  }

  /**
   * Log success message
   */
  success(message: string): void {
    console.log(chalk.green('✓'), message);
  }

  /**
   * Log warning message
   */
  warn(message: string): void {
    console.log(chalk.yellow('⚠'), message);
  }

  /**
   * Log error message
   */
  error(message: string): void {
    console.log(chalk.red('✗'), message);
  }

  /**
   * Log debug message (only in verbose mode)
   */
  debug(message: string, verbose: boolean = false): void {
    if (verbose) {
      console.log(chalk.gray('[DEBUG]'), message);
    }
  }

  /**
   * Start a spinner with message
   */
  startSpinner(message: string): void {
    this.spinner = ora(message).start();
  }

  /**
   * Update spinner text
   */
  updateSpinner(message: string): void {
    if (this.spinner) {
      this.spinner.text = message;
    }
  }

  /**
   * Stop spinner with success
   */
  succeedSpinner(message?: string): void {
    if (this.spinner) {
      this.spinner.succeed(message);
      this.spinner = null;
    }
  }

  /**
   * Stop spinner with failure
   */
  failSpinner(message?: string): void {
    if (this.spinner) {
      this.spinner.fail(message);
      this.spinner = null;
    }
  }

  /**
   * Stop spinner without status
   */
  stopSpinner(): void {
    if (this.spinner) {
      this.spinner.stop();
      this.spinner = null;
    }
  }

  /**
   * Print a blank line
   */
  newLine(): void {
    console.log();
  }

  /**
   * Print a divider
   */
  divider(): void {
    console.log(chalk.gray('─'.repeat(50)));
  }

  /**
   * Print formatted header
   */
  header(message: string): void {
    this.newLine();
    console.log(chalk.bold.cyan(message));
    this.divider();
  }

  /**
   * Print formatted list item
   */
  listItem(message: string, indent: number = 0): void {
    const indentation = '  '.repeat(indent);
    console.log(`${indentation}• ${message}`);
  }
}

// Export singleton instance
export const logger = new Logger();
