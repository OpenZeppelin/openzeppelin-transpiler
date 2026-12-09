import path from 'path';
import { satisfies } from 'compare-versions';
import { Transform } from './transform';
import { formatLines, Line } from './transformations/utils/format-lines';
import { findAll } from 'solidity-ast/utils';
import { getConstructor } from './solc/ast-utils';
import { renameContract, renamePath } from './rename';
import { relativePath } from './utils/relative-path';
import { hasConstructorOverride } from './utils/upgrades-overrides';

export function generateWithInit(
  transform: Transform,
  destPath: string,
  solcVersion = '0.6.0',
): string {
  // Lower bound: the major.minor of the compiler that built the sources (at least 0.6).
  const pragmaVersion = satisfies(solcVersion, '<0.6')
    ? '0.6'
    : solcVersion.split('.').slice(0, 2).join('.');
  const res: Line[] = [
    `// SPDX-License-Identifier: UNLICENSED`,
    `pragma solidity >=${pragmaVersion} <0.10;`,
    // ABI coder v2 is the default since 0.8.0, and solc 0.9 removed the experimental pragma.
    ...(satisfies(solcVersion, '<0.8') ? [`pragma experimental ABIEncoderV2;`] : []),
    ``,
  ];

  for (const sourceUnit of transform.asts()) {
    for (const contract of findAll('ContractDefinition', sourceUnit)) {
      if (contract.contractKind !== 'contract' || !contract.fullyImplemented) {
        continue;
      }

      const constructorNode = getConstructor(contract);

      let argNames = '';
      if (constructorNode) {
        argNames = constructorNode.parameters.parameters.map(p => p.name).join(', ');
      }

      let argsList = '';

      if (constructorNode) {
        const source = transform.read(constructorNode);
        const argsMatch = source.match(/\((.*?)\)/s);
        if (argsMatch === null) {
          throw new Error(`Could not find constructor arguments for ${contract.name}`);
        }
        [, argsList] = argsMatch;
      }

      const renamedContract = renameContract(contract.name);

      let parents: string[] = [];
      let statements: string[] = [];
      if (hasConstructorOverride(contract)) {
        parents = [`${renameContract(contract.name)}(${argNames})`];
      } else {
        statements = [`__${contract.name}_init(${argNames});`];
      }

      res.push(
        `import "${relativePath(path.dirname(destPath), renamePath(sourceUnit.absolutePath))}";`,
        ``,
        `contract ${renamedContract}WithInit is ${renamedContract} {`,
        [
          [
            `constructor(${argsList})`,
            ...parents,
            ...(satisfies(pragmaVersion, '>=0.7') ? [] : [`public`]),
            `payable initializer {`,
          ].join(' '),
          statements,
          `}`,
        ],
        `}`,
      );
    }
  }

  return formatLines(0, res);
}
