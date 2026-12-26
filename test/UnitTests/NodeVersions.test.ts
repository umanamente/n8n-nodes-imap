import { IExecuteFunctions, INodeParameters, INodeProperties, NodeHelpers } from 'n8n-workflow';
import {
  conditionalSinceVersion,
  getIntroducingVersion,
  getVersionedBehaviour,
  getVersionedDefault,
  getVersionedParameter,
  LATEST_NODE_VERSION,
  NODE_VERSIONS,
  sinceVersion,
  sinceVersionOrAsTool,
  VERSIONED_DEFAULTS,
  versionedParameter,
  VersionedParameterName,
} from '../../nodes/Imap/utils/NodeVersions';

const parameterNames = Object.keys(VERSIONED_DEFAULTS) as VersionedParameterName[];

function isShown(parameter: INodeProperties, typeVersion: number, values: INodeParameters = {}, asTool = false): boolean {
  return NodeHelpers.displayParameter(values, parameter, { typeVersion }, {
    name: asTool ? 'imapTool' : 'imap',
  } as never);
}

function contextFor(typeVersion: number | undefined, value?: unknown): IExecuteFunctions {
  return {
    getNode: () => ({ typeVersion }),
    getNodeParameter: (_name: string, _itemIndex: number, fallback?: unknown) => (value === undefined ? fallback : value),
  } as unknown as IExecuteFunctions;
}

describe('NodeVersions', () => {
  it('lists the node versions in ascending order, starting with version 1', () => {
    expect(NODE_VERSIONS[0]).toBe(1);
    expect([...NODE_VERSIONS].sort((a, b) => a - b)).toEqual(NODE_VERSIONS);
    expect(new Set(NODE_VERSIONS).size).toBe(NODE_VERSIONS.length);
    expect(LATEST_NODE_VERSION).toBe(Math.max(...NODE_VERSIONS));
  });

  describe.each(parameterNames)('versioned default of "%s"', (name) => {
    const entries = VERSIONED_DEFAULTS[name];

    it('starts with the behaviour of version 1 and changes only in known versions', () => {
      expect(entries[0].since).toBe(NODE_VERSIONS[0]);
      for (const entry of entries) {
        expect(NODE_VERSIONS).toContain(entry.since);
      }
      const sinceValues = entries.map((entry) => entry.since);
      expect([...sinceValues].sort((a, b) => a - b)).toEqual(sinceValues);
      expect(new Set(sinceValues).size).toBe(sinceValues.length);
    });

    it('gives every node version the value that was current when it was released', () => {
      expect(getVersionedDefault(name, NODE_VERSIONS[0])).toBe(entries[0].value);
      expect(getVersionedDefault(name, undefined)).toBe(entries[0].value);
      for (const entry of entries) {
        expect(getVersionedDefault(name, entry.since)).toBe(entry.value);
      }
      // a version that is not in the table yet keeps the latest value
      expect(getVersionedDefault(name, LATEST_NODE_VERSION + 1)).toBe(entries[entries.length - 1].value);
    });

    it('is shown from the version that changed the default and starts with the latest default', () => {
      const parameter = versionedParameter(name, { displayName: 'Test', type: 'options', options: [] });
      expect(parameter.name).toBe(name);
      expect(parameter.default).toBe(getVersionedDefault(name, LATEST_NODE_VERSION));
      for (const version of NODE_VERSIONS) {
        expect(isShown(parameter, version)).toBe(version >= getIntroducingVersion(name));
      }
    });

    it('falls back to the default of the node version when the node does not have the parameter', () => {
      for (const version of NODE_VERSIONS) {
        expect(getVersionedParameter(contextFor(version), name, 0)).toBe(getVersionedDefault(name, version));
        expect(getVersionedParameter(contextFor(version, ''), name, 0)).toBe(getVersionedDefault(name, version));
        expect(getVersionedParameter(contextFor(version, null), name, 0)).toBe(getVersionedDefault(name, version));
      }
      expect(getVersionedParameter(contextFor(undefined), name, 0)).toBe(entries[0].value);
    });

    it('uses the value of the node when it has one', () => {
      expect(getVersionedParameter(contextFor(LATEST_NODE_VERSION, 'chosenByAuthor'), name, 0)).toBe('chosenByAuthor');
    });

    it('can be read as a behaviour that depends on the node version only', () => {
      for (const version of NODE_VERSIONS) {
        expect(getVersionedBehaviour(contextFor(version, 'ignored'), name)).toBe(getVersionedDefault(name, version));
      }
      expect(getVersionedBehaviour(contextFor(undefined), name)).toBe(entries[0].value);
    });
  });

  describe('display helpers', () => {
    const base: INodeProperties = {
      displayName: 'Test',
      name: 'test',
      type: 'string',
      default: '',
      displayOptions: { show: { mode: ['a'] } },
    };

    it('sinceVersion() hides parameters from older nodes and keeps their own conditions', () => {
      const [parameter] = sinceVersion(1.1, [base]);
      expect(isShown(parameter, 1, { mode: 'a' })).toBe(false);
      expect(isShown(parameter, 1.1, { mode: 'a' })).toBe(true);
      expect(isShown(parameter, 1.1, { mode: 'b' })).toBe(false);
      // the definition that was passed in is not modified
      expect(base.displayOptions).toEqual({ show: { mode: ['a'] } });
    });

    it('conditionalSinceVersion() keeps parameters unconditional for older nodes', () => {
      const definitions = conditionalSinceVersion(1.1, { output: ['raw'] }, [{ ...base, displayOptions: undefined }]);
      expect(definitions).toHaveLength(2);
      const shown = (version: number, values: INodeParameters) =>
        definitions.filter((definition) => isShown(definition, version, values)).length;
      expect(shown(1, {})).toBe(1);
      expect(shown(1, { output: 'simplified' })).toBe(1);
      expect(shown(1.1, { output: 'raw' })).toBe(1);
      expect(shown(1.1, { output: 'simplified' })).toBe(0);
    });

    it('sinceVersionOrAsTool() shows parameters on older nodes only when they are AI tools', () => {
      const definitions = sinceVersionOrAsTool(1.1, [{ ...base, displayOptions: undefined }]);
      const shown = (version: number, asTool: boolean) =>
        definitions.filter((definition) => isShown(definition, version, {}, asTool)).length;
      expect(shown(1, false)).toBe(0);
      expect(shown(1, true)).toBe(1);
      expect(shown(1.1, false)).toBe(1);
      expect(shown(1.1, true)).toBe(1);
    });

    it('sinceVersionOrAsTool() keeps the conditions of the parameter itself', () => {
      const definitions = sinceVersionOrAsTool(1.1, [base]);
      const shown = (version: number, asTool: boolean, mode: string) =>
        definitions.filter((definition) => isShown(definition, version, { mode }, asTool)).length;
      expect(shown(1, false, 'a')).toBe(0);
      expect(shown(1, true, 'a')).toBe(1);
      expect(shown(1, true, 'b')).toBe(0);
      expect(shown(1.1, false, 'a')).toBe(1);
      expect(shown(1.1, false, 'b')).toBe(0);
      expect(shown(1.1, true, 'a')).toBe(1);
      expect(shown(1.1, true, 'b')).toBe(0);
      // the definition that was passed in is not modified
      expect(base.displayOptions).toEqual({ show: { mode: ['a'] } });
    });
  });
});
