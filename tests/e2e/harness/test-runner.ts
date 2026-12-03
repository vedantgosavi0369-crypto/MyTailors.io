/**
 * tests/e2e/harness/test-runner.ts
 * Standalone assertion engine, test registry, and ANSI per-tier reporter.
 */

export interface TestResult {
  id: string;
  name: string;
  passed: boolean;
  error?: Error;
  durationMs: number;
}

export interface SuiteSummary {
  suiteName: string;
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: TestResult[];
}

type TestFn = () => void | Promise<void>;

interface TestCase {
  id: string;
  name: string;
  fn: TestFn;
}

export class TestSuite {
  private tests: TestCase[] = [];
  public name: string;

  constructor(name: string) {
    this.name = name;
  }

  test(id: string, name: string, fn: TestFn): void {
    this.tests.push({ id, name, fn });
  }

  async run(verbose: boolean = false): Promise<SuiteSummary> {
    const startTime = Date.now();
    const results: TestResult[] = [];
    let passed = 0;
    let failed = 0;

    console.log(`\n============================================================`);
    console.log(`  RUNNING SUITE: ${this.name} (${this.tests.length} tests)`);
    console.log(`============================================================`);

    for (const t of this.tests) {
      const testStart = Date.now();
      try {
        await t.fn();
        const durationMs = Date.now() - testStart;
        results.push({ id: t.id, name: t.name, passed: true, durationMs });
        passed++;
        if (verbose) {
          console.log(`  \x1b[32m✓\x1b[0m [${t.id}] ${t.name} (${durationMs}ms)`);
        }
      } catch (err: any) {
        const durationMs = Date.now() - testStart;
        const error = err instanceof Error ? err : new Error(String(err));
        results.push({ id: t.id, name: t.name, passed: false, error, durationMs });
        failed++;
        console.error(`  \x1b[31m✗\x1b[0m [${t.id}] ${t.name} (${durationMs}ms)`);
        console.error(`    \x1b[31mError:\x1b[0m ${error.message}`);
        if (error.stack) {
          const stackLine = error.stack.split('\n')[1] || '';
          console.error(`    \x1b[90m${stackLine.trim()}\x1b[0m`);
        }
      }
    }

    const durationMs = Date.now() - startTime;
    console.log(`------------------------------------------------------------`);
    if (failed === 0) {
      console.log(`  \x1b[32m✔ SUITE PASSED:\x1b[0m ${passed}/${this.tests.length} tests passing (${(durationMs / 1000).toFixed(2)}s)`);
    } else {
      console.log(`  \x1b[31m✘ SUITE FAILED:\x1b[0m ${passed} passed, ${failed} failed (${(durationMs / 1000).toFixed(2)}s)`);
    }
    console.log(`============================================================\n`);

    return {
      suiteName: this.name,
      total: this.tests.length,
      passed,
      failed,
      durationMs,
      results,
    };
  }
}

/**
 * Custom Assertion Engine with Expect API
 */
class Expectation<T = any> {
  private actual: T;
  private isNot: boolean;

  constructor(actual: T, isNot = false) {
    this.actual = actual;
    this.isNot = isNot;
  }

  get not(): Expectation<T> {
    return new Expectation(this.actual, !this.isNot);
  }

