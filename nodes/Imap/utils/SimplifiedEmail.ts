/*
The "Simplified" output of an email: the fields most workflows and AI agents need, in a compact
and stable shape. Email → Get and Email → Get Many (Output: Simplified) both use it.

The shape is part of the node's contract with saved workflows. Fields may be added. Existing
fields keep their name, type and meaning within a node version.
*/

import { FetchMessageObject, FetchQueryObject, ImapFlow, MessageAddressObject } from 'imapflow';
import { IDataObject, IExecuteFunctions, INodeProperties, NodeOperationError } from 'n8n-workflow';
import { downloadPartAsText, EmailBodyParts, findEmailBodyParts } from './EmailParts';
import { htmlToVisibleText } from './HtmlVisibleText';
import { cleanHeaderText, cleanMessageText, LimitedText, limitText } from './UntrustedText';

export const PARAM_NAME_MAX_TEXT_LENGTH = 'maxTextLength';

/** What `buildSimplifiedEmail()` needs from the server for each email. */
export const SIMPLIFIED_EMAIL_FETCH_QUERY: FetchQueryObject = {
  uid: true,
  envelope: true,
  flags: true,
  size: true,
  bodyStructure: true,
};

/** An HTML body is cut after this many bytes before it is converted to text. */
const MAX_HTML_BYTES = 2_000_000;
const MIN_TEXT_BYTES = 65_536;
/** UTF-8 needs up to four bytes per character. */
const MAX_BYTES_PER_CHARACTER = 4;

export interface SimplifiedEmailOptions {
  /** Whether to download the message text. Costs one more request per email. */
  includeText: boolean;
  maxTextLength: number;
}

/**
 * Limit for the message text of simplified emails.
 * A workflow author sets it: it bounds how much sender-written text reaches an AI agent.
 */
export function maxTextLengthParameter(defaultValue: number): INodeProperties {
  return {
    displayName: 'Max Text Length',
    name: PARAM_NAME_MAX_TEXT_LENGTH,
    type: 'number',
    noDataExpression: true,
    typeOptions: {
      minValue: 1,
    },
    default: defaultValue,
    description:
      'Longer message text is cut after this many characters and marked with "textTruncated". An AI model cannot change this setting.',
  };
}

export function getMaxTextLength(context: IExecuteFunctions, itemIndex: number, defaultValue: number): number {
  const maxTextLength = Number(context.getNodeParameter(PARAM_NAME_MAX_TEXT_LENGTH, itemIndex, defaultValue));
  if (!Number.isInteger(maxTextLength) || maxTextLength < 1) {
    throw new NodeOperationError(context.getNode(), 'Max Text Length must be a whole number of 1 or more', {
      itemIndex,
    });
  }
  return maxTextLength;
}

/** An address of a simplified email. The name is left out when the email gives none. */
type SimplifiedAddress = { name?: string; address: string };

function simplifyAddresses(addresses?: MessageAddressObject[]): SimplifiedAddress[] {
  const simplified: SimplifiedAddress[] = [];
  for (const entry of addresses ?? []) {
    const name = cleanHeaderText(entry.name);
    const address = cleanHeaderText(entry.address);
    if (!name && !address) {
      continue;
    }
    simplified.push(name ? { name, address } : { address });
  }
  return simplified;
}

/** Tells whether two address lists name the same mailboxes. */
function sameAddresses(first: SimplifiedAddress[], second: SimplifiedAddress[]): boolean {
  const addressesOf = (list: SimplifiedAddress[]) => list.map((entry) => entry.address.toLowerCase()).sort().join(',');
  return addressesOf(first) === addressesOf(second);
}

function toIsoDate(value: Date | string | undefined): string | null {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function readMessageText(
  client: ImapFlow,
  uid: number,
  bodyParts: EmailBodyParts,
  maxTextLength: number,
): Promise<LimitedText> {
  let text = '';
  if (bodyParts.textPartId) {
    const maxBytes = Math.max(maxTextLength * MAX_BYTES_PER_CHARACTER, MIN_TEXT_BYTES);
    text = cleanMessageText((await downloadPartAsText(client, uid, bodyParts.textPartId, maxBytes)) ?? '');
  }
  // many HTML emails carry an empty or missing plain text part
  if (!text && bodyParts.htmlPartId) {
    const html = (await downloadPartAsText(client, uid, bodyParts.htmlPartId, MAX_HTML_BYTES)) ?? '';
    text = cleanMessageText(htmlToVisibleText(html));
  }
  return limitText(text, maxTextLength);
}

/**
 * Builds the simplified form of an email fetched with `SIMPLIFIED_EMAIL_FETCH_QUERY`.
 *
 * Everything a sender controls is cleaned on the way: invisible characters are removed, header
 * values are kept on one line and message text is the text a person would see.
 */
export async function buildSimplifiedEmail(
  context: IExecuteFunctions,
  client: ImapFlow,
  email: FetchMessageObject,
  mailboxPath: string,
  options: SimplifiedEmailOptions,
): Promise<IDataObject> {
  const envelope = email.envelope ?? {};
  const bodyParts: EmailBodyParts = email.bodyStructure
    ? findEmailBodyParts(context, email.bodyStructure)
    : { textPartId: null, htmlPartId: null, attachments: [] };

  const from = simplifyAddresses(envelope.from);
  // servers fill in the sender when an email has no Reply-To header
  const replyTo = simplifyAddresses(envelope.replyTo);

  const simplified: IDataObject = {
    uid: email.uid,
    mailboxPath,
    date: toIsoDate(envelope.date),
    subject: cleanHeaderText(envelope.subject),
    from,
    to: simplifyAddresses(envelope.to),
    cc: simplifyAddresses(envelope.cc),
    replyTo: sameAddresses(replyTo, from) ? [] : replyTo,
    messageId: cleanHeaderText(envelope.messageId) || null,
    flags: Array.from(email.flags ?? []),
    size: email.size ?? null,
    attachments: bodyParts.attachments.map((attachment) => ({
      partId: attachment.partId,
      filename: cleanHeaderText(attachment.filename),
      type: attachment.type,
      size: attachment.size ?? null,
    })),
  };

  if (options.includeText) {
    const body = await readMessageText(client, email.uid, bodyParts, options.maxTextLength);
    simplified.text = body.text;
    simplified.textTruncated = body.truncated;
  }

  return simplified;
}
