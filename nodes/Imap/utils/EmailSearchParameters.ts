import { SearchObject } from "imapflow";
import { IDataObject, IExecuteFunctions, INodeProperties, NodeOperationError } from "n8n-workflow";
import { getVersionedBehaviour } from "./NodeVersions";

enum EmailFlags {
  Answered = 'answered',
  Deleted = 'deleted',
  Draft = 'draft',
  Flagged = 'flagged',
  Recent = 'recent',
  Seen = 'seen',
  CustomFlagSet = 'customFlagSet',
  CustomFlagNotSet = 'customFlagNotSet',
}

enum EmailSearchFilters {
  BCC = 'bcc',
  CC = 'cc',
  From = 'from',
  Subject = 'subject',
  Text = 'text',
  To = 'to',
  UID = 'uid',
}

/** Search filters that hold text, with the search key that ImapFlow uses for each. */
const TEXT_FILTERS = [
  [EmailSearchFilters.BCC, 'bcc'],
  [EmailSearchFilters.CC, 'cc'],
  [EmailSearchFilters.From, 'from'],
  [EmailSearchFilters.Subject, 'subject'],
  [EmailSearchFilters.Text, 'body'],
  [EmailSearchFilters.To, 'to'],
  [EmailSearchFilters.UID, 'uid'],
] as const;

export const emailSearchParameters : INodeProperties[] = [
  {
    displayName: "Date Range",
    name: "emailDateRange",
    type: "collection",
    placeholder: "Add Date Range",
    default: {
      since: "",
    },
    options: [
      {
        displayName: "Since",
        name: "since",
        type: "dateTime",
        default: "",
        description: "Start date of search",
      },
      {
        displayName: "Before",
        name: "before",
        type: "dateTime",
        default: "",
        description: "End date of search",
      },
    ],
  },
  // flags
  {
    displayName: "Flags",
    name: "emailFlags",
    type: "collection",
    placeholder: "Add Flag",
    default: {},
    // eslint-disable-next-line n8n-nodes-base/node-param-collection-type-unsorted-items
    options: [
      {
        displayName: "Is Answered",
        name: EmailFlags.Answered,
        type: "boolean",
        default: false,
        description: "Whether email is answered",
      },
      {
        displayName: "Is Deleted",
        name: EmailFlags.Deleted,
        type: "boolean",
        default: false,
        description: "Whether email is deleted",
      },
      {
        displayName: "Is Draft",
        name: EmailFlags.Draft,
        type: "boolean",
        default: false,
        description: "Whether email is draft",
      },
      {
        displayName: "Is Flagged",
        name: EmailFlags.Flagged,
        type: "boolean",
        default: true,
        description: "Whether email is flagged",
      },
      {
        displayName: "Is Recent",
        name: EmailFlags.Recent,
        type: "boolean",
        default: true,
        description: "Whether email is recent",
      },
      {
        displayName: 'Is Seen (Read)',
        name: EmailFlags.Seen,
        type: "boolean",
        default: false,
        description: "Whether email is seen",
        hint: "If true, only seen emails will be returned. If false, only unseen emails will be returned.",
      },
      {
        displayName: 'Custom Flag (Set)',
        name: 'customFlagSet',
        type: "string",
        default: "",
        description: "Custom flag that is set",
        placeholder: "$myFlag",
      },
      {
        displayName: 'Custom Flag (Not Set)',
        name: 'customFlagNotSet',
        type: "string",
        default: "",
        description: "Custom flag that is not set",
        placeholder: "$myFlag",
      },
    ],
  },
  {
    displayName: "Search Filters",
    name: "emailSearchFilters",
    type: "collection",
    placeholder: "Add Filter",
    hint: "Search filters are case-insensitive and combined with AND (must match all).",
    default: {},
    options: [
      {
        displayName: "BCC Contains",
        name: EmailSearchFilters.BCC,
        type: "string",
        default: "",
        description: "Email address of BCC recipient",
      },
      {
        displayName: "CC Contains",
        name: EmailSearchFilters.CC,
        type: "string",
        default: "",
        description: "Email address of CC recipient",
      },
      {
        displayName: "From Contains",
        name: EmailSearchFilters.From,
        type: "string",
        default: "",
        description: "Email address of sender",
      },
      {
        displayName: "Subject Contains",
        name: EmailSearchFilters.Subject,
        type: "string",
        default: "",
        description: "Email subject",
      },
      {
        displayName: "Text Contains",
        name: EmailSearchFilters.Text,
        type: "string",
        default: "",
        description: "Search text",
      },
      {
        displayName: "To Contains",
        name: EmailSearchFilters.To,
        type: "string",
        default: "",
        description: "Email address of recipient",
      },
      {
        displayName: "UID",
        name: EmailSearchFilters.UID,
        type: "string",
        default: "",
        description: 'Comma-separated list of UIDs',
        placeholder: '1,2,3',
      },
    ],
  },
];

