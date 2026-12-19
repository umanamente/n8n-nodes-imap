import { emailTransferTests } from '../SharedImap/EmailTransfer';
import { getDovecotCredentials, shouldSkipDovecotTests } from './credentials';

const describeWithDovecot = shouldSkipDovecotTests() ? describe.skip : describe;
describeWithDovecot('Email transfer between synthetic accounts', () => {
	emailTransferTests(getDovecotCredentials);
});
