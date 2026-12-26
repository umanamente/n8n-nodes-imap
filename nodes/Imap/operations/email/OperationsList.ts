import { IResourceDef } from '../../utils/CommonDefinitions';
import { resourceEmail } from './ResourceName';
import { appendEmailOperation } from './functions/EmailAppend';
import { copyEmailOperation } from './functions/EmailCopy';
import { createDraftOperation } from './functions/EmailCreateDraft';
import { downloadOperation } from './functions/EmailDownload';
import { downloadAttachmentOperation } from './functions/EmailDownloadAttachment';
import { deleteEmailOperation } from './functions/EmailDelete';
import { getEmailOperation } from './functions/EmailGet';
import { getEmailsListOperation } from './functions/EmailGetList';
import { moveEmailOperation } from './functions/EmailMove';
import { setEmailFlagsOperation } from './functions/EmailSetFlags';

export const emailResourceDefinitions: IResourceDef = {
	resource: resourceEmail,
	operationDefs: [
		getEmailsListOperation,
		getEmailOperation,
		downloadOperation,
		downloadAttachmentOperation,
		deleteEmailOperation,
		moveEmailOperation,
		copyEmailOperation,
		setEmailFlagsOperation,
		createDraftOperation,
		appendEmailOperation,
	],
};