  toBe(expected: any): void {
    const pass = Object.is(this.actual, expected);
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${JSON.stringify(this.actual)} ${this.isNot ? 'not ' : ''}to be ${JSON.stringify(expected)}`);
    }
  }

  toEqual(expected: any): void {
    const actStr = JSON.stringify(this.actual);
    const expStr = JSON.stringify(expected);
    const pass = actStr === expStr;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${actStr} ${this.isNot ? 'not ' : ''}to equal ${expStr}`);
    }
  }

  toBeTruthy(): void {
    const pass = Boolean(this.actual);
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${JSON.stringify(this.actual)} ${this.isNot ? 'not ' : ''}to be truthy`);
    }
  }

  toBeFalsy(): void {
    const pass = !this.actual;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${JSON.stringify(this.actual)} ${this.isNot ? 'not ' : ''}to be falsy`);
    }
  }

  toBeNull(): void {
    const pass = this.actual === null;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${JSON.stringify(this.actual)} ${this.isNot ? 'not ' : ''}to be null`);
    }
  }

  toBeUndefined(): void {
    const pass = this.actual === undefined;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${JSON.stringify(this.actual)} ${this.isNot ? 'not ' : ''}to be undefined`);
    }
  }

  toBeDefined(): void {
    const pass = this.actual !== undefined;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected value ${this.isNot ? 'to be undefined' : 'to be defined'}`);
    }
  }

  toContain(item: any): void {
    let pass = false;
    if (typeof this.actual === 'string') {
      pass = this.actual.includes(String(item));
    } else if (Array.isArray(this.actual)) {
      pass = (this.actual as any[]).some((el) => {
        if (typeof el === 'object' && el !== null) {
          return JSON.stringify(el) === JSON.stringify(item);
        }
        return el === item;
      });
    }
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${JSON.stringify(this.actual)} ${this.isNot ? 'not ' : ''}to contain ${JSON.stringify(item)}`);
    }
  }

  toBeGreaterThan(expected: number): void {
    const pass = (this.actual as unknown as number) > expected;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${this.actual} ${this.isNot ? 'not ' : ''}to be greater than ${expected}`);
    }
  }

  toBeGreaterThanOrEqual(expected: number): void {
    const pass = (this.actual as unknown as number) >= expected;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${this.actual} ${this.isNot ? 'not ' : ''}to be >= ${expected}`);
    }
  }

  toBeLessThan(expected: number): void {
    const pass = (this.actual as unknown as number) < expected;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${this.actual} ${this.isNot ? 'not ' : ''}to be less than ${expected}`);
    }
  }

  toBeLessThanOrEqual(expected: number): void {
    const pass = (this.actual as unknown as number) <= expected;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${this.actual} ${this.isNot ? 'not ' : ''}to be <= ${expected}`);
    }
  }

  toBeCloseTo(expected: number, delta: number = 0.1): void {
    const diff = Math.abs((this.actual as unknown as number) - expected);
    const pass = diff <= delta;
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected ${this.actual} ${this.isNot ? 'not ' : ''}to be close to ${expected} (within ${delta}), diff: ${diff}`);
    }
  }

  toMatch(pattern: RegExp | string): void {
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    const pass = regex.test(String(this.actual));
    if (this.isNot ? pass : !pass) {
      throw new Error(`Expected "${this.actual}" ${this.isNot ? 'not ' : ''}to match ${pattern}`);
    }
  }

  toThrow(expectedMessage?: string | RegExp): void {
    if (typeof this.actual !== 'function') {
      throw new Error(`Expected actual value to be a function, but got ${typeof this.actual}`);
    }

    let threw = false;
    let error: any;
    try {
      (this.actual as any)();
    } catch (e) {
      threw = true;
      error = e;
    }

    if (this.isNot) {
      if (threw) {
        throw new Error(`Expected function not to throw, but it threw: ${error?.message || error}`);
      }
    } else {
      if (!threw) {
        throw new Error(`Expected function to throw, but it returned without throwing`);
      }
      if (expectedMessage) {
        const msg = error instanceof Error ? error.message : String(error);
        if (typeof expectedMessage === 'string' && !msg.includes(expectedMessage)) {
          throw new Error(`Expected error message "${msg}" to contain "${expectedMessage}"`);
        } else if (expectedMessage instanceof RegExp && !expectedMessage.test(msg)) {
          throw new Error(`Expected error message "${msg}" to match ${expectedMessage}`);
        }
      }
    }
  }
}

export function expect<T = any>(actual: T): Expectation<T> {
  return new Expectation(actual);
}
