## [3.2.0](https://github.com/umanamente/n8n-nodes-imap/compare/v3.1.0...v3.2.0) (2026-12-26)

### Features

* **agents:** let AI agents use the node as a tool ([f203f3c](https://github.com/umanamente/n8n-nodes-imap/commit/f203f3c2d84579fd996323a451be15768dc58dd6))

### Bug Fixes

* **agents:** treat an empty search filter as no filter ([6d717a8](https://github.com/umanamente/n8n-nodes-imap/commit/6d717a89e96f0c8b7d0f9c99acb5e54db58d4e76))
* **debug:** report errors of a node in debug mode ([9655b22](https://github.com/umanamente/n8n-nodes-imap/commit/9655b22279792d0e95391e3325ec837b903a2a1e))
* **deps:** replace mailparser to resolve domutils security advisories ([d78d025](https://github.com/umanamente/n8n-nodes-imap/commit/d78d025d164820344ba6148a3d0e9df69f67f38d))
* **package:** ship libraries with the node so a running n8n can update it ([16b7314](https://github.com/umanamente/n8n-nodes-imap/commit/16b7314f6941332291e34dd8861ec3af4cc103ff))

## [3.1.0](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.6...v3.1.0) (2026-12-19)

### Features

* **email:** append email with configurable internal date and flags ([1e9c7d4](https://github.com/umanamente/n8n-nodes-imap/commit/1e9c7d40e5abcc8b5cc80f84d9bada149f802d0c)), closes [#156](https://github.com/umanamente/n8n-nodes-imap/issues/156)

## [3.0.6](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.5...v3.0.6) (2026-12-06)

### Bug Fixes

* **deps:** update cross-spawn and undici security patches ([#155](https://github.com/umanamente/n8n-nodes-imap/issues/155)) ([35840c8](https://github.com/umanamente/n8n-nodes-imap/commit/35840c81a4a5349c989cc418fc2e09a9cf8b0be6))

## [3.0.5](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.4...v3.0.5) (2026-11-13)

### Bug Fixes

* **imap:** preserve server reason on connection failure ([#154](https://github.com/umanamente/n8n-nodes-imap/issues/154)) ([66d0850](https://github.com/umanamente/n8n-nodes-imap/commit/66d08506903fe9624e40002c6dda00e35ca59fc1))

## [3.0.4](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.3...v3.0.4) (2026-10-26)

### Bug Fixes

* **imap:** require ImapFlow 2.2.1 for Strato searches ([#152](https://github.com/umanamente/n8n-nodes-imap/issues/152)) ([edae921](https://github.com/umanamente/n8n-nodes-imap/commit/edae92197c3fe7dd92f4babdd9c167d43ca4bbef))

## [3.0.3](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.2...v3.0.3) (2026-10-23)

### Bug Fixes

* **imap:** preserve IMAP results and isolate client diagnostics ([#149](https://github.com/umanamente/n8n-nodes-imap/issues/149)) ([987ce03](https://github.com/umanamente/n8n-nodes-imap/commit/987ce0307aee92c75fe33fa8af7a0789a7d33f47)), closes [#148](https://github.com/umanamente/n8n-nodes-imap/issues/148)

## [3.0.2](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.1...v3.0.2) (2026-10-23)

### Bug Fixes

* **deps:** update security dependencies and audit production packages ([#150](https://github.com/umanamente/n8n-nodes-imap/issues/150)) ([6346cb5](https://github.com/umanamente/n8n-nodes-imap/commit/6346cb50469b8b369e562bd012f1aa7fdb220985))

## [3.0.1](https://github.com/umanamente/n8n-nodes-imap/compare/v3.0.0...v3.0.1) (2026-09-13)

### Bug Fixes

* **email:** report actual streamed attachment byte size ([79f6e3a](https://github.com/umanamente/n8n-nodes-imap/commit/79f6e3a7dc7730751bbab7394c44e280622b852d))

## [3.0.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.17.1...v3.0.0) (2026-09-13)

### ⚠ BREAKING CHANGES

* **imap:** Node.js 20 or newer and n8n-workflow >=1.95.0 <3 are now required. Upgrade unsupported Node.js or n8n installations before updating the node.

### Bug Fixes

* **imap:** upgrade mail libraries and improve email reliability ([f8ccd59](https://github.com/umanamente/n8n-nodes-imap/commit/f8ccd599dbf80125b09f48ee9709bb72fcddfc9b))

## [2.17.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.17.0...v2.17.1) (2026-07-02)

### Bug Fixes

* **email:** preserve ImapFlow Set flags in Get Many output ([fc3d3d3](https://github.com/umanamente/n8n-nodes-imap/commit/fc3d3d31a55128e8c05707b6bdbe741ea45c6e38))

## [2.17.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.16.2...v2.17.0) (2026-03-10)

### Features

* add custom flag parameters in Get Emails ([8fbf19c](https://github.com/umanamente/n8n-nodes-imap/commit/8fbf19cf52640dc3044beb7aa5f82ef19f3c7905))

## [2.16.2](https://github.com/umanamente/n8n-nodes-imap/compare/v2.16.1...v2.16.2) (2026-03-10)

### Bug Fixes

* **deps:** Package updates ([#121](https://github.com/umanamente/n8n-nodes-imap/issues/121)) ([9204721](https://github.com/umanamente/n8n-nodes-imap/commit/92047212376b4a4773a7e874ed90738700970dbd))

## [2.16.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.16.0...v2.16.1) (2026-03-10)

### Bug Fixes

* **email:** limit fetched emails by UID search before fetch ([#120](https://github.com/umanamente/n8n-nodes-imap/issues/120)) ([c33a857](https://github.com/umanamente/n8n-nodes-imap/commit/c33a857c1f982b833e9de058b269ba136395b0a7)), closes [#114](https://github.com/umanamente/n8n-nodes-imap/issues/114) [#113](https://github.com/umanamente/n8n-nodes-imap/issues/113)

## [2.16.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.15.0...v2.16.0) (2026-01-08)

### Features

* **email:** add limit parameter to prevent memory issues with large mailboxes ([#108](https://github.com/umanamente/n8n-nodes-imap/issues/108)) ([636e0bf](https://github.com/umanamente/n8n-nodes-imap/commit/636e0bf64d9c167bf01b8ec0393425da7999847b))

## [2.15.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.14.1...v2.15.0) (2025-11-30)

### Features

* added support for custom imap flags like '$Label1' ([#104](https://github.com/umanamente/n8n-nodes-imap/issues/104)) ([30821f7](https://github.com/umanamente/n8n-nodes-imap/commit/30821f78c5a244e9792b7066cc5573df4ee3bf4b))

## [2.14.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.14.0...v2.14.1) (2025-11-18)

### Bug Fixes

* **credentials:** prevent "Server does not support STARTTLS" error when using N8N IMAP credentials without SSL if server doesn't support STARTTLS. ([586435a](https://github.com/umanamente/n8n-nodes-imap/commit/586435ad2259be65470d8e1cd381465856d2168b))

## [2.14.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.13.0...v2.14.0) (2025-11-09)

### Features

* add support for STARTTLS option in IMAP credentials and related components ([#100](https://github.com/umanamente/n8n-nodes-imap/issues/100)) ([8c71b7e](https://github.com/umanamente/n8n-nodes-imap/commit/8c71b7ef910d194b7eedac96196a1e81340f068d)), closes [#90](https://github.com/umanamente/n8n-nodes-imap/issues/90)

## [2.13.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.12.0...v2.13.0) (2025-11-02)

### Features

* improve error handling and data recovery in nodes ([#99](https://github.com/umanamente/n8n-nodes-imap/issues/99)) ([06925e2](https://github.com/umanamente/n8n-nodes-imap/commit/06925e2bab3ff43ed88e698d0f79b4e89de0ad54))

## [2.12.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.11.0...v2.12.0) (2025-10-28)

### Features

* added "N8N_NODES_DEBUG_ENABLED=true" env to enable debug output in the node ([126dfce](https://github.com/umanamente/n8n-nodes-imap/commit/126dfcef7552639008545d8c4546ba1e3405a8a4))
* enabled testing IMAP credentials ([ad36fce](https://github.com/umanamente/n8n-nodes-imap/commit/ad36fced71ca022a1743c2b644db5887af1c3cda))
* updated Imapflow version to 1.1.1 ([134cecb](https://github.com/umanamente/n8n-nodes-imap/commit/134cecbe56b348da3e576f056a6cf424c82b9f1d))

## [2.11.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.10.0...v2.11.0) (2025-10-27)

### Features

* added "Delete email" operation ([#93](https://github.com/umanamente/n8n-nodes-imap/issues/93)) ([62d4575](https://github.com/umanamente/n8n-nodes-imap/commit/62d45753735a5483b8d80199d4606d431e8d09ae))

## [2.10.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.9.0...v2.10.0) (2025-06-22)

### Features

* improved IMAP error catching. IMAP errors are displayed in N8N output, if available. ([2696424](https://github.com/umanamente/n8n-nodes-imap/commit/26964244a9782d55afb55e9983576c509fe4ff70))

## [2.9.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.8.0...v2.9.0) (2025-06-22)

### Features

* **Download as EML:** added uid to json output ([63226a8](https://github.com/umanamente/n8n-nodes-imap/commit/63226a8f088dc5d7dfafa35ae5dc61d45f4a1626)), closes [#73](https://github.com/umanamente/n8n-nodes-imap/issues/73)
* **Set Flags:** added uid to json output ([1a6a822](https://github.com/umanamente/n8n-nodes-imap/commit/1a6a8227df5d87d73b9ebeaa9a234586d9710b71)), closes [#68](https://github.com/umanamente/n8n-nodes-imap/issues/68)

### Bug Fixes

* **Download Attachment:** correctly display and download attachments from emails with single part without partID ([dd62b49](https://github.com/umanamente/n8n-nodes-imap/commit/dd62b499efb1a51c4673cd1712f7f87c24d123a2)), closes [#71](https://github.com/umanamente/n8n-nodes-imap/issues/71)
* **Get Emails:** displaying attachment info correctly if there is only 1 item in Body Structure ([e50a27c](https://github.com/umanamente/n8n-nodes-imap/commit/e50a27c74e6035a96ce51586d60748c6cc6b3e72))

## [2.8.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.7.1...v2.8.0) (2025-05-26)

### Features

* if "Text Content" or "HTML Content" requested, but not present in the email, output NULL in the corresponding fields ([cdd1bcd](https://github.com/umanamente/n8n-nodes-imap/commit/cdd1bcd4ea5eef913e38f3fe1d6a3b4d2d3977f3))

## [2.7.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.7.0...v2.7.1) (2025-05-26)

### Bug Fixes

* Could not get parameter "includeInlineAttachments" error when "All Attachments" is false ([b74fbe3](https://github.com/umanamente/n8n-nodes-imap/commit/b74fbe31567afe27c77485e45450b017b6bdbb1d))

## [2.7.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.6.1...v2.7.0) (2025-04-21)

### Features

* add option to include inline attachments in "download attachments" operation ([5d97f9f](https://github.com/umanamente/n8n-nodes-imap/commit/5d97f9f3beddc0332623de9b028472df9239d54e))

## [2.6.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.6.0...v2.6.1) (2025-04-14)

### Bug Fixes

* uidMap is optional ([a24b81e](https://github.com/umanamente/n8n-nodes-imap/commit/a24b81ef048f81f5ad7b1765e39a29a28ddaf9ff))

## [2.6.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.5.0...v2.6.0) (2025-04-14)

### Features

* added "Download as EML" operation ([aab6e46](https://github.com/umanamente/n8n-nodes-imap/commit/aab6e46de50666c5be68ee2217b201f888e77742))

## [2.5.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.4.3...v2.5.0) (2025-03-08)

### Features

* added 'mailboxPath' to Email items output ([dbda35f](https://github.com/umanamente/n8n-nodes-imap/commit/dbda35f4f9cc9b770318343e5181a63a6d57dcad))

## [2.4.3](https://github.com/umanamente/n8n-nodes-imap/compare/v2.4.2...v2.4.3) (2025-02-25)

### Bug Fixes

* issues with RFC822 content composition, ([bb54fc1](https://github.com/umanamente/n8n-nodes-imap/commit/bb54fc16b9571e0b179bdfaaa28d81b8735854cb))

## [2.4.2](https://github.com/umanamente/n8n-nodes-imap/compare/v2.4.1...v2.4.2) (2024-12-05)

### Bug Fixes

* fixed issue with reading emails from specific IMAP servers (Xeams) ([5687b2e](https://github.com/umanamente/n8n-nodes-imap/commit/5687b2e41fff5dd2e63d3d3eb7f8c982b5576dc4))

## [2.4.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.4.0...v2.4.1) (2024-10-31)

### Bug Fixes

* "Mailbox Create" operation used incorrect input parameters resulting in failure to create mailbox ([d38d029](https://github.com/umanamente/n8n-nodes-imap/commit/d38d02965d74873e547883921647b2280fa08e7b))

## [2.4.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.3.0...v2.4.0) (2024-10-15)

### Features

* add "UID" to search filters in "Get Emails" operation ([fa0260e](https://github.com/umanamente/n8n-nodes-imap/commit/fa0260e2fb734cec8ca12887376d9c539f8cbf61))

## [2.3.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.2.0...v2.3.0) (2024-09-04)

### Features

* **email:** Add Copy operation ([12653d4](https://github.com/umanamente/n8n-nodes-imap/commit/12653d443cce0875c017430bd8b62822af46d612))

## [2.2.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.1.1...v2.2.0) (2024-08-15)

### Features

* **mailbox:** add "Get Quota" operation ([62abb23](https://github.com/umanamente/n8n-nodes-imap/commit/62abb2377e345ce1c13a9eadedbe6454025894b1))

## [2.1.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.1.0...v2.1.1) (2024-07-27)

### Bug Fixes

* **create draft:** make field "Text" multiline ([131e777](https://github.com/umanamente/n8n-nodes-imap/commit/131e7775478a111bdf08036300396d54c3242c1f))

## [2.1.0](https://github.com/umanamente/n8n-nodes-imap/compare/v2.0.1...v2.1.0) (2024-07-27)

### Features

* "create email draft" operation ([81e673f](https://github.com/umanamente/n8n-nodes-imap/commit/81e673f52306d1766d89ea807e24434ea09e0f4f))

## [2.0.1](https://github.com/umanamente/n8n-nodes-imap/compare/v2.0.0...v2.0.1) (2024-07-12)


### Bug Fixes

* "Credentials not found" error when using mailbox autocompletion with N8N IMAP credentials ([1f9977b](https://github.com/umanamente/n8n-nodes-imap/commit/1f9977ba32bdf345a4663187f4594e5086b79b83))

## [2.0.0](https://github.com/umanamente/n8n-nodes-imap/compare/v1.3.1...v2.0.0) (2024-06-12)


### ⚠ BREAKING CHANGES

* **attachments:** The downloadAttachment node output is changed. Each output item could now contain multiple binary fields named "attachment_0", "attachment_1", etc.
Previously, there was only one binary field per output item named "attachment".

### Features

* **attachments:** add option to download all attachments or a comma-separated list of attachment IDs ([2c7a353](https://github.com/umanamente/n8n-nodes-imap/commit/2c7a353bbc03b8da311cac6468917924c56d30db))

## [1.3.1](https://github.com/umanamente/n8n-nodes-imap/compare/v1.3.0...v1.3.1) (2024-05-30)


### Bug Fixes

* Check if IMAP server returned empty email content ([53a5ed3](https://github.com/umanamente/n8n-nodes-imap/commit/53a5ed3902fcf855b9a889ee9723a56aff26f1ec))

## [1.3.0](https://github.com/umanamente/n8n-nodes-imap/compare/v1.2.3...v1.3.0) (2024-05-27)


### Features

* option to include email headers ([c3d89bb](https://github.com/umanamente/n8n-nodes-imap/commit/c3d89bb3349f1160c0d73f676bc57137fba2fb0b))
* option to include specific headers only ([f7c36dc](https://github.com/umanamente/n8n-nodes-imap/commit/f7c36dc3db86c036e86ea532d83d1f8c492cce3c))


### Bug Fixes

* close IMAP connection gracefully after use ([b2d4bc3](https://github.com/umanamente/n8n-nodes-imap/commit/b2d4bc3db862f7fb87803e42eecfbdf7edd2e9d6))
* fix text and HTML email content conversion ([102dea9](https://github.com/umanamente/n8n-nodes-imap/commit/102dea92c9709879b72a4475ed83135fd23d80ea))
* retrieve HTML or Text content correctly for single-part messages ([87a94f9](https://github.com/umanamente/n8n-nodes-imap/commit/87a94f90ee4756dfe2e6da94fb6232d65a6d339a))

## [1.2.3](https://github.com/umanamente/n8n-nodes-imap/compare/v1.2.2...v1.2.3) (2024-02-14)


### Bug Fixes

* Don't terminate multiple items processing if a handler returned no data ([b46f86d](https://github.com/umanamente/n8n-nodes-imap/commit/b46f86d7b7fbe95306b389dc4cb0d357ed394f5f))

## [1.2.2](https://github.com/umanamente/n8n-nodes-imap/compare/v1.2.1...v1.2.2) (2024-02-14)


### Bug Fixes

* **dependabot:** NPM IP package vulnerable to Server-Side Request Forgery (SSRF) attacks ([3395bf9](https://github.com/umanamente/n8n-nodes-imap/commit/3395bf9f80653da6d2dd99fe0ff91595129fe732))

## [1.2.1](https://github.com/umanamente/n8n-nodes-imap/compare/v1.2.0...v1.2.1) (2024-02-14)


### Bug Fixes

* If IMAP node had multiple items as input, only first one was processed ([#5](https://github.com/umanamente/n8n-nodes-imap/issues/5)) ([8c78e20](https://github.com/umanamente/n8n-nodes-imap/commit/8c78e2024b9bc893049892a3d67aa737fde705cd))

## [1.2.0](https://github.com/umanamente/n8n-nodes-imap/compare/v1.1.1...v1.2.0) (2024-02-11)


### Features

* support credentials from core N8N IMAP Trigger node ([5959ca1](https://github.com/umanamente/n8n-nodes-imap/commit/5959ca1389a2e8dec589c613e2c363dd2c1b5818))

## [1.1.1](https://github.com/umanamente/n8n-nodes-imap/compare/v1.1.0...v1.1.1) (2024-01-07)


### Bug Fixes

* Checking for credentials problem during login and displaying server error message if failed ([6207a80](https://github.com/umanamente/n8n-nodes-imap/commit/6207a80f1ebed1ea311fb3ed15bf4cc53caf5866))
* Don't show "Cannot read properties of undefined (reading 'filename')" error if IMAP server hadn't returned attachment data ([5d306ad](https://github.com/umanamente/n8n-nodes-imap/commit/5d306ad143e93fd2c769e17e40a56c329a1a74de))

## [1.1.0](https://github.com/umanamente/n8n-nodes-imap/compare/v1.0.1...v1.1.0) (2023-12-31)


### Features

* Added "Set Flags" operation ([97c1166](https://github.com/umanamente/n8n-nodes-imap/commit/97c116670b0773dfa5c1356d78b5dc3cebf09333))

## [1.0.1](https://github.com/umanamente/n8n-nodes-imap/compare/v1.0.0...v1.0.1) (2023-12-30)


### Bug Fixes

* Mailboxes in "select mailbox" fields are loading correctly (fixed credential retrieval) ([0c48cc4](https://github.com/umanamente/n8n-nodes-imap/commit/0c48cc4772e04ce64a5656c50cd897d156709e55))
