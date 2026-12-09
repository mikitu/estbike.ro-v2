const { writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { openapi } = require('../dist/core/openapi');

async function generate() {
  const { default: compile, astToString } = await import('openapi-typescript');
  const ast = await compile(openapi);
  await writeFile(join(__dirname, '../../../packages/contracts/api.d.ts'), astToString(ast));
}

generate().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
