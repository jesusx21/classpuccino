# Classpuccino

Classpuccino is a class-based test runner for Node.js projects.

## Install

```sh
npm install --save-dev classpuccino
```

## Configure and run

Create the default configuration, which looks for tests in `./tests`:

```sh
npx classpuccino init
```

Run the configured tests:

```sh
npx classpuccino run
```

You can also choose a different test path for one run:

```sh
npx classpuccino run --dir ./src
```

Classpuccino discovers `.test.js`, `.test.mjs`, `.test.cjs`, and TypeScript
test files. TypeScript tests require a Node.js runtime with built-in type
stripping enabled or a TypeScript loader configured for the process.
Test files must export classes whose names end in `Test`. Each test method
must start with `test`; `setUp` and `tearDown` run before and after each test
method.

```js
import { TestCase } from 'classpuccino';

export class GreetingTest extends TestCase {
  setUp() {}

  tearDown() {}

  testGreeting() {
    this.assertThat('hello').isEqual('hello');
  }
}
```

When a test fails or errors, the command exits with status code `1`.

## Use as a library

`TestCase`, `TestRunner`, `AssertionError`, and the `TestRunSummary` type are
exported from the package entry point.

```js
import { TestCase } from 'classpuccino';
```
