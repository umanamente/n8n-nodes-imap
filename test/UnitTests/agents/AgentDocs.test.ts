/**
 * Keeps the user documentation in step with the operations of the node.
 *
 * The AI agents guide tells workflow authors what each operation can do to a mailbox. A new
 * operation, or an operation whose effect changed, must show up there, because authors decide
 * from that table which tools they give to an agent.
 */
import * as fs from 'fs';
import * as path from 'path';
import { allResourceDefinitions } from '../../../nodes/Imap/operations/ResourcesList';
import { UNTRUSTED_CONTENT_NOTICE } from '../../../nodes/Imap/utils/AgentOutput';
import { OperationEffect } from '../../../nodes/Imap/utils/CommonDefinitions';

const ROOT = path.join(__dirname, '..', '..', '..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const EFFECT_LABELS: Record<OperationEffect, string> = {
  read: 'Read',
  write: 'Write',
  destructive: 'Destructive',
};

const operations = allResourceDefinitions.flatMap((resource) =>
  resource.operationDefs.map((definition) => ({
    resource: resource.resource,
    definition,
    title: `${resource.resource.name} → ${definition.operation.name}`,
  })),
);

/** Rows of the first table after a heading, as lists of cell texts. */
function tableAfterHeading(markdown: string, heading: string): string[][] {
  const start = markdown.indexOf(`\n${heading}\n`);
  if (start < 0) {
    throw new Error(`Heading "${heading}" was not found`);
  }
  const rows: string[][] = [];
  for (const line of markdown.slice(start + heading.length + 2).split('\n')) {
    if (line.startsWith('|')) {
      rows.push(line.split('|').slice(1, -1).map((cell) => cell.trim()));
    } else if (rows.length > 0) {
      break;
    }
  }
  // drop the header and the separator
  return rows.slice(2);
}

describe('documentation of the operations', () => {
  const agentsGuide = read('docs/users/ai-agents.md');

  it('lists every operation with its effect in the AI agents guide', () => {
    const documented = tableAfterHeading(agentsGuide, '## Operations as tools').map(([title, effect]) => `${title}: ${effect}`);
    const expected = operations.map(({ title, definition }) => `${title}: ${EFFECT_LABELS[definition.effect]}`);
    expect(documented).toEqual(expected);
  });

  it('quotes the notice for AI agents as the node sends it', () => {
    expect(agentsGuide).toContain(JSON.stringify(UNTRUSTED_CONTENT_NOTICE));
  });

  describe.each(operations)('$title', ({ resource, definition }) => {
    const linkPattern = (prefix: string) =>
      new RegExp(`\\[${definition.operation.name}\\]\\((${prefix}[a-z-]+/README\\.md)\\)`);

    it('has a guide that the project README links to', () => {
      const link = linkPattern(`docs/users/operations/${resource.value}/`).exec(read('README.md'));
      expect(link).not.toBeNull();
      expect(fs.existsSync(path.join(ROOT, link![1]))).toBe(true);
    });

    it('has a guide that the resource index links to', () => {
      const indexDir = `docs/users/operations/${resource.value}`;
      const link = linkPattern('').exec(read(`${indexDir}/README.md`));
      expect(link).not.toBeNull();
      expect(fs.existsSync(path.join(ROOT, indexDir, link![1]))).toBe(true);
    });
  });
});
