import { describeWithGreenMail } from '../TestUtils/Greenmail/greenmail';
import { emailTransferTests } from '../SharedImap/EmailTransfer';
import { getGlobalGreenmailApi } from './setup.withGreenmail';

describeWithGreenMail('Email transfer between synthetic accounts', () => {
	emailTransferTests((user) => getGlobalGreenmailApi().getCredentials(user));
});
