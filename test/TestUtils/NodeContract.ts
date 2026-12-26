/**
 * Describes the part of the node that saved workflows depend on: resources, operations,
 * parameter names, types, defaults and option values, per node version.
 *
 * `test/UnitTests/NodeContract.test.ts` compares this description with committed fixtures,
 * so a change that would break saved workflows fails the test run.
 */
import {
  INodeProperties,
  INodePropertyCollection,
  INodePropertyOptions,
  INodeTypeDescription,
  NodeHelpers,
} from 'n8n-workflow';

/** Display conditions that decide which node an operation parameter belongs to. */
const STRUCTURAL_CONDITIONS = new Set(['resource', 'operation', '@version', '@tool']);

export interface ParameterContract {
  type: string;
  default: unknown;
  required?: true;
  /** The parameter cannot hold an expression, so an AI model cannot define it. */
  noDataExpression?: true;
  /** Allowed values of `options` and `multiOptions` parameters. */
  values?: unknown[];
  /** Nested fields of `collection` and `fixedCollection` parameters. */
  fields?: Record<string, ParameterContract[]>;
  /** Modes of `resourceLocator` parameters. */
  modes?: string[];
  /** Conditions on other parameters that show this definition. */
  shownWhen?: Record<string, unknown>;
  hiddenWhen?: Record<string, unknown>;
}

export interface NodeContract {
  node: string;
  version: number;
  /** Parameters shown for every operation. */
  common: Record<string, ParameterContract[]>;
  /** Operation that a new node of each resource starts with. */
  defaultOperations: Record<string, unknown>;
  /** Parameters per `<resource>.<operation>`. */
  operations: Record<string, Record<string, ParameterContract[]>>;
}

type DisplayGroup = Record<string, unknown> | undefined;

function splitConditions(group: DisplayGroup): { structural: DisplayGroup; other: DisplayGroup } {
  if (!group) {
    return { structural: undefined, other: undefined };
  }
  const structural: Record<string, unknown> = {};
  const other: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(group)) {
    (STRUCTURAL_CONDITIONS.has(key) ? structural : other)[key] = value;
  }
  return {
    structural: Object.keys(structural).length ? structural : undefined,
    other: Object.keys(other).length ? other : undefined,
  };
}

function summarizeParameter(property: INodeProperties): ParameterContract {
  const summary: ParameterContract = {
    type: property.type,
    default: property.default,
  };
  if (property.required) summary.required = true;
  if (property.noDataExpression) summary.noDataExpression = true;

  if (property.type === 'options' || property.type === 'multiOptions') {
    summary.values = ((property.options ?? []) as INodePropertyOptions[]).map((option) => option.value);
  }
  if (property.type === 'collection') {
    summary.fields = groupByName((property.options ?? []) as INodeProperties[]);
  }
  if (property.type === 'fixedCollection') {
    summary.fields = {};
    for (const group of (property.options ?? []) as INodePropertyCollection[]) {
      for (const [name, definitions] of Object.entries(groupByName(group.values))) {
        summary.fields[`${group.name}.${name}`] = definitions;
      }
    }
  }
  if (property.type === 'resourceLocator') {
    summary.modes = (property.modes ?? []).map((mode) => mode.name);
  }

  const show = splitConditions(property.displayOptions?.show as DisplayGroup).other;
  const hide = splitConditions(property.displayOptions?.hide as DisplayGroup).other;
  if (show) summary.shownWhen = show;
  if (hide) summary.hiddenWhen = hide;
  return summary;
}

function groupByName(properties: INodeProperties[]): Record<string, ParameterContract[]> {
  const grouped: Record<string, ParameterContract[]> = {};
  for (const property of properties) {
    if (property.type === 'notice') continue; // notices store no value
    (grouped[property.name] ??= []).push(summarizeParameter(property));
  }
  return grouped;
}

function isShownFor(
  property: INodeProperties,
  values: { resource?: string; operation?: string },
  typeVersion: number,
  description: INodeTypeDescription,
): boolean {
  const show = splitConditions(property.displayOptions?.show as DisplayGroup).structural;
  const hide = splitConditions(property.displayOptions?.hide as DisplayGroup).structural;
  const structuralOnly: INodeProperties = { ...property, displayOptions: undefined };
  if (show || hide) {
    structuralOnly.displayOptions = { ...(show ? { show } : {}), ...(hide ? { hide } : {}) } as INodeProperties['displayOptions'];
  }
  return NodeHelpers.displayParameter(values, structuralOnly, { typeVersion }, description);
}

