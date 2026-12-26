import { describeWithGreenMail } from '../TestUtils/Greenmail/greenmail';
import { agentSafetyTests } from '../SharedImap/AgentSafety';
import { getGlobalGreenmailApi } from './setup.withGreenmail';

describeWithGreenMail('AI agent safety', () => {
  agentSafetyTests((user) => getGlobalGreenmailApi().getCredentials(user));
});
