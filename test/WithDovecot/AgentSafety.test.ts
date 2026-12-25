import { agentSafetyTests } from '../SharedImap/AgentSafety';
import { getDovecotCredentials, shouldSkipDovecotTests } from './credentials';

const describeWithDovecot = shouldSkipDovecotTests() ? describe.skip : describe;
describeWithDovecot('AI agent safety', () => {
  agentSafetyTests(getDovecotCredentials);
});