function dependsOnOperation(property: INodeProperties): boolean {
  const show = (property.displayOptions?.show ?? {}) as Record<string, unknown>;
  return 'resource' in show || 'operation' in show;
}

/**
 * @param description node description, e.g. `new Imap().description`
 * @param typeVersion node version to describe
 * @param asTool describe the AI tool variant that n8n derives from the node (`<name>Tool`)
 */
export function describeNodeContract(
  description: INodeTypeDescription,
  typeVersion: number,
  asTool = false,
): NodeContract {
  const nodeName = asTool ? `${description.name}Tool` : description.name;
  const effectiveDescription = { ...description, name: nodeName };
  const properties = description.properties.filter(
    (property) => property.type !== 'notice' && !property.name.startsWith('debug'),
  );

  const contract: NodeContract = {
    node: nodeName,
    version: typeVersion,
    common: {},
    defaultOperations: {},
    operations: {},
  };

  const commonProperties = properties.filter(
    (property) => !dependsOnOperation(property) && isShownFor(property, {}, typeVersion, effectiveDescription),
  );
  contract.common = groupByName(commonProperties);

  const resourceProperty = properties.find((property) => property.name === 'resource');
  const resources = ((resourceProperty?.options ?? []) as INodePropertyOptions[]).map((option) => option.value as string);

  for (const resource of resources) {
    const operationProperty = properties.find(
      (property) => property.name === 'operation' && isShownFor(property, { resource }, typeVersion, effectiveDescription),
    );
    const operations = ((operationProperty?.options ?? []) as INodePropertyOptions[]).map((option) => option.value as string);
    contract.defaultOperations[resource] = operationProperty?.default;

    for (const operation of operations) {
      const operationProperties = properties.filter(
        (property) =>
          property.name !== 'operation' &&
          dependsOnOperation(property) &&
          isShownFor(property, { resource, operation }, typeVersion, effectiveDescription),
      );
      contract.operations[`${resource}.${operation}`] = groupByName(operationProperties);
    }
  }

  return JSON.parse(JSON.stringify(contract));
}

function isEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function isSubset(older: unknown[] | undefined, current: unknown[] | undefined): boolean {
  return (older ?? []).every((value) => (current ?? []).some((candidate) => isEqual(candidate, value)));
}

function isCompatibleDefinition(older: ParameterContract, current: ParameterContract): boolean {
  if (older.type !== current.type || !isEqual(older.default, current.default)) return false;
  if (!isEqual(older.shownWhen, current.shownWhen) || !isEqual(older.hiddenWhen, current.hiddenWhen)) return false;
  if (!older.required && current.required) return false; // a newly required parameter breaks saved nodes
  if (!isSubset(older.values, current.values) || !isSubset(older.modes, current.modes)) return false;
  return findParameterViolations(older.fields ?? {}, current.fields ?? {}, '').length === 0;
}

function findParameterViolations(
  older: Record<string, ParameterContract[]>,
  current: Record<string, ParameterContract[]>,
  where: string,
): string[] {
  const violations: string[] = [];
  for (const [name, olderDefinitions] of Object.entries(older)) {
    const currentDefinitions = current[name];
    if (!currentDefinitions) {
      violations.push(`${where}${name}: parameter was removed or renamed`);
      continue;
    }
    for (const olderDefinition of olderDefinitions) {
      if (!currentDefinitions.some((candidate) => isCompatibleDefinition(olderDefinition, candidate))) {
        violations.push(
          `${where}${name}: definition changed. Was ${JSON.stringify(olderDefinition)}, now ${JSON.stringify(currentDefinitions)}`,
        );
      }
    }
  }
  return violations;
}

/**
 * Lists the changes that would break workflows saved with `older`.
 * Additions (new operations, parameters or option values) are compatible and are not listed.
 */
export function findContractViolations(older: NodeContract, current: NodeContract): string[] {
  const violations = findParameterViolations(older.common, current.common, 'common.');
  for (const [resource, operation] of Object.entries(older.defaultOperations)) {
    if (!isEqual(operation, current.defaultOperations[resource])) {
      violations.push(`${resource}: default operation changed from ${operation} to ${current.defaultOperations[resource]}`);
    }
  }
  for (const [operationKey, olderParameters] of Object.entries(older.operations)) {
    const currentParameters = current.operations[operationKey];
    if (!currentParameters) {
      violations.push(`${operationKey}: operation was removed or renamed`);
      continue;
    }
    violations.push(...findParameterViolations(olderParameters, currentParameters, `${operationKey}.`));
  }
  return violations;
}