/**
 * Reads a date of the Date Range filter.
 *
 * ImapFlow leaves a filter out when its value is not a date, so the search then returns emails
 * of any date. Nodes of version 1 keep that. Newer nodes fail and name the field and the
 * expected format, so that a person, or an AI model that supplied the value, can correct it.
 */
function toSearchDate(context: IExecuteFunctions, itemIndex: number, fieldName: string, value: unknown): Date {
  const date = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(date.getTime()) && getVersionedBehaviour(context, 'invalidSearchDate') === 'reject') {
    const shown = String(value).slice(0, 60);
    throw new NodeOperationError(
      context.getNode(),
      `${fieldName} "${shown}" is not a date. Use a date such as 2026-01-31 or 2026-01-31T09:30:00Z.`,
      { itemIndex },
    );
  }
  return date;
}

/**
 * Tells whether a text filter without text is left out of the search.
 *
 * ImapFlow skips such a filter. If it is the only one, ImapFlow sends a search without criteria,
 * which servers refuse. Nodes of version 1 keep that. In newer nodes an empty filter means
 * "no filter": an AI model has to send a value for every field it defines and sends an empty
 * text when it does not want to filter.
 */
function isLeftOut(context: IExecuteFunctions, value: unknown): boolean {
  const isEmpty = String(value ?? '').trim() === '';
  return isEmpty && getVersionedBehaviour(context, 'emptySearchFilter') === 'ignore';
}

export function getEmailSearchParametersFromNode(context: IExecuteFunctions, itemIndex: number): SearchObject {
  var searchObject: SearchObject = {};

  // date range
  const emailDateRangeObj = context.getNodeParameter('emailDateRange', itemIndex) as IDataObject;
  const since = emailDateRangeObj['since'] as string;
  const before = emailDateRangeObj['before'] as string;

  if (since) {
    searchObject.since = toSearchDate(context, itemIndex, 'Since', since);
  }
  if (before) {
    searchObject.before = toSearchDate(context, itemIndex, 'Before', before);
  }

  // flags
  const emailFlagsObj = context.getNodeParameter('emailFlags', itemIndex) as IDataObject;
  // check if flag exists (could be undefined)
  if (EmailFlags.Answered in emailFlagsObj) {
    searchObject.answered = emailFlagsObj[EmailFlags.Answered] as boolean;
  }
  if (EmailFlags.Deleted in emailFlagsObj) {
    searchObject.deleted = emailFlagsObj[EmailFlags.Deleted] as boolean;
  }
  if (EmailFlags.Draft in emailFlagsObj) {
    searchObject.draft = emailFlagsObj[EmailFlags.Draft] as boolean;
  }
  if (EmailFlags.Flagged in emailFlagsObj) {
    searchObject.flagged = emailFlagsObj[EmailFlags.Flagged] as boolean;
  }
  if (EmailFlags.Recent in emailFlagsObj) {
    const recent = emailFlagsObj[EmailFlags.Recent] as boolean;
    if (recent) {
      searchObject.recent = true;
    } else {
      searchObject.old = true;
    }
  }
  if (EmailFlags.Seen in emailFlagsObj) {
    searchObject.seen = emailFlagsObj[EmailFlags.Seen] as boolean;
  }
  // custom flags
  if (EmailFlags.CustomFlagSet in emailFlagsObj) {
    const customFlagSet = (emailFlagsObj[EmailFlags.CustomFlagSet] as string).trim();
    if (customFlagSet) {
      searchObject.keyword = customFlagSet;
    }
  }
  if (EmailFlags.CustomFlagNotSet in emailFlagsObj) {
    const customFlagNotSet = (emailFlagsObj[EmailFlags.CustomFlagNotSet] as string).trim();
    if (customFlagNotSet) {
      searchObject.unKeyword = customFlagNotSet;
    }
  }

  // search filters
  const emailSearchFiltersObj = context.getNodeParameter('emailSearchFilters', itemIndex) as IDataObject;
  for (const [filter, searchKey] of TEXT_FILTERS) {
    if (filter in emailSearchFiltersObj && !isLeftOut(context, emailSearchFiltersObj[filter])) {
      searchObject[searchKey] = emailSearchFiltersObj[filter] as string;
    }
  }

  return searchObject;
}
