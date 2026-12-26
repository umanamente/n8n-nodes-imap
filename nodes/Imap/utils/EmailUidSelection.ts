/*
Email UID handling shared by all operations that work on emails chosen by UID.

Operations that change emails (Delete, Move, Copy, Set Flags) use `emailUidSelectionParameters()`
and `selectEmails()`. Operations that read one email use `singleEmailUidParameter()` and
`getSingleEmailUid()`.

Why Email UID needs care: IMAP accepts ranges such as `1:*`, so one short value can select a whole
mailbox, and most servers report success even when no email matched. When an AI model supplies
the value, an email with hidden instructions can talk the model into sending such a value.
*/

import { ImapFlow } from 'imapflow';
import { IDataObject, IExecuteFunctions, INodeProperties, NodeOperationError } from 'n8n-workflow';
import { isModelDefinedParameter } from './AgentContext';
import { ImapFlowErrorCatcher, NodeImapError } from './ImapUtils';
import {
  getIntroducingVersion,
  getVersionedParameter,
  sinceVersion,
  sinceVersionOrAsTool,
  versionedParameter,
} from './NodeVersions';

export const PARAM_NAME_EMAIL_UID = 'emailUid';
export const PARAM_NAME_UID_INPUT_MODE = 'uidInputMode';
export const PARAM_NAME_MAX_EMAILS_PER_CALL = 'maxEmailsPerCall';

export enum UidInputMode {
  /** Version 1 behaviour: the value goes to the server unchanged and nothing is checked. */
  Unrestricted = 'unrestricted',
  /** One UID or a comma-separated list of UIDs. */
  List = 'uidList',
  /** UIDs and ranges such as `10:20` or `1:*`. */
  Ranges = 'uidRanges',
}

export const DEFAULT_MAX_EMAILS_PER_CALL = 10;

/** UIDs are 32-bit unsigned numbers greater than zero (RFC 3501). */
const MAX_UID = 4294967295;

const MAX_UIDS_IN_ERROR_MESSAGE = 10;

type UidBound = number | '*';

interface UidRange {
  from: UidBound;
  to: UidBound;
}

/** Thrown by `parseUidSet()`. `element` is the part of the input that could not be read. */
export class UidSetSyntaxError extends Error {
  constructor(public readonly element: string) {
    super(element === '' ? 'UID set is empty' : `"${element}" is not a UID or a UID range`);
  }
}

export class UidSet {
  constructor(
    /** Explicitly listed UIDs, unique and ascending. */
    public readonly uids: number[],
    public readonly ranges: UidRange[],
  ) {}

  get hasRanges(): boolean {
    return this.ranges.length > 0;
  }

  /** The set in IMAP sequence-set syntax, for example `12,15,20:30`. */
  toSequenceSet(): string {
    const ranges = this.ranges.map((range) =>
      range.from === '*' && range.to === '*' ? '*' : `${range.from}:${range.to}`,
    );
    return [...this.uids, ...ranges].join(',');
  }

  /**
   * Tells whether the set selects `uid`.
   *
   * `*` stands for the highest UID of the mailbox, which only the server knows. A server answers
   * `500:*` with its newest email even when that email has a lower UID than 500, so results of
   * the server are checked against the numeric bounds here.
   */
  includes(uid: number): boolean {
    if (this.uids.includes(uid)) {
      return true;
    }
    return this.ranges.some((range) => {
      if (range.from === '*' && range.to === '*') return true;
      if (range.from === '*') return uid >= (range.to as number);
      if (range.to === '*') return uid >= range.from;
      return uid >= range.from && uid <= range.to;
    });
  }
}

function toUidText(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry).trim()).join(',');
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return String(value);
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
}

function parseUidNumber(token: string): number {
  const uid = Number(token);
  if (!Number.isSafeInteger(uid) || uid < 1 || uid > MAX_UID) {
    throw new UidSetSyntaxError(token);
  }
  return uid;
}

