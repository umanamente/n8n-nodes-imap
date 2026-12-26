import { IExecuteFunctions, INodeProperties, NodeOperationError } from 'n8n-workflow';
import { AppendFlags, buildAppendFlags } from '../../../utils/AppendFlags';
import { IResourceOperationDef } from '../../../utils/CommonDefinitions';
import { ImapFlags } from '../../../utils/EmailFlags';
import { resolveInternalDate } from '../../../utils/EmailInternalDate';
import { cloneImapResultForJson } from '../../../utils/ImapSerialization';
import { ImapFlowErrorCatcher, NodeImapError } from '../../../utils/ImapUtils';
import {
	getMailboxPathFromNodeParameter,
	parameterSelectMailbox,
} from '../../../utils/SearchFieldParameters';

const flagOptions: INodeProperties = {
	displayName: 'Flags',
	name: 'appendFlags',
	type: 'collection',
	default: {},
	placeholder: 'Add Flag Option',
	description:
		'Explicit settings override preserved flags. The destination must support the chosen keywords.',
	options: [
		{
			displayName: 'Answered',
			name: ImapFlags.Answered,
			type: 'boolean',
			default: true,
			description: 'Whether to mark the copy as answered',
		},
		{
			displayName: 'Deleted',
			name: ImapFlags.Deleted,
			type: 'boolean',
			default: false,
			description: 'Whether to mark the new copy for deletion. The server may purge it on expunge.',
		},
		{
			displayName: 'Flagged',
			name: ImapFlags.Flagged,
			type: 'boolean',
			default: true,
			description: 'Whether to mark the copy as important',
		},
		{
			displayName: 'Mailbox Keyword Names or IDs',
			name: 'mailboxKeywords',
			type: 'multiOptions',
			typeOptions: {
				loadOptionsMethod: 'loadMailboxKeywords',
				loadOptionsDependsOn: ['destinationMailbox'],
			},
			default: [],
			description:
				'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			hint: 'Keywords advertised by the destination. Use Set Custom Flags for other keywords.',
		},
		{
			displayName: 'Preserve Original Flags',
			name: 'preserve',
			type: 'options',
			default: 'standard',
			options: [
				{ name: 'None', value: 'none' },
				{ name: 'Standard Flags', value: 'standard' },
				{ name: 'Standard Flags and Custom Keywords', value: 'keywords' },
			],
			description:
				'Copy Seen, Answered and Flagged from the input flags array, optionally including keywords. Enable Include Flags in Download as EML.',
		},
		{
			displayName: 'Remove Custom Flags',
			name: 'removeFlags',
			type: 'string',
			default: '',
			placeholder: '$label1 $label2',
			description: 'Space-separated keywords to exclude from the copied flags',
		},
		{
			displayName: 'Seen',
			name: ImapFlags.Seen,
			type: 'boolean',
			default: true,
			description: 'Whether to mark the copy as read',
		},
		{
			displayName: 'Set Custom Flags',
			name: 'setFlags',
			type: 'string',
			default: '',
			placeholder: '$label1 $label2',
			description:
				'Space-separated IMAP keywords to add. Explicit additions take priority over removals.',
		},
	],
};

// Older n8n editors support display rules on fields but not individual menu entries.
function missingDateParameter(forHeader: boolean): INodeProperties {
	return {
		displayName: 'If Date Is Missing',
		name: 'ifDateIsMissing',
		type: 'options',
		default: 'error',
		// A source expression matches every "show" condition until execution.
		// Hide the shorter menu in that case so only the full menu is displayed.
		displayOptions: forHeader
			? { hide: { internalDateSource: [{ _cnd: { not: 'header' } }] } }
			: { show: { internalDateSource: ['original', 'custom'] } },
		description: 'Action when the selected date is missing. Invalid dates always cause an error.',
		options: [
			{ name: 'Stop With Error', value: 'error' },
			...(forHeader
				? []
				: [
						{
							name: 'Use Date Header',
							value: 'header',
							description:
								'Use the sender’s date. If the header is missing or invalid, stop with an error.',
						},
					]),
			{ name: 'Use Server Time', value: 'server' },
		],
	};
}

async function readContent(context: IExecuteFunctions, index: number): Promise<Buffer | string> {
	const format = context.getNodeParameter('appendInputFormat', index, 'binary');
	if (format === 'rfc822') {
		const text = context.getNodeParameter('appendRfc822', index, '');
		if (typeof text !== 'string' || !text.trim())
			throw new Error('RFC822 Formatted Email is empty');
		return text;
	}
	if (format !== 'binary') throw new Error('Unknown email input format');
	const field = context.getNodeParameter('inputBinaryField', index, 'data') as string;
	if (!field || !context.getInputData()[index].binary?.[field]) {
		throw new Error('Input binary field "' + field + '" was not found');
	}
	const buffer = await context.helpers.getBinaryDataBuffer(index, field);
	if (!buffer.length) throw new Error('The EML file is empty');
	return buffer;
}

