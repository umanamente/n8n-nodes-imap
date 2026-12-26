import { IExecuteFunctions, INode } from 'n8n-workflow';

/**
 * n8n derives the AI tool variant of a node by appending "Tool" to its type name.
 * The `@tool` display condition of n8n uses the same rule.
 */
export function isToolNode(node: Pick<INode, 'type'>): boolean {
  return typeof node.type === 'string' && node.type.endsWith('Tool');
}

const FROM_AI_CALL = /\$fromai\s*\(/i;

/**
 * Tells whether an AI model, and not the workflow author, supplies the value of a parameter.
 *
 * That is the case when the parameter uses `$fromAI()` ("Let the model define this parameter").
 * Any other expression in a tool node counts too, because expressions of a tool node are resolved
 * against the arguments that the model sent.
 */
export function isModelDefinedParameter(context: IExecuteFunctions, parameterName: string): boolean {
  const node = context.getNode();
  const rawValue = node.parameters?.[parameterName];
  if (typeof rawValue !== 'string' || !rawValue.startsWith('=')) {
    return false;
  }
  return FROM_AI_CALL.test(rawValue) || isToolNode(node);
}