function parseUidBound(token: string): UidBound {
  return token === '*' ? '*' : parseUidNumber(token);
}

/**
 * Reads a UID, a list of UIDs or UID ranges. Accepts the forms that reach the node in practice:
 * a string, a number or an array of them.
 *
 * @throws UidSetSyntaxError when the value is empty or contains anything but UIDs and ranges
 */
export function parseUidSet(value: unknown): UidSet {
  const text = toUidText(value);
  if (text === '') {
    throw new UidSetSyntaxError('');
  }

  const uids = new Set<number>();
  const ranges: UidRange[] = [];

  for (const element of text.split(',')) {
    const token = element.trim();
    if (/^\d+$/.test(token)) {
      uids.add(parseUidNumber(token));
      continue;
    }
    const rangeMatch = /^(\d+|\*)(?::(\d+|\*))?$/.exec(token);
    if (!rangeMatch) {
      throw new UidSetSyntaxError(token);
    }
    let from = parseUidBound(rangeMatch[1]);
    let to = parseUidBound(rangeMatch[2] ?? rangeMatch[1]);
    if (typeof from === 'number' && typeof to === 'number' && from > to) {
      [from, to] = [to, from];
    }
    ranges.push({ from, to });
  }

  return new UidSet(
    Array.from(uids).sort((a, b) => a - b),
    ranges,
  );
}

/**
 * Writes UIDs as an IMAP sequence set that selects exactly these UIDs, joining neighbours:
 * `[4, 5, 6, 9]` becomes `4:6,9`. Keeps commands short when many emails are selected.
 *
 * @param uids unique UIDs in ascending order
 */
export function toCompactSequenceSet(uids: number[]): string {
  const parts: string[] = [];
  let start = 0;
  for (let index = 1; index <= uids.length; index++) {
    if (index < uids.length && uids[index] === uids[index - 1] + 1) {
      continue;
    }
    const first = uids[start];
    const last = uids[index - 1];
    parts.push(first === last ? String(first) : `${first}:${last}`);
    start = index;
  }
  return parts.join(',');
}

function formatUidList(uids: number[]): string {
  const shown = uids.slice(0, MAX_UIDS_IN_ERROR_MESSAGE).join(', ');
  return uids.length > MAX_UIDS_IN_ERROR_MESSAGE ? `${shown} and ${uids.length - MAX_UIDS_IN_ERROR_MESSAGE} more` : shown;
}

function formatInput(value: unknown): string {
  const text = toUidText(value);
  return text.length > 60 ? `${text.slice(0, 60)}…` : text;
}

const UID_EXAMPLE = 'for example 4217';
const UID_LIST_EXAMPLE = 'a UID such as 4217 or a comma-separated list such as 4217,4218';

/**
 * Parameters of operations that change the emails selected by Email UID.
 *
 * @param emailUid operation-specific texts of the Email UID parameter
 */
