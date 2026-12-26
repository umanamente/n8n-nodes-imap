import { IDisplayOptions, IExecuteFunctions, INodeProperties } from 'n8n-workflow';

/**
 * Node versions and the defaults that changed between them.
 *
 * A saved workflow keeps the node version it was created with, so the behaviour of an existing
 * version must never change. To change behaviour without breaking saved workflows:
 *
 * 1. Make the behaviour selectable with a parameter, or with a new value of an existing one.
 * 2. Add the parameter to `VERSIONED_DEFAULTS`: the old behaviour for the existing versions and
 *    the new behaviour from the new version on.
 * 3. Add the new version to `NODE_VERSIONS`.
 * 4. Declare the parameter with `versionedParameter()`, so that older nodes do not show it, and
 *    read it with `getVersionedParameter()`, which falls back to the default of the node's version.
 *    A behaviour that needs no setting has no parameter: read it with `getVersionedBehaviour()`.
 * 5. Add a contract fixture for the new version (see `test/UnitTests/NodeContract.test.ts`).
 *
 * Operation code never compares version numbers. This file is the only place that does.
 */
export const NODE_VERSIONS = [1, 1.1];

export const LATEST_NODE_VERSION = NODE_VERSIONS[NODE_VERSIONS.length - 1];

interface VersionedDefault {
  /** First node version that uses this value. */
  since: number;
  value: string;
}

/**
 * The first entry of each parameter is the behaviour of version 1. Nodes of the versions before
 * the second entry do not show the parameter and always use the first value.
 */
export const VERSIONED_DEFAULTS = {
  /** How Email UID is checked by operations that change emails. See `EmailUidSelection.ts`. */
  uidInputMode: [
    { since: 1, value: 'unrestricted' },
    { since: 1.1, value: 'uidList' },
  ],
  /** Output format of Email → Get Many. See `SimplifiedEmail.ts`. */
  output: [
    { since: 1, value: 'raw' },
    { since: 1.1, value: 'simplified' },
  ],
  /** Which emails Email → Get Many returns when more emails match than Limit allows. */
  emailOrder: [
    { since: 1, value: 'oldestFirst' },
    { since: 1.1, value: 'newestFirst' },
  ],
  /**
   * What a search does with a Since or Before value that is not a date. Version 1 leaves the
   * filter out without a word, so the search returns emails of any date. Not a parameter.
   */
  invalidSearchDate: [
    { since: 1, value: 'ignore' },
    { since: 1.1, value: 'reject' },
  ],
  /**
   * What a search does with a text filter that is empty. In version 1 the search fails when the
   * node has no other filter. Not a parameter.
   */
  emptySearchFilter: [
    { since: 1, value: 'search' },
    { since: 1.1, value: 'ignore' },
  ],
} satisfies Record<string, [VersionedDefault, VersionedDefault, ...VersionedDefault[]]>;

export type VersionedParameterName = keyof typeof VERSIONED_DEFAULTS;

/** Default of a versioned parameter for a node version. A missing version means version 1. */
export function getVersionedDefault(name: VersionedParameterName, typeVersion?: number): string {
  const version = typeVersion ?? NODE_VERSIONS[0];
  let value: string = VERSIONED_DEFAULTS[name][0].value;
  for (const entry of VERSIONED_DEFAULTS[name]) {
    if (version >= entry.since) {
      value = entry.value;
    }
  }
  return value;
}

/** First node version that shows a versioned parameter. */
export function getIntroducingVersion(name: VersionedParameterName): number {
  return VERSIONED_DEFAULTS[name][1].since;
}

/** Display condition for parameters that exist from `version` on. */
export function showSinceVersion(version: number): NonNullable<IDisplayOptions['show']> {
  return { '@version': [{ _cnd: { gte: version } }] };
}

/** Adds a "since version" condition to parameters, keeping their own display conditions. */
export function sinceVersion(version: number, parameters: INodeProperties[]): INodeProperties[] {
  return parameters.map((parameter) => ({
    ...parameter,
    displayOptions: {
      ...parameter.displayOptions,
      show: {
        ...parameter.displayOptions?.show,
        ...showSinceVersion(version),
      },
    },
  }));
}

/**
 * For parameters that nodes before `version` always show and that newer nodes show only under
 * `condition`. Returns two definitions per parameter, one for each case.
 */
export function conditionalSinceVersion(
  version: number,
  condition: NonNullable<IDisplayOptions['show']>,
  parameters: INodeProperties[],
): INodeProperties[] {
  return parameters.flatMap((parameter) => [
    {
      ...parameter,
      displayOptions: {
        ...parameter.displayOptions,
        show: {
          ...parameter.displayOptions?.show,
          '@version': [{ _cnd: { lt: version } }],
        },
      },
    },
    {
      ...parameter,
      displayOptions: {
        ...parameter.displayOptions,
        show: {
          ...parameter.displayOptions?.show,
          ...condition,
          ...showSinceVersion(version),
        },
      },
    },
  ]);
}

/**
 * For parameters that exist from `version` on and that older nodes show only when an AI agent
 * uses them as a tool. Returns two definitions per parameter, one for each case.
 */
export function sinceVersionOrAsTool(version: number, parameters: INodeProperties[]): INodeProperties[] {
  return parameters.flatMap((parameter) => [
    ...sinceVersion(version, [parameter]),
    {
      ...parameter,
      displayOptions: {
        ...parameter.displayOptions,
        show: {
          ...parameter.displayOptions?.show,
          '@tool': [true],
          '@version': [{ _cnd: { lt: version } }],
        },
      },
    },
  ]);
}

/**
 * Declares a parameter from `VERSIONED_DEFAULTS`. Nodes show it from the version that changed
 * its default and it starts with the default of the latest version.
 */
export function versionedParameter(
  name: VersionedParameterName,
  parameter: Omit<INodeProperties, 'name' | 'default'>,
): INodeProperties {
  const [declared] = sinceVersion(getIntroducingVersion(name), [
    { ...parameter, name, default: getVersionedDefault(name, LATEST_NODE_VERSION) },
  ]);
  return declared;
}

/** Reads an entry of `VERSIONED_DEFAULTS` that nodes have no parameter for. */
export function getVersionedBehaviour(context: IExecuteFunctions, name: VersionedParameterName): string {
  return getVersionedDefault(name, context.getNode().typeVersion);
}

/**
 * Reads a parameter from `VERSIONED_DEFAULTS`. Nodes that do not show the parameter get the
 * default of their own version, which keeps their original behaviour.
 */
export function getVersionedParameter(
  context: IExecuteFunctions,
  name: VersionedParameterName,
  itemIndex: number,
): string {
  const fallback = getVersionedDefault(name, context.getNode().typeVersion);
  const value = context.getNodeParameter(name, itemIndex, fallback);
  // anything but a value of the parameter means that the node does not have it
  return typeof value === 'string' && value !== '' ? value : fallback;
}
