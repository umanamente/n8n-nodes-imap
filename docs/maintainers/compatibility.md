[Maintainer resources](README.md)

# Compatibility and AI agent safety

Two groups depend on details of the node that are easy to change by accident.

- **Saved workflows** store the node version, the names of parameters and the values of options. They also read output fields by name.
- **AI agents** read the name and description of each tool, fill in parameters and act on the result. Email in a mailbox is written by strangers and can try to give the model orders.

The rules on this page keep both working. Tests enforce most of them.

## Rules for every change

1. **Don't rename or remove** a resource, an operation, a parameter, an option value or an output field. Add a new one instead.
2. **Don't change the behaviour of an existing node version.** A node in a saved workflow keeps its version, so it must behave the same after an update. If a default or behaviour has to change, [add a node version](#change-a-default-or-behaviour).
3. **Don't compare version numbers in operation code.** An operation reads parameters. `nodes/Imap/utils/NodeVersions.ts` is the only file that knows which version uses which default.
4. **Reuse the shared modules.** They hold the checks, so a new operation gets them without a second copy of the code.

| Need | Module in `nodes/Imap/utils/` |
| --- | --- |
| Read **Email UID** for an operation that changes messages | `EmailUidSelection.ts`: `emailUidSelectionParameters()` and `selectEmails()` |
| Read **Email UID** for an operation that reads one message | `EmailUidSelection.ts`: `singleEmailUidParameter()` and `getSingleEmailUid()` |
| Return a message to a workflow or an agent | `SimplifiedEmail.ts`: `buildSimplifiedEmail()` |
| Turn HTML into the text a person sees | `HtmlVisibleText.ts`: `htmlToVisibleText()` |
| Clean or cut text that a sender wrote | `UntrustedText.ts` |
| Give a setting a different default per node version | `NodeVersions.ts` |
| Tell whether a model defines a parameter | `AgentContext.ts`: `isModelDefinedParameter()` |

## Add an operation

Every operation in `nodes/Imap/operations/` declares these fields. `test/UnitTests/agents/OperationRegistry.test.ts` fails if one is missing.

| Field | Purpose |
| --- | --- |
| `operation.action` | A short sentence that starts with a verb, such as `Move an email`. n8n shows it in the node list and builds the tool description from it: `Move an email in IMAP`. Each operation needs its own. |
| `operation.description` | One sentence for the operation list in the node. |
| `effect` | `read`, `write` or `destructive`. Says what the operation can do to a mailbox. The table in the [AI agents guide](../users/ai-agents.md#operations-as-tools) is checked against it. |
| `returnsEmailContent` | Set it to `true` when the result contains anything a sender wrote, such as a subject, an address or message text. The result for an agent then carries the notice that this content is untrusted. |

Then:

1. If the operation takes **Email UID**, use the functions from the table above. Don't read the parameter directly.
2. Give every setting that limits what a model can do `noDataExpression: true`, and add its name to `AUTHOR_ONLY_PARAMETERS` in `OperationRegistry.test.ts`. A model fills in parameters through expressions, so it can't change such a setting.
3. Write error messages for a reader who can't see the node: say what was wrong, what to send instead and whether anything changed. n8n passes the message to the model.
4. Add a row to the table in `docs/users/ai-agents.md` and follow the [documentation rules](../../AGENTS.md#keep-documentation-in-sync).
5. [Update the contract fixtures](#contract-fixtures).

## Add a parameter

A saved node doesn't have the new parameter. n8n then uses the parameter's default, so the default must give the behaviour the node had before. If the new default should differ, treat the change as a [new behaviour](#change-a-default-or-behaviour).

## Change a default or behaviour

1. Make the behaviour selectable with a parameter or with a new value of an existing parameter.
2. Add the parameter to `VERSIONED_DEFAULTS` in `NodeVersions.ts`. Keep the old value for the existing versions and give the new value to the new version.
3. Add the new version to `NODE_VERSIONS`.
4. Declare the parameter with `versionedParameter()`. Older nodes then don't show it. Read it with `getVersionedParameter()`, which falls back to the default of the node's version. A behaviour that needs no setting has no parameter. Read it with `getVersionedBehaviour()`.
5. Record the contract of the new version. See the next section.
6. Describe the difference between the versions in the operation guide.

Use `sinceVersion()` for a parameter that only new versions show and `sinceVersionOrAsTool()` for one that an older **IMAP Tool** node needs too.

## Contract fixtures

`test/UnitTests/__fixtures__/node-contract.<node>.v<version>.json` records every operation with its parameters, types, defaults and option values. There is one file per node version, for the node and for the **IMAP Tool** variant that n8n derives from it. `test/UnitTests/NodeContract.test.ts` compares the node with these files.

- **"keeps everything that saved workflows rely on" fails**: the change removes or alters something. Don't edit the fixture. Restore the old behaviour or add a node version.
- **"matches the recorded contract" fails**: the change adds something compatible. Update the fixtures:

```bash
UPDATE_NODE_CONTRACT=true npx jest --selectProjects UnitTests --testPathPatterns NodeContract
```

The update writes only compatible changes. A fixture can grow, but it never loses an entry. Review the diff of the fixture files in your pull request like any other change.

## Message content is untrusted

Treat every value from a message as data from a stranger: subject, addresses, file names, headers and text.

- Send such text through `cleanHeaderText()` or `cleanMessageText()` before it reaches the simplified output. They remove invisible characters and keep header values on one line.
- Never let a value from a message choose a mailbox, a UID or an operation.
- When HTML is unclear, `htmlToVisibleText()` hides more instead of less. Text that a person can see and an agent can't does no harm. Hidden text that reaches an agent can.
- Keep the parser's work linear in the size of the input. `test/UnitTests/HtmlVisibleText.test.ts` runs hostile inputs with a time limit.

The checks for **Email UID** don't rely on the model behaving well. `test/SharedImap/AgentSafety.ts` plays a model that follows a hostile message and checks, on real IMAP servers, that the limits hold.

## Tests to run

```bash
npx jest --selectProjects UnitTests --testPathPatterns "NodeContract|NodeVersions|agents"
npx jest --selectProjects WithGreenmail WithDovecot --testPathPatterns AgentSafety   # requires Docker
```

[Test suites](../../test/README.md) · [Contributing](../../CONTRIBUTING.md)