export function emailUidSelectionParameters(
  emailUid: Pick<INodeProperties, 'description' | 'hint' | 'required'>,
): INodeProperties[] {
  return [
    {
      displayName: 'Email UID',
      name: PARAM_NAME_EMAIL_UID,
      type: 'string',
      default: '',
      ...emailUid,
    },
    versionedParameter(PARAM_NAME_UID_INPUT_MODE, {
      displayName: 'Allowed UID Input',
      type: 'options',
      noDataExpression: true,
      description: 'What Email UID may contain. An AI model cannot change this setting.',
      options: [
        {
          name: 'List of UIDs',
          value: UidInputMode.List,
          description: 'One UID or a comma-separated list such as 12,15,19',
        },
        {
          name: 'List and Ranges',
          value: UidInputMode.Ranges,
          description: 'Also ranges such as 10:20 or 1:*. One value can select the whole mailbox.',
        },
      ],
    }),
    ...sinceVersion(getIntroducingVersion(PARAM_NAME_UID_INPUT_MODE), [
      {
        displayName:
          'A range can select many emails at once. Ranges are never accepted when an AI model defines Email UID.',
        name: 'uidRangesNotice',
        type: 'notice',
        default: '',
        displayOptions: {
          show: {
            [PARAM_NAME_UID_INPUT_MODE]: [UidInputMode.Ranges],
          },
        },
      },
    ]),
    // older nodes need the limit too when a model defines Email UID, see `selectEmails()`
    ...sinceVersionOrAsTool(getIntroducingVersion(PARAM_NAME_UID_INPUT_MODE), [
      {
        displayName: 'Max Emails per Call',
        name: PARAM_NAME_MAX_EMAILS_PER_CALL,
        type: 'number',
        noDataExpression: true,
        typeOptions: {
          minValue: 1,
        },
        default: DEFAULT_MAX_EMAILS_PER_CALL,
        description:
          'The operation fails without changing anything when Email UID selects more emails than this. An AI model cannot change this setting.',
      },
    ]),
  ];
}

/** Email UID parameter of operations that read one email. */
export function singleEmailUidParameter(
  emailUid: Pick<INodeProperties, 'description' | 'hint' | 'required'>,
): INodeProperties {
  return {
    displayName: 'Email UID',
    name: PARAM_NAME_EMAIL_UID,
    type: 'string',
    default: '',
    ...emailUid,
  };
}

export interface EmailSelection {
  /** Email UID as it was entered, for logs and for the `uid` field of results. */
  input: unknown;
  /** Value for the range argument of ImapFlow commands. */
  range: string;
  /**
   * Fields to add to the result of the operation: `uids`, the emails the operation worked on,
   * and `notFound`, the listed UIDs that do not exist. Empty when Email UID is passed on
   * unchecked.
   */
  report: IDataObject;
}

function getMaxEmailsPerCall(context: IExecuteFunctions, itemIndex: number): number {
  const limit = Number(
    context.getNodeParameter(PARAM_NAME_MAX_EMAILS_PER_CALL, itemIndex, DEFAULT_MAX_EMAILS_PER_CALL),
  );
  if (!Number.isInteger(limit) || limit < 1) {
    throw new NodeOperationError(context.getNode(), 'Max Emails per Call must be a whole number of 1 or more', {
      itemIndex,
    });
  }
  return limit;
}

function tooManyEmailsError(context: IExecuteFunctions, itemIndex: number, selected: number, limit: number): NodeOperationError {
  return new NodeOperationError(
    context.getNode(),
    `Email UID selects ${selected} emails, more than the limit of ${limit} per call. Nothing was changed.`,
    {
      itemIndex,
      description: 'Send fewer UIDs per call, or raise Max Emails per Call in the node if this is intended.',
    },
  );
}

/**
 * Reads Email UID of the current item and decides which emails the operation works on.
 * The mailbox must already be open.
 *
 * With Allowed UID Input set to a list or to ranges, and always when an AI model supplies
 * Email UID, the value is validated, ranges are refused unless allowed, the emails are looked up
 * on the server and the per-call limit is enforced before anything changes. The operation then
 * works on exactly the emails that exist and reports them.
 *
 * Nodes of version 1 pass the value to the server unchanged, as they always did.
 */
