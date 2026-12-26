/**
 * Guards the part of the node that saved workflows depend on.
 *
 * `__fixtures__/node-contract.<node>.v<version>.json` records, per node version, every operation
 * with its parameters, their types, defaults and option values. There is one file for the node
 * and one for the AI tool variant that n8n derives from it.
 *
 * - A change that would break saved workflows (a removed or renamed operation or parameter, a
 *   changed type or default, a removed option value) fails "keeps everything that saved
 *   workflows rely on". Do not edit the fixture to make it pass: add a node version instead,
 *   see `nodes/Imap/utils/NodeVersions.ts`.
 * - A compatible addition fails "matches the recorded contract" until the fixture is updated:
 *
 *       UPDATE_NODE_CONTRACT=true npx jest --selectProjects UnitTests --testPathPatterns NodeContract
 *
 *   The update only writes compatible changes, so a fixture can grow but never lose anything.
 */
import * as fs from 'fs';
import * as path from 'path';
import { Imap } from '../../nodes/Imap/Imap.node';
import { NODE_VERSIONS } from '../../nodes/Imap/utils/NodeVersions';
import { describeNodeContract, findContractViolations, NodeContract } from '../TestUtils/NodeContract';

const FIXTURES_DIR = path.join(__dirname, '__fixtures__');
const UPDATE = process.env.UPDATE_NODE_CONTRACT === 'true';

const description = new Imap().description;

const variants = NODE_VERSIONS.flatMap((version) =>
  [false, true].map((asTool) => {
    const nodeName = asTool ? `${description.name}Tool` : description.name;
    return { title: `${nodeName} version ${version}`, version, asTool, file: `node-contract.${nodeName}.v${version}.json` };
  }),
);

function readFixture(file: string): NodeContract | undefined {
  const fixturePath = path.join(FIXTURES_DIR, file);
  return fs.existsSync(fixturePath) ? (JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as NodeContract) : undefined;
}

describe('node contract', () => {
  it('declares the versions that the contract is recorded for', () => {
    expect(description.version).toEqual(NODE_VERSIONS);
    expect(description.defaultVersion).toBe(NODE_VERSIONS[NODE_VERSIONS.length - 1]);
  });

  it('has no recorded contract of a version that the node no longer supports', () => {
    const expectedFiles = variants.map((variant) => variant.file).sort();
    const recordedFiles = fs.readdirSync(FIXTURES_DIR).filter((file) => file.startsWith('node-contract.')).sort();
    expect(recordedFiles).toEqual(expectedFiles);
  });

  describe.each(variants)('$title', ({ version, asTool, file }) => {
    const current = describeNodeContract(description, version, asTool);
    const recorded = readFixture(file);
    const violations = recorded ? findContractViolations(recorded, current) : [];

    if (UPDATE && violations.length === 0) {
      fs.writeFileSync(path.join(FIXTURES_DIR, file), JSON.stringify(current, null, 2) + '\n');
    }

    it('is recorded', () => {
      if (!readFixture(file)) {
        throw new Error(`${file} is missing. A new node version needs a recorded contract, see the top of this file.`);
      }
    });

    it('keeps everything that saved workflows rely on', () => {
      expect(violations).toEqual([]);
    });

    it('matches the recorded contract', () => {
      const recordedNow = readFixture(file);
      if (recordedNow) {
        expect(current).toEqual(recordedNow);
      }
    });
  });
});

describe('findContractViolations', () => {
  const contract = (): NodeContract =>
    JSON.parse(
      JSON.stringify({
        node: 'imap',
        version: 1,
        common: { resource: [{ type: 'options', default: 'email', values: ['email', 'mailbox'] }] },
        defaultOperations: { email: 'getEmailsList' },
        operations: {
          'email.deleteEmail': {
            emailUid: [{ type: 'string', default: '', required: true }],
            mode: [{ type: 'options', default: 'a', values: ['a', 'b'] }],
            filters: [{ type: 'collection', default: {}, fields: { subject: [{ type: 'string', default: '' }] } }],
          },
        },
      }),
    );

  it('accepts an identical contract', () => {
    expect(findContractViolations(contract(), contract())).toEqual([]);
  });

  it('accepts additions', () => {
    const current = contract();
    current.operations['email.getEmail'] = {};
    current.operations['email.deleteEmail'].maxEmailsPerCall = [{ type: 'number', default: 10 }];
    current.operations['email.deleteEmail'].mode[0].values!.push('c');
    current.operations['email.deleteEmail'].filters[0].fields!.from = [{ type: 'string', default: '' }];
    current.common.resource[0].values!.push('folder');
    expect(findContractViolations(contract(), current)).toEqual([]);
  });

  it.each<[string, (current: NodeContract) => void, RegExp]>([
    ['a removed operation', (current) => delete current.operations['email.deleteEmail'], /email\.deleteEmail: operation was removed or renamed/],
    ['a removed parameter', (current) => delete current.operations['email.deleteEmail'].emailUid, /emailUid: parameter was removed or renamed/],
    ['a changed type', (current) => (current.operations['email.deleteEmail'].emailUid[0].type = 'number'), /emailUid: definition changed/],
    ['a changed default', (current) => (current.operations['email.deleteEmail'].mode[0].default = 'b'), /mode: definition changed/],
    ['a removed option value', (current) => current.operations['email.deleteEmail'].mode[0].values!.pop(), /mode: definition changed/],
    ['a removed field of a collection', (current) => delete current.operations['email.deleteEmail'].filters[0].fields!.subject, /filters: definition changed/],
    ['a parameter that became required', (current) => (current.operations['email.deleteEmail'].mode[0].required = true), /mode: definition changed/],
    ['a new display condition', (current) => (current.operations['email.deleteEmail'].mode[0].shownWhen = { x: [1] }), /mode: definition changed/],
    ['a removed common parameter', (current) => delete current.common.resource, /common\.resource: parameter was removed or renamed/],
    ['a changed default operation', (current) => (current.defaultOperations.email = 'getEmail'), /email: default operation changed/],
  ])('reports %s', (_name, change, expected) => {
    const current = contract();
    change(current);
    const violations = findContractViolations(contract(), current);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatch(expected);
  });
});