async function prepareAppend(context: IExecuteFunctions, index: number) {
	const path = getMailboxPathFromNodeParameter(context, index, 'destinationMailbox');
	if (typeof path !== 'string' || !path.trim()) throw new Error('Destination Mailbox is required');
	const input = context.getInputData()[index].json;
	const flags = buildAppendFlags(
		context.getNodeParameter('appendFlags', index, {}) as AppendFlags,
		context.getNodeParameter('markAsDraft', index, false) === true,
		input.flags,
	);
	const mode = context.getNodeParameter('internalDateSource', index, 'server') as string;
	const ifMissing =
		mode === 'server'
			? 'error'
			: (context.getNodeParameter('ifDateIsMissing', index, 'error') as string);
	const value =
		mode === 'custom' ? context.getNodeParameter('customDate', index, '') : input.internalDate;
	const content = await readContent(context, index);
	const { date, source } = resolveInternalDate(mode, content, value, ifMissing);
	return { path, content, flags, date, source, dateFallbackUsed: source !== mode };
}

export const appendEmailOperation: IResourceOperationDef = {
	operation: {
		name: 'Append Email',
		value: 'appendEmail',
		action: 'Append an email',
		description: 'Store an existing EML file or RFC822 message in a mailbox without sending it',
	},
	effect: 'write',
	parameters: [
		{
			...parameterSelectMailbox,
			displayName: 'Destination Mailbox',
			name: 'destinationMailbox',
			description: 'The existing mailbox to store the message in',
		},
		{
			displayName: 'Input Format',
			name: 'appendInputFormat',
			type: 'options',
			default: 'binary',
			options: [
				{
					name: 'Binary File',
					value: 'binary',
					description: 'Preserve the original EML bytes and attachments',
				},
				{
					name: 'RFC822 Text',
					value: 'rfc822',
					description: 'Use a complete UTF-8 message as text',
				},
			],
		},
		{
			displayName: 'Input Binary Field',
			name: 'inputBinaryField',
			type: 'string',
			default: 'data',
			required: true,
			displayOptions: { show: { appendInputFormat: ['binary'] } },
			description: 'Name of the input binary field containing the complete EML file',
		},
		{
			displayName: 'RFC822 Formatted Email',
			name: 'appendRfc822',
			type: 'string',
			default: '={{ $json.emlContent }}',
			required: true,
			typeOptions: { rows: 8 },
			displayOptions: { show: { appendInputFormat: ['rfc822'] } },
			description:
				'Full message including headers and body. Use Binary File to preserve non-UTF-8 bytes.',
		},
		{
			displayName: 'Internal Date',
			name: 'internalDateSource',
			type: 'options',
			default: 'server',
			description:
				'Timestamp to store on the destination server. The message headers are left unchanged.',
			options: [
				{
					name: 'Server Time',
					value: 'server',
					description: 'Use the current time on the destination server',
				},
				{
					name: 'Original Internal Date',
					value: 'original',
					description: 'Use the input internalDate field from Download as EML',
				},
				{
					name: 'Date Header',
					value: 'header',
					description: 'Use the sender’s Date header, which may differ from the received time',
				},
				{
					name: 'Custom Date',
					value: 'custom',
					description: 'Choose a date and time or provide an expression',
				},
			],
		},
		{
			displayName: 'Custom Date',
			name: 'customDate',
			type: 'dateTime',
			default: '',
			displayOptions: { show: { internalDateSource: ['custom'] } },
			description:
				'Date and time with a time zone or UTC offset. If empty, the missing date setting applies.',
		},
		missingDateParameter(false),
		missingDateParameter(true),
		{
			displayName: 'Mark as Draft',
			name: 'markAsDraft',
			type: 'boolean',
			default: false,
			description: 'Whether to set the Draft flag, regardless of the original message flags',
		},
		flagOptions,
	],
	async executeImapAction(context, _logger, itemIndex, client) {
		const { path, content, flags, date, source, dateFallbackUsed } = await prepareAppend(
			context,
			itemIndex,
		).catch((error) => {
			throw new NodeOperationError(context.getNode(), error.message, { itemIndex });
		});

		// Do not SELECT the destination. APPEND can be permitted without read access.
		// Never retry on lost confirmation: the server may already have stored the copy.
		let result: Awaited<ReturnType<typeof client.append>>;
		try {
			result = date
				? await client.append(path, content, flags, date)
				: await client.append(path, content, flags);
		} catch (error) {
			if (error.responseStatus || error.serverResponseCode) throw error;
			throw new NodeImapError(
				context.getNode(),
				'APPEND was not confirmed. Check the destination before retrying to avoid a duplicate. ' +
					error.message,
				ImapFlowErrorCatcher.getInstance(client).stopAndGetErrorsList(),
			);
		}
		if (!result) {
			throw new NodeImapError(
				context.getNode(),
				'Unable to append email',
				ImapFlowErrorCatcher.getInstance(client).stopAndGetErrorsList(),
			);
		}
		return [
			{
				json: {
					...cloneImapResultForJson(result),
					internalDateSource: source,
					requestedInternalDate: date?.toISOString() ?? null,
					dateFallbackUsed,
				},
			},
		];
	},
};