export async function selectEmails(
  context: IExecuteFunctions,
  client: ImapFlow,
  itemIndex: number,
  mailboxPath: string,
): Promise<EmailSelection> {
  const input = context.getNodeParameter(PARAM_NAME_EMAIL_UID, itemIndex);
  const modelDefined = isModelDefinedParameter(context, PARAM_NAME_EMAIL_UID);
  const mode = getVersionedParameter(context, PARAM_NAME_UID_INPUT_MODE, itemIndex) as UidInputMode;

  if (mode === UidInputMode.Unrestricted && !modelDefined) {
    return { input, range: input as string, report: {} };
  }

  const rangesAllowed = mode === UidInputMode.Ranges && !modelDefined;
  const limit = getMaxEmailsPerCall(context, itemIndex);

  let uidSet: UidSet;
  try {
    uidSet = parseUidSet(input);
  } catch (error) {
    const element = (error as UidSetSyntaxError).element;
    const expected = rangesAllowed ? `${UID_LIST_EXAMPLE}, or a range such as 10:20` : UID_LIST_EXAMPLE;
    const message =
      element === ''
        ? `Email UID is empty. Use ${expected}.`
        : `Email UID "${formatInput(input)}" is not valid. Use ${expected}.`;
    throw new NodeOperationError(context.getNode(), message, { itemIndex });
  }

  if (uidSet.hasRanges && !rangesAllowed) {
    const reason = modelDefined
      ? 'Ranges are not accepted when an AI model defines Email UID.'
      : 'To use ranges, set Allowed UID Input to "List and Ranges".';
    throw new NodeOperationError(
      context.getNode(),
      `Email UID "${formatInput(input)}" contains a range. ${reason} Use ${UID_LIST_EXAMPLE}. Nothing was changed.`,
      { itemIndex },
    );
  }

  if (uidSet.uids.length > limit) {
    throw tooManyEmailsError(context, itemIndex, uidSet.uids.length, limit);
  }

  const errorCatcher = ImapFlowErrorCatcher.getInstance(client);
  const found = await client.search({ uid: uidSet.toSequenceSet() }, { uid: true });
  if (!Array.isArray(found)) {
    throw new NodeImapError(context.getNode(), 'Unable to look up emails by UID', errorCatcher.stopAndGetErrorsList());
  }
  const matched = found.filter((uid) => uidSet.includes(uid)).sort((a, b) => a - b);

  if (matched.length === 0) {
    throw new NodeOperationError(
      context.getNode(),
      `No email with UID ${formatInput(input)} was found in mailbox "${mailboxPath}". Nothing was changed.`,
      {
        itemIndex,
        description: 'UIDs belong to one mailbox. Check that the UID comes from this mailbox and that the email was not moved or deleted.',
      },
    );
  }
  if (matched.length > limit) {
    throw tooManyEmailsError(context, itemIndex, matched.length, limit);
  }

  return {
    input,
    range: toCompactSequenceSet(matched),
    report: {
      uids: matched,
      notFound: uidSet.uids.filter((uid) => !matched.includes(uid)),
    },
  };
}

/**
 * Reads Email UID of an operation that works on one email.
 *
 * The value is passed on unchanged, as version 1 did, unless `strict` is set or an AI model
 * supplies it. In those cases it must be the UID of one email.
 */
export function getSingleEmailUid(
  context: IExecuteFunctions,
  itemIndex: number,
  options: { strict?: boolean } = {},
): string {
  const input = context.getNodeParameter(PARAM_NAME_EMAIL_UID, itemIndex);
  if (!options.strict && !isModelDefinedParameter(context, PARAM_NAME_EMAIL_UID)) {
    return input as string;
  }

  let uidSet: UidSet | undefined;
  try {
    uidSet = parseUidSet(input);
  } catch (error) {
    uidSet = undefined;
  }
  if (!uidSet || uidSet.hasRanges || uidSet.uids.length !== 1) {
    const message =
      toUidText(input) === ''
        ? `Email UID is empty. Use the UID of one email, ${UID_EXAMPLE}.`
        : `Email UID "${formatInput(input)}" is not valid. Use the UID of one email, ${UID_EXAMPLE}.`;
    throw new NodeOperationError(context.getNode(), message, { itemIndex });
  }
  return String(uidSet.uids[0]);
}

/** Text of a selection for log messages. */
export function describeSelection(selection: EmailSelection): string {
  return Array.isArray(selection.report.uids) ? formatUidList(selection.report.uids as number[]) : String(selection.input);
}
