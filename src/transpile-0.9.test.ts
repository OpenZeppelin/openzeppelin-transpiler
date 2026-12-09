import _test, { TestFn } from 'ava';
import hre from 'hardhat';

import { getBuildInfo } from './test-utils/get-build-info';
import { OutputFile, transpile } from '.';
import { SolcOutput } from './solc/input-output';

const test = _test as TestFn<Context>;

interface Context {
  files: OutputFile[];
}

test.serial.before('compile', async t => {
  const buildInfo = await getBuildInfo('0.9');
  const solcInput = buildInfo.input;
  const solcOutput = buildInfo.output as SolcOutput;

  t.context.files = await transpile(solcInput, solcOutput, hre.config.paths, {
    solcVersion: buildInfo.solcVersion,
  });
});

for (const fileName of ['Solc09.sol', 'WithInit.sol']) {
  test(fileName, t => {
    const file = t.context.files.find(f => f.fileName === fileName);
    t.not(file, undefined, 'file not found');
    t.snapshot(file);
  });
}
