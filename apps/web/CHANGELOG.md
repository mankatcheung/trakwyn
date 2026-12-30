# Changelog

## [0.26.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.25.0...web-v0.26.0) (2026-12-30)


### Features

* add stage 1 admin portal registered users list (JEF-196) ([#1799](https://github.com/mankatcheung/trakwyn/issues/1799)) ([96ed40f](https://github.com/mankatcheung/trakwyn/commit/96ed40fe5a6c5ff997da8db1b5f6cb92f5b10d60))
* **admin:** display user plan tier and allow safe admin plan upgrades (JEF-753) ([#1804](https://github.com/mankatcheung/trakwyn/issues/1804)) ([4881413](https://github.com/mankatcheung/trakwyn/commit/4881413d1d792608fc800a8f8e5eea0a171e8e6b))
* **web:** add an articles section for job-search advice (JEF-722) ([#1819](https://github.com/mankatcheung/trakwyn/issues/1819)) ([36a240c](https://github.com/mankatcheung/trakwyn/commit/36a240cc0e1965d838fa7a296dc624fe6537c794))
* **web:** add Claude app, ChatGPT and Gemini MCP setup guides (JEF-756) ([#1823](https://github.com/mankatcheung/trakwyn/issues/1823)) ([76efdec](https://github.com/mankatcheung/trakwyn/commit/76efdec62db1cc1a54efa5a2903559c4f7262bc8))


### Bug Fixes

* **ci:** pin Playwright jobs to ubuntu-24.04 and deflake InterviewQuestionsPanel test ([#1801](https://github.com/mankatcheung/trakwyn/issues/1801)) ([2ed3684](https://github.com/mankatcheung/trakwyn/commit/2ed3684e203717345bf31d16498b7b85ecc87881))

## [0.25.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.24.0...web-v0.25.0) (2026-12-10)


### Features

* **web:** add an MCP section with downloadable agent skills to the landing page (JEF-733) ([#1750](https://github.com/mankatcheung/trakwyn/issues/1750)) ([1da9d0c](https://github.com/mankatcheung/trakwyn/commit/1da9d0c0d21009127e87c5889fc2c201f729ae0b))
* **web:** lead the landing hero and AI demo with tailored resumes (JEF-735) ([#1755](https://github.com/mankatcheung/trakwyn/issues/1755)) ([85bbbea](https://github.com/mankatcheung/trakwyn/commit/85bbbeafeca18952d9fe3b033ce524e9efb118c0))


### Bug Fixes

* **api:** one origin allowlist for CORS and a guard on cookie writes (JEF-746) ([#1782](https://github.com/mankatcheung/trakwyn/issues/1782)) ([5459196](https://github.com/mankatcheung/trakwyn/commit/5459196ab3b2e2ea2225627079b555461fc0eb23))

## [0.24.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.23.0...web-v0.24.0) (2026-12-06)


### Features

* page the assistant chat history, loading older messages on scroll-up (JEF-730) ([#1741](https://github.com/mankatcheung/trakwyn/issues/1741)) ([ae83b64](https://github.com/mankatcheung/trakwyn/commit/ae83b6482ddf6f741b6ba0f92f3501eba47daa7a))
* paginate an application's activity log on the API, web and mobile (JEF-732) ([#1747](https://github.com/mankatcheung/trakwyn/issues/1747)) ([e6a1f88](https://github.com/mankatcheung/trakwyn/commit/e6a1f88db6b555a879232e7762059ec3674aa971))

## [0.23.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.22.0...web-v0.23.0) (2026-12-04)


### Features

* **web:** add a start-free call to action to shared summary pages (JEF-720) ([#1737](https://github.com/mankatcheung/trakwyn/issues/1737)) ([a605e1c](https://github.com/mankatcheung/trakwyn/commit/a605e1ca90615b5c970534edc120938a53a89c82))
* **web:** target "job application tracker" in titles, enrich JSON-LD, add /llms.txt (JEF-718) ([#1736](https://github.com/mankatcheung/trakwyn/issues/1736)) ([d92ab26](https://github.com/mankatcheung/trakwyn/commit/d92ab26cc7b30c9a41b6714f40dc87a16d394021))


### Bug Fixes

* **web:** stop requiring a minimum number of guide backlog topics ([#1733](https://github.com/mankatcheung/trakwyn/issues/1733)) ([49eb573](https://github.com/mankatcheung/trakwyn/commit/49eb5739e8ef46ad3ca5af9be65f6a9ccf4fdd5b))

## [0.22.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.21.1...web-v0.22.0) (2026-12-02)


### Features

* **web:** pin the application list and calendar toolbars on mobile ([#1695](https://github.com/mankatcheung/trakwyn/issues/1695)) ([b27ccaf](https://github.com/mankatcheung/trakwyn/commit/b27ccaf1aedad211dbd05706828762ff31462867))
* **web:** server-render the signed-in app frame while the app loads ([#1665](https://github.com/mankatcheung/trakwyn/issues/1665)) ([62f8446](https://github.com/mankatcheung/trakwyn/commit/62f8446eb7b0d2e5da608b06fff16d77c1cc3ee9))


### Bug Fixes

* **web:** accept the space-delimited MCP scope the API already accepts ([#1692](https://github.com/mankatcheung/trakwyn/issues/1692)) ([abe5dbc](https://github.com/mankatcheung/trakwyn/commit/abe5dbcef9294644e8c7852ce4d8d77dc87fc54e))
* **web:** frame the phone hero screenshot as a device on narrow screens ([#1664](https://github.com/mankatcheung/trakwyn/issues/1664)) ([2104fa7](https://github.com/mankatcheung/trakwyn/commit/2104fa7637ad94b2d6cb9d92e9f12c803955f413))
* **web:** keep the pinned toolbars pinned at tablet and desktop widths (JEF-708) ([#1698](https://github.com/mankatcheung/trakwyn/issues/1698)) ([41d1242](https://github.com/mankatcheung/trakwyn/commit/41d124283a98bfa778c1e21c03e6b003be62b5a7))
* **web:** show an invalid MCP authorization request instead of a route error ([#1691](https://github.com/mankatcheung/trakwyn/issues/1691)) ([2a264ef](https://github.com/mankatcheung/trakwyn/commit/2a264ef73ab633accaff6978206555bd64a75455))
* **web:** show the progress-bar track and fill finished bars green (JEF-695) ([#1667](https://github.com/mankatcheung/trakwyn/issues/1667)) ([52191e4](https://github.com/mankatcheung/trakwyn/commit/52191e42dfb666a334854bac4c26517da9a372d1))
* **web:** stop reporting the shortcut cheat sheet's stale-chunk preload as an error ([#1690](https://github.com/mankatcheung/trakwyn/issues/1690)) ([b44103c](https://github.com/mankatcheung/trakwyn/commit/b44103c8b33406eb746828c32c568a0d0fbd4c1a))

## [0.21.1](https://github.com/mankatcheung/trakwyn/compare/web-v0.21.0...web-v0.21.1) (2026-11-25)


### Miscellaneous Chores

* **web:** Synchronize server versions

## [0.21.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.20.0...web-v0.21.0) (2026-11-25)


### Features

* align emails, guide screenshots, done page and mobile header with the new look (JEF-687) ([#1640](https://github.com/mankatcheung/trakwyn/issues/1640)) ([dc326d2](https://github.com/mankatcheung/trakwyn/commit/dc326d254d5b4700be7e2d8bb9fcf195a88182e9))
* **web:** believable screenshot data, matching social card, phone crops and tighter spacing (JEF-684) ([#1634](https://github.com/mankatcheung/trakwyn/issues/1634)) ([60d144a](https://github.com/mankatcheung/trakwyn/commit/60d144a3b94c57b4f8a7db1c8b8a38bd012eaab6))
* **web:** give the pricing page one recommended option and fold away the fine print (JEF-679) ([#1626](https://github.com/mankatcheung/trakwyn/issues/1626)) ([eba0c36](https://github.com/mankatcheung/trakwyn/commit/eba0c36c523a46328dcc6fcab3b67d8b72408045))
* **web:** lead the landing and features heroes with a larger product view (JEF-675) ([#1616](https://github.com/mankatcheung/trakwyn/issues/1616)) ([a9e7cb0](https://github.com/mankatcheung/trakwyn/commit/a9e7cb005cb44e719ad31ade512a7d9f12a91504))
* **web:** move How it works up the landing page, after the AI demo (JEF-677) ([#1624](https://github.com/mankatcheung/trakwyn/issues/1624)) ([b4abe81](https://github.com/mankatcheung/trakwyn/commit/b4abe8169d0cb3de9f763d1438959ad215052ab5))
* **web:** move the setup guide link from the marketing header to Guides (JEF-678) ([#1625](https://github.com/mankatcheung/trakwyn/issues/1625)) ([16f8ddc](https://github.com/mankatcheung/trakwyn/commit/16f8ddc3a6c017e7daf3a7ab6e08c3e508712366))
* **web:** name the feature in marketing links and add an FAQ to /features (JEF-680) ([#1627](https://github.com/mankatcheung/trakwyn/issues/1627)) ([7a1d8a1](https://github.com/mankatcheung/trakwyn/commit/7a1d8a19d4eba2bce9e26f89262e72eab806d63f))
* **web:** quieter tags, one status colour per board card, email forms under Security (JEF-686) ([#1638](https://github.com/mankatcheung/trakwyn/issues/1638)) ([c052072](https://github.com/mankatcheung/trakwyn/commit/c05207270381eff693543433e4b381769d7e2291))
* **web:** send security headers and a report-only CSP (JEF-685) ([#1637](https://github.com/mankatcheung/trakwyn/issues/1637)) ([d5058b4](https://github.com/mankatcheung/trakwyn/commit/d5058b4deffbd1a5c39dd954954caa79366c45d7))
* **web:** vary the features pages' layout rhythm and share one closing CTA (JEF-676) ([#1623](https://github.com/mankatcheung/trakwyn/issues/1623)) ([ecd150b](https://github.com/mankatcheung/trakwyn/commit/ecd150b3fad980366a49b162f620227fe342a9c5))


### Performance Improvements

* **web:** preload the hero screenshot for the visitor's colour scheme (JEF-682) ([#1630](https://github.com/mankatcheung/trakwyn/issues/1630)) ([e51423c](https://github.com/mankatcheung/trakwyn/commit/e51423cd2a247c1090d8c04480f925a3cb68ddd3))

## [0.20.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.19.0...web-v0.20.0) (2026-11-19)


### Features

* **web:** keep the language in localStorage only, not in portal URLs (JEF-654) ([#1570](https://github.com/mankatcheung/trakwyn/issues/1570)) ([057004a](https://github.com/mankatcheung/trakwyn/commit/057004a2b7f02cf45a8812aa75323cd19c886d66))
* **web:** move the marketing theme toggle from the header to the footer (JEF-655) ([#1569](https://github.com/mankatcheung/trakwyn/issues/1569)) ([bcd123c](https://github.com/mankatcheung/trakwyn/commit/bcd123c25555cc2f176b716ba754417fb3f570c8))
* **web:** serve the marketing pages per locale so Chinese can be indexed (JEF-653) ([#1565](https://github.com/mankatcheung/trakwyn/issues/1565)) ([e4d0cc5](https://github.com/mankatcheung/trakwyn/commit/e4d0cc5d6eeddecb736bbbb20b90df7f52c8e3c2))

## [0.19.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.18.0...web-v0.19.0) (2026-11-18)


### Features

* **web:** convert the offers queries to typed codegen documents (JEF-637) ([#1531](https://github.com/mankatcheung/trakwyn/issues/1531)) ([c30f584](https://github.com/mankatcheung/trakwyn/commit/c30f584fadbfe52a4710ce38642ac850759defd6))
* **web:** delete profile items behind an undo toast (JEF-625) ([#1502](https://github.com/mankatcheung/trakwyn/issues/1502)) ([8e2614c](https://github.com/mankatcheung/trakwyn/commit/8e2614caab1d77e1dbab7785184775804968c0bd))
* **web:** read typed codegen documents from .ts files and convert the dashboard queries (JEF-637) ([#1529](https://github.com/mankatcheung/trakwyn/issues/1529)) ([dd04caa](https://github.com/mankatcheung/trakwyn/commit/dd04caafb7015c52937466992476eead0e819b9e))
* **web:** show a saving state on the note edit Save button (JEF-626) ([#1503](https://github.com/mankatcheung/trakwyn/issues/1503)) ([09a1ed8](https://github.com/mankatcheung/trakwyn/commit/09a1ed89bb30c60d00ee050fc022f2a1e514d881))


### Bug Fixes

* **web:** wait for the resend countdown's interval before moving the clock ([#1560](https://github.com/mankatcheung/trakwyn/issues/1560)) ([507a6ba](https://github.com/mankatcheung/trakwyn/commit/507a6ba573c462f7c485bc68348a199d22685437))

## [0.18.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.17.0...web-v0.18.0) (2026-11-17)


### Features

* enable the React Compiler in the web app (JEF-610) ([#1468](https://github.com/mankatcheung/trakwyn/issues/1468)) ([7650342](https://github.com/mankatcheung/trakwyn/commit/765034295595490d8f5809e7dfde6ff5ea3eb0b2))
* keep section state and use a transition on the application detail page (JEF-611) ([#1471](https://github.com/mankatcheung/trakwyn/issues/1471)) ([dbd1c57](https://github.com/mankatcheung/trakwyn/commit/dbd1c57dd674f65c6af8fd2dba854e9578ff27bf))
* React 19 form actions for the profile, API-key, step-up and MCP forms, plus data and form rules (JEF-612) ([#1473](https://github.com/mankatcheung/trakwyn/issues/1473)) ([e9d1aa8](https://github.com/mankatcheung/trakwyn/commit/e9d1aa8119e6d1cb7c9a401c6f121e179a7716cb))


### Bug Fixes

* destroy editors in the selectionRange test so CI stops failing on a stray timer ([#1474](https://github.com/mankatcheung/trakwyn/issues/1474)) ([eb69d67](https://github.com/mankatcheung/trakwyn/commit/eb69d67536606d8454761bb654c1c71447cf5288))
* **web:** add profile form placeholders and pair date fields (JEF-614) ([#1488](https://github.com/mankatcheung/trakwyn/issues/1488)) ([0c18d14](https://github.com/mankatcheung/trakwyn/commit/0c18d143e11248e68a42b57f4f4b0b3974bf9e59))
* **web:** hold the verify request open in the step-up double click test ([#1496](https://github.com/mankatcheung/trakwyn/issues/1496)) ([209188b](https://github.com/mankatcheung/trakwyn/commit/209188b4d86b686529d017c414b45fa1044f51f7))
* **web:** wait for the Add button after a failed certification save ([#1497](https://github.com/mankatcheung/trakwyn/issues/1497)) ([d3396a5](https://github.com/mankatcheung/trakwyn/commit/d3396a5abecc84f55b971e39ad5cd8cbb5da9526))

## [0.17.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.16.0...web-v0.17.0) (2026-11-16)


### Features

* add certifications and languages to the profile and the generated resume (JEF-592) ([#1444](https://github.com/mankatcheung/trakwyn/issues/1444)) ([260d027](https://github.com/mankatcheung/trakwyn/commit/260d027261fda9590fc0330aee1d0c289d9e0eaf))
* add projects and awards to the profile and the generated resume (JEF-592) ([#1445](https://github.com/mankatcheung/trakwyn/issues/1445)) ([04b6826](https://github.com/mankatcheung/trakwyn/commit/04b68267f08cf057eb340bd5e9381d9bec111cb2))
* **api:** add a PostHog server client behind an IAiAnalytics port (JEF-566) ([#1380](https://github.com/mankatcheung/trakwyn/issues/1380)) ([3802658](https://github.com/mankatcheung/trakwyn/commit/3802658762e6379462bbd945bf202784aef41652))
* ask the user about missing requirements and missing numbers for a resume (JEF-594) ([#1441](https://github.com/mankatcheung/trakwyn/issues/1441)) ([96860a3](https://github.com/mankatcheung/trakwyn/commit/96860a337ca48c9ee8917f713c316dc41853cca9))
* draft history with restore and a snapshot before the AI replaces the document (JEF-584) ([#1415](https://github.com/mankatcheung/trakwyn/issues/1415)) ([48d94b5](https://github.com/mankatcheung/trakwyn/commit/48d94b553fa702b7c7942bcab68676fc7ea12a38))
* import projects, certifications, awards and languages from a CV (JEF-592) ([#1446](https://github.com/mankatcheung/trakwyn/issues/1446)) ([7559e91](https://github.com/mankatcheung/trakwyn/commit/7559e91f935a6d86453808f6d010654c6ff638df))
* read a posting's requirements once and tailor resumes against them (JEF-593) ([#1440](https://github.com/mankatcheung/trakwyn/issues/1440)) ([7f57cc2](https://github.com/mankatcheung/trakwyn/commit/7f57cc22054b01559c067952599a57a06a9d827c))
* show the interview rate of generated resumes and report it by prompt version (JEF-598) ([#1447](https://github.com/mankatcheung/trakwyn/issues/1447)) ([f44a3be](https://github.com/mankatcheung/trakwyn/commit/f44a3befcd5138350b52543477ac8fc1944e49cd))
* store the full job posting text and tailor resumes, match and letters from it (JEF-591) ([#1437](https://github.com/mankatcheung/trakwyn/issues/1437)) ([4989a4d](https://github.com/mankatcheung/trakwyn/commit/4989a4dab6c219aed004178de94d497f9fef6322))
* tables and text highlight in the document editor and the PDF export (JEF-582) ([#1419](https://github.com/mankatcheung/trakwyn/issues/1419)) ([f7a0dd5](https://github.com/mankatcheung/trakwyn/commit/f7a0dd50d3faeb88b0f43fd1065739900523eefd))
* text alignment (left, center, right) in the editor and the PDF export (JEF-578) ([#1414](https://github.com/mankatcheung/trakwyn/issues/1414)) ([2505dd5](https://github.com/mankatcheung/trakwyn/commit/2505dd5387dc2de69fcbb2e80d6d076cecb7ec03))
* **web:** ATS-friendliness hints for resumes in the document editor (JEF-585) ([#1412](https://github.com/mankatcheung/trakwyn/issues/1412)) ([46915a5](https://github.com/mankatcheung/trakwyn/commit/46915a5a96142adbb3184c478e2dc016ef0a81f7))
* **web:** draw the document editor on a page that matches the PDF (JEF-581) ([#1418](https://github.com/mankatcheung/trakwyn/issues/1418)) ([3f7c437](https://github.com/mankatcheung/trakwyn/commit/3f7c437c4cdffa1cbc5952414794fdaf7c2ad997))
* **web:** explicit spellcheck and a switchable document language in the editor (JEF-579) ([#1417](https://github.com/mankatcheung/trakwyn/issues/1417)) ([9deda69](https://github.com/mankatcheung/trakwyn/commit/9deda692ea2d9bdff4004b524dcc0fd99ccedca2))
* **web:** find and replace inside the document editor (JEF-580) ([#1413](https://github.com/mankatcheung/trakwyn/issues/1413)) ([602497e](https://github.com/mankatcheung/trakwyn/commit/602497e7dce5d3121ca810e511bc5d05a7c5a853))
* **web:** floating bubble menu for the current selection in the document editor (JEF-574) ([#1408](https://github.com/mankatcheung/trakwyn/issues/1408)) ([#1409](https://github.com/mankatcheung/trakwyn/issues/1409)) ([392ac3d](https://github.com/mankatcheung/trakwyn/commit/392ac3dfcaaee77c74a36512b14120b3335da077))
* **web:** full formatting toolbar for the document editor (JEF-573) ([#1406](https://github.com/mankatcheung/trakwyn/issues/1406)) ([#1407](https://github.com/mankatcheung/trakwyn/issues/1407)) ([afb0891](https://github.com/mankatcheung/trakwyn/commit/afb0891d554e889188ca2d003c52780276c07053))
* **web:** inline AI actions on a selection with accept / reject (JEF-583) ([#1420](https://github.com/mankatcheung/trakwyn/issues/1420)) ([9b14de0](https://github.com/mankatcheung/trakwyn/commit/9b14de03af473d6aefff5310e438b034f94a2d2c))
* **web:** placeholder and a live word and character count in the document editor (JEF-576) ([#1411](https://github.com/mankatcheung/trakwyn/issues/1411)) ([d83784d](https://github.com/mankatcheung/trakwyn/commit/d83784df9417d25ba28a8ca910d760ccc675750c))
* **web:** slash command menu to insert blocks in the document editor (JEF-575) ([#1410](https://github.com/mankatcheung/trakwyn/issues/1410)) ([9484601](https://github.com/mankatcheung/trakwyn/commit/94846018eaa19d36d394651cd48f5fa950882333))
* **web:** visible save state with retry in the document editor (JEF-577) ([#1416](https://github.com/mankatcheung/trakwyn/issues/1416)) ([402c08d](https://github.com/mankatcheung/trakwyn/commit/402c08d7a64fba68d7328c102b28deb27c6557ac))

## [0.16.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.15.0...web-v0.16.0) (2026-11-12)


### Features

* pin the privacy policy's AI data-handling claims to code and link each provider's data use (JEF-549) ([#1337](https://github.com/mankatcheung/trakwyn/issues/1337)) ([f40ff2a](https://github.com/mankatcheung/trakwyn/commit/f40ff2a37180b83dc557dfa436b390f8aba6f1ee))
* thumbs up/down on AI output (JEF-547) ([#1334](https://github.com/mankatcheung/trakwyn/issues/1334)) ([e248ab2](https://github.com/mankatcheung/trakwyn/commit/e248ab2bfa452f5e01631214429cddf1cdc7faf6))

## [0.15.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.14.0...web-v0.15.0) (2026-11-09)


### Miscellaneous Chores

* **web:** Synchronize server versions

## [0.14.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.13.0...web-v0.14.0) (2026-11-09)


### Features

* add Tavily web search to company briefings for Pro users (JEF-538) ([#1310](https://github.com/mankatcheung/trakwyn/issues/1310)) ([98112ae](https://github.com/mankatcheung/trakwyn/commit/98112ae1aaffd8be3b129d63fb9b8a4035f6a027))
* draft guides and check them weekly with Claude Code scheduled tasks (JEF-533) ([#1305](https://github.com/mankatcheung/trakwyn/issues/1305)) ([898bc19](https://github.com/mankatcheung/trakwyn/commit/898bc19ecf424e23e91e363b974253f2c6a4f3b9))
* ground company briefings in the company's own site and show sources (JEF-475) ([#1308](https://github.com/mankatcheung/trakwyn/issues/1308)) ([a6b2352](https://github.com/mankatcheung/trakwyn/commit/a6b235284a03ed978e82a6d81a7820a241cff276))
* **web:** run each guide as a Playwright script that checks its steps and takes its screenshots (JEF-532) ([#1306](https://github.com/mankatcheung/trakwyn/issues/1306)) ([3c85963](https://github.com/mankatcheung/trakwyn/commit/3c859630e2bacc09e3e96e433f1820b8f218ec93))


### Performance Improvements

* **web:** cut the dashboard's API waves after sign-in from four to two (JEF-535) ([#1300](https://github.com/mankatcheung/trakwyn/issues/1300)) ([2d7141e](https://github.com/mankatcheung/trakwyn/commit/2d7141e87804839271b791b536e3bf4b30c88af2))
* **web:** lazy-load the app shell's on-demand UI and unblock route code splitting (JEF-537) ([#1304](https://github.com/mankatcheung/trakwyn/issues/1304)) ([2683cad](https://github.com/mankatcheung/trakwyn/commit/2683cad4e79d35845d3adf3b182ac781134f6348))

## [0.13.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.12.0...web-v0.13.0) (2026-11-08)


### Features

* add an AI helper with user prompts to the resume and cover letter editor (JEF-506) ([#1233](https://github.com/mankatcheung/trakwyn/issues/1233)) ([ae6ec42](https://github.com/mankatcheung/trakwyn/commit/ae6ec428607a9317d9a26e79ac1b702e649ca4ff))
* add user prompts and AI credit meters to mock interview and company briefing (JEF-507) ([#1239](https://github.com/mankatcheung/trakwyn/issues/1239)) ([1d8b43e](https://github.com/mankatcheung/trakwyn/commit/1d8b43edc39ee1eaa5f4ec282ba787bc74ea6a80))
* show the AI credits meter by the chat composer on web and mobile (JEF-511) ([#1248](https://github.com/mankatcheung/trakwyn/issues/1248)) ([186e104](https://github.com/mankatcheung/trakwyn/commit/186e104dea8815b8200e06479f0871c67ec48a12))
* store phone, location and profile links and add them to generated resumes (JEF-527) ([#1285](https://github.com/mankatcheung/trakwyn/issues/1285)) ([b1ee75c](https://github.com/mankatcheung/trakwyn/commit/b1ee75c29ef0f8d0cdea28731e4a973462cf3519))
* **web:** add a Markdown-based Guides section to the marketing site (JEF-531) ([#1293](https://github.com/mankatcheung/trakwyn/issues/1293)) ([46ec8c8](https://github.com/mankatcheung/trakwyn/commit/46ec8c8ae729426e9187d6d2b945e45cc6ca6745))
* **web:** add a script that captures app screenshots from the seeded demo account (JEF-528) ([#1287](https://github.com/mankatcheung/trakwyn/issues/1287)) ([fd8b096](https://github.com/mankatcheung/trakwyn/commit/fd8b0969f77f5d22160da7eb49a41ec469291638))
* **web:** add an FAQ section with FAQPage structured data to the landing and pricing pages (JEF-519) ([#1277](https://github.com/mankatcheung/trakwyn/issues/1277)) ([be7f4d5](https://github.com/mankatcheung/trakwyn/commit/be7f4d55a997df6bc4921103dbfeb55a1c9ba2b3))
* **web:** lead the Pro card with its outcome, badge the best-value pass and show the savings (JEF-521) ([#1269](https://github.com/mankatcheung/trakwyn/issues/1269)) ([3a3fa50](https://github.com/mankatcheung/trakwyn/commit/3a3fa50c57386ab92396a9f2ae4e9d6a19cdd228))
* **web:** locked previews of Pro features for Free users (JEF-523) ([#1270](https://github.com/mankatcheung/trakwyn/issues/1270)) ([9cc1b59](https://github.com/mankatcheung/trakwyn/commit/9cc1b591b3285febd49e9973f7e962d262633b03))
* **web:** make bring-your-own-key vs Trakwyn AI credits clear in one line on the pricing page (JEF-524) ([#1278](https://github.com/mankatcheung/trakwyn/issues/1278)) ([de4df59](https://github.com/mankatcheung/trakwyn/commit/de4df5994c5ef2231b91a597d677c08a3b0d4fef))
* **web:** make the marketing header sticky and use one "Start for free" CTA label (JEF-518) ([#1273](https://github.com/mankatcheung/trakwyn/issues/1273)) ([bcc9bef](https://github.com/mankatcheung/trakwyn/commit/bcc9bef2a7d1516864e6bf59f98dc92f3bfe76f3))
* **web:** market the 3- and 6-month passes as Pro with no renewal (JEF-525) ([#1272](https://github.com/mankatcheung/trakwyn/issues/1272)) ([eb5b553](https://github.com/mankatcheung/trakwyn/commit/eb5b553bb1d3917dd9987d8205e0270419baa01a))
* **web:** OAuth first on register and login, clearer check-your-email step (JEF-520) ([#1268](https://github.com/mankatcheung/trakwyn/issues/1268)) ([a7db303](https://github.com/mankatcheung/trakwyn/commit/a7db303fcc5346e58b13a377c8d24ffa5fd940de))
* **web:** replace the hero and feature-page mockups with real screenshots (JEF-530) ([#1292](https://github.com/mankatcheung/trakwyn/issues/1292)) ([7711f8e](https://github.com/mankatcheung/trakwyn/commit/7711f8e74b079b09ed0740bfc29338bff2e68917))
* **web:** rewrite the landing hero as "Track every application. Tailor every cover letter." with a no-card trust line (JEF-515) ([#1267](https://github.com/mankatcheung/trakwyn/issues/1267)) ([c50edea](https://github.com/mankatcheung/trakwyn/commit/c50edeac77ca6dd300e119b1ad15c02c534b3e15))
* **web:** show a job posting to tailored cover letter sample on the landing page (JEF-517) ([#1275](https://github.com/mankatcheung/trakwyn/issues/1275)) ([8f11cef](https://github.com/mankatcheung/trakwyn/commit/8f11cef57ffadd105f34f32948f2ad2b39cdc7aa))
* **web:** show the 14-day guarantee next to the Pro purchase buttons (JEF-522) ([#1274](https://github.com/mankatcheung/trakwyn/issues/1274)) ([5f7ade6](https://github.com/mankatcheung/trakwyn/commit/5f7ade64653b70a94357e1a5b43ecdc84a1d6f4e))
* **web:** track the marketing → signup → Pro funnel with named PostHog events (JEF-514) ([#1266](https://github.com/mankatcheung/trakwyn/issues/1266)) ([6b6be60](https://github.com/mankatcheung/trakwyn/commit/6b6be60e7b4cf4fc500e975a37ef7613a4144309))
* **web:** turn the landing feature cards into rows with real screenshots (JEF-529) ([#1291](https://github.com/mankatcheung/trakwyn/issues/1291)) ([a33fb2b](https://github.com/mankatcheung/trakwyn/commit/a33fb2b4d2f075314ed36bf8684d2f0fe1e743a6))


### Bug Fixes

* **web:** lay out document list rows on a grid so the menu and chips stay put on narrow screens (JEF-510) ([#1245](https://github.com/mankatcheung/trakwyn/issues/1245)) ([51a1db3](https://github.com/mankatcheung/trakwyn/commit/51a1db3045c81fe63cc946730a4d6a6252bac378))
* **web:** stop the draft title field losing the first edit and saving after Escape (JEF-506) ([#1237](https://github.com/mankatcheung/trakwyn/issues/1237)) ([10d2291](https://github.com/mankatcheung/trakwyn/commit/10d229150783292d005d5de803fdc0bab058ed7a))

## [0.12.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.11.2...web-v0.12.0) (2026-11-05)


### Features

* **api,web,mobile:** choose which AI answers with one ordered provider list (JEF-503) ([#1224](https://github.com/mankatcheung/trakwyn/issues/1224)) ([d314bfa](https://github.com/mankatcheung/trakwyn/commit/d314bfae563ee21024ba881fa99834d858b97eb7))
* **api:** cap rows and text length on creation paths that had none (JEF-339) ([#1195](https://github.com/mankatcheung/trakwyn/issues/1195)) ([63cb829](https://github.com/mankatcheung/trakwyn/commit/63cb82917933514976e3e1315e1b5989cdb1a6bf))
* **api:** staged rollout and Cloudflare-only hosted AI (JEF-453) ([#1213](https://github.com/mankatcheung/trakwyn/issues/1213)) ([6115ecd](https://github.com/mankatcheung/trakwyn/commit/6115ecda261fa492ddcb36e7966a740544192b55))
* show remaining quota at create affordances on web and mobile (JEF-494) ([#1199](https://github.com/mankatcheung/trakwyn/issues/1199)) ([a05e9c9](https://github.com/mankatcheung/trakwyn/commit/a05e9c9f5dee845083e3bdefc9346b521b524c8b))
* show Trakwyn AI, credits and upgrade prompts in web, mobile and the Clipper (JEF-451) ([#1209](https://github.com/mankatcheung/trakwyn/issues/1209)) ([047196b](https://github.com/mankatcheung/trakwyn/commit/047196b53b91803204cf472b25a765a8147db859))
* **web:** name hosted AI sub-processors and add AI credit terms (JEF-452) ([#1202](https://github.com/mankatcheung/trakwyn/issues/1202)) ([4b3433f](https://github.com/mankatcheung/trakwyn/commit/4b3433f6704261d44de7e316c8524f6e3774de05))


### Bug Fixes

* **web,mobile:** drop the per-chat provider picker and say what actually answers (JEF-503) ([#1223](https://github.com/mankatcheung/trakwyn/issues/1223)) ([bbb6c30](https://github.com/mankatcheung/trakwyn/commit/bbb6c3058ae97ed394a843292dd82ba641e04bf2))

## [0.11.2](https://github.com/mankatcheung/trakwyn/compare/web-v0.11.1...web-v0.11.2) (2026-11-02)


### Miscellaneous Chores

* **web:** Synchronize server versions

## [0.11.1](https://github.com/mankatcheung/trakwyn/compare/web-v0.11.0...web-v0.11.1) (2026-11-01)


### Miscellaneous Chores

* **web:** Synchronize server versions

## [0.11.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.10.0...web-v0.11.0) (2026-11-01)


### Features

* multi-line assistant chat input capped at 10 lines (JEF-481) ([#1159](https://github.com/mankatcheung/trakwyn/issues/1159)) ([c586b13](https://github.com/mankatcheung/trakwyn/commit/c586b13c9a3b3d1388406981d5cf031da2f48099))
* tailor practice questions and talking points to the user's profile and resume (JEF-394) ([#1161](https://github.com/mankatcheung/trakwyn/issues/1161)) ([3d6f0aa](https://github.com/mankatcheung/trakwyn/commit/3d6f0aaff0fb4c2f7d3d2c37c23011be45fd2282))


### Bug Fixes

* don't format an empty date on the deletion-scheduled page after cancelling ([#1155](https://github.com/mankatcheung/trakwyn/issues/1155)) ([8d66180](https://github.com/mankatcheung/trakwyn/commit/8d661806420c3af8108d5e60222c833c6731aaec))

## [0.10.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.9.0...web-v0.10.0) (2026-10-29)


### Miscellaneous Chores

* **web:** Synchronize server versions

## [0.9.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.8.0...web-v0.9.0) (2026-10-29)


### Features

* add a first-run welcome flow and an empty-profile prompt (JEF-460) ([#1123](https://github.com/mankatcheung/trakwyn/issues/1123)) ([fb6fe9e](https://github.com/mankatcheung/trakwyn/commit/fb6fe9e90be8eb5aec4a682bae15faef357373eb))
* attribute MCP write-tool changes to the calling token (JEF-466) ([#1129](https://github.com/mankatcheung/trakwyn/issues/1129)) ([33e1483](https://github.com/mankatcheung/trakwyn/commit/33e14836e1416e3088105635c49c216adf1ddf84))
* harden account deletion with step-up for every sign-in method, email confirmation and a 14-day grace period (JEF-463) ([#1133](https://github.com/mankatcheung/trakwyn/issues/1133)) ([16e6594](https://github.com/mankatcheung/trakwyn/commit/16e6594e3ce49bfcfad44c0ee2a98ef186f75b01))
* let the chat assistant propose writes the user confirms (JEF-469) ([#1132](https://github.com/mankatcheung/trakwyn/issues/1132)) ([253c0bc](https://github.com/mankatcheung/trakwyn/commit/253c0bcd6521cfb522b58af9c71b94e5855d0099))


### Bug Fixes

* never load images or unsafe URLs from AI-rendered markdown (JEF-464) ([#1126](https://github.com/mankatcheung/trakwyn/issues/1126)) ([a205447](https://github.com/mankatcheung/trakwyn/commit/a205447e0116793dd88355f650bf19ec465f1420))

## [0.8.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.7.0...web-v0.8.0) (2026-10-28)


### Features

* import the profile from an uploaded CV (JEF-461) ([#1113](https://github.com/mankatcheung/trakwyn/issues/1113)) ([6167a56](https://github.com/mankatcheung/trakwyn/commit/6167a5615fa5c6896559708e979b8794a07fe71a))
* **web:** move the CV profile out of Settings to its own page (JEF-459) ([#1108](https://github.com/mankatcheung/trakwyn/issues/1108)) ([66631cc](https://github.com/mankatcheung/trakwyn/commit/66631ccb039e62f2444d75694cb8d6fa490509b9))


### Bug Fixes

* **web:** send a 1200×630 social card as the link preview (JEF-462) ([#1112](https://github.com/mankatcheung/trakwyn/issues/1112)) ([a6ba476](https://github.com/mankatcheung/trakwyn/commit/a6ba476402b5e85431841f5d3fdbba54274e8ce1))

## [0.7.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.6.0...web-v0.7.0) (2026-10-28)


### Features

* show the current email in the web settings Email address section (JEF-456) ([#1099](https://github.com/mankatcheung/trakwyn/issues/1099)) ([f16f094](https://github.com/mankatcheung/trakwyn/commit/f16f094ecdf8b7a9bb81ba3d9ff0d2c6a5b5de81))


### Bug Fixes

* stop the sign-in loop when a refresh fails with the session hint cookie set ([#1094](https://github.com/mankatcheung/trakwyn/issues/1094)) ([bb4ba9a](https://github.com/mankatcheung/trakwyn/commit/bb4ba9a978431e418dfd5dad31d2d26380ad455f))
* **web:** stop stale-chunk reload from resolving route imports to undefined ([#1098](https://github.com/mankatcheung/trakwyn/issues/1098)) ([6af1301](https://github.com/mankatcheung/trakwyn/commit/6af1301810527e9acb354ddc7c067339fc272a51))


### Performance Improvements

* **extension:** show the Clipper popup's clip before the API answers (JEF-457) ([#1103](https://github.com/mankatcheung/trakwyn/issues/1103)) ([6870a71](https://github.com/mankatcheung/trakwyn/commit/6870a71865d0aad950980d85f9e0cb9b626b9f8b))

## [0.6.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.5.0...web-v0.6.0) (2026-10-27)


### Features

* add a public pricing page and update marketing copy for paid plans (JEF-441) ([#1071](https://github.com/mankatcheung/trakwyn/issues/1071)) ([82bbbd9](https://github.com/mankatcheung/trakwyn/commit/82bbbd92a672689992feb90dd4981b04768830f8))
* add paid-plan terms, privacy and pricing copy (JEF-431) ([#1069](https://github.com/mankatcheung/trakwyn/issues/1069)) ([0f6fe48](https://github.com/mankatcheung/trakwyn/commit/0f6fe486c26a264889b0a10613f010fbe01be19b))
* make bring-your-own-key AI actions and MCP available on Free (JEF-442) ([#1073](https://github.com/mankatcheung/trakwyn/issues/1073)) ([2a3aec5](https://github.com/mankatcheung/trakwyn/commit/2a3aec5de5f14384d5e4e28031a05ce37077f68d))
* revoke the Polar subscription when a user deletes their account (JEF-439) ([#1067](https://github.com/mankatcheung/trakwyn/issues/1067)) ([4074f19](https://github.com/mankatcheung/trakwyn/commit/4074f191ba57d5a76a278ffd36d504846d95b6a4))
* take payment for Pro behind a provider-neutral billing port (JEF-426) ([#1049](https://github.com/mankatcheung/trakwyn/issues/1049)) ([7a45437](https://github.com/mankatcheung/trakwyn/commit/7a45437b840df8e4036187529a92796ce04495e8))


### Bug Fixes

* block unverified email accounts behind a verification wall (JEF-438) ([#1063](https://github.com/mankatcheung/trakwyn/issues/1063)) ([8b0ee3e](https://github.com/mankatcheung/trakwyn/commit/8b0ee3e057e733a380acb00e0187cca00fabf820))
* **deps:** clear all open Dependabot alerts via overrides and a lockfile bump ([#1088](https://github.com/mankatcheung/trakwyn/issues/1088)) ([59cd6d4](https://github.com/mankatcheung/trakwyn/commit/59cd6d45b4f4a4f979acc97cb075ca6d8def6873))

## [0.5.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.4.0...web-v0.5.0) (2026-10-23)


### Features

* add Free and Pro plans, entitlements and tier enforcement (JEF-344) ([#1038](https://github.com/mankatcheung/trakwyn/issues/1038)) ([9efb7ec](https://github.com/mankatcheung/trakwyn/commit/9efb7eccc64bf2f5eabd6bed629a812fbc9761be))
* cap total document storage per user and show usage (JEF-425) ([#1034](https://github.com/mankatcheung/trakwyn/issues/1034)) ([d6e8d77](https://github.com/mankatcheung/trakwyn/commit/d6e8d77f30d678f2920a1df1be1b5756beb1956c))

## [0.4.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.3.0...web-v0.4.0) (2026-10-23)


### Features

* **web:** promote the Chrome Web Store Clipper on the marketing site (JEF-424) ([#1032](https://github.com/mankatcheung/trakwyn/issues/1032)) ([ff16161](https://github.com/mankatcheung/trakwyn/commit/ff16161d85ff72904ca74a91dcb01011a62535f8))

## [0.3.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.2.1...web-v0.3.0) (2026-10-22)


### Miscellaneous Chores

* **web:** Synchronize server versions

## [0.2.1](https://github.com/mankatcheung/trakwyn/compare/web-v0.2.0...web-v0.2.1) (2026-10-20)


### Bug Fixes

* **web:** reload once when a stale tab can't fetch a deployed chunk ([#1002](https://github.com/mankatcheung/trakwyn/issues/1002)) ([013c92c](https://github.com/mankatcheung/trakwyn/commit/013c92c0f33f1e7bb5f626a4f1a959725ff63b8e))

## [0.2.0](https://github.com/mankatcheung/trakwyn/compare/web-v0.1.0...web-v0.2.0) (2026-10-16)


### Features

* ATS-readiness score for uploaded and created resumes, saved per resume (JEF-395) ([#959](https://github.com/mankatcheung/trakwyn/issues/959)) ([5adf194](https://github.com/mankatcheung/trakwyn/commit/5adf1940c010e0e4d9570631f2f47f0161b7e7de))
* captcha and rate limits on register, login and password reset (JEF-401) ([#964](https://github.com/mankatcheung/trakwyn/issues/964)) ([88448fa](https://github.com/mankatcheung/trakwyn/commit/88448faa8b87d4cf89b8522942162f70c572be20))
* **extension:** error reporting and trace correlation for the Trakwyn Clipper (JEF-387) ([#929](https://github.com/mankatcheung/trakwyn/issues/929)) ([f0d9050](https://github.com/mankatcheung/trakwyn/commit/f0d90509ce0901ca73aa622528653300371aba6d))
* horizontal section tabs and a wider page on wide web screens (JEF-402) ([#967](https://github.com/mankatcheung/trakwyn/issues/967)) ([ad3f1b9](https://github.com/mankatcheung/trakwyn/commit/ad3f1b94770d35cb78f8674116c13b33356d6965))
* Overview tab on wide web screens and collapsed job description on mobile (JEF-403) ([#969](https://github.com/mankatcheung/trakwyn/issues/969)) ([1b3e0bb](https://github.com/mankatcheung/trakwyn/commit/1b3e0bb782bd94d28720aeb7df9814c592604a62))
* practice interview questions and AI answers (JEF-393) ([#944](https://github.com/mankatcheung/trakwyn/issues/944)) ([dfdd213](https://github.com/mankatcheung/trakwyn/commit/dfdd2135b7df37b1e3e2bbefd5f9b459ce9ad314))
* record questions and responses per interview round (JEF-392) ([#940](https://github.com/mankatcheung/trakwyn/issues/940)) ([074c688](https://github.com/mankatcheung/trakwyn/commit/074c68865b23c82ad47d355564594b4417265f45))
* render the company briefing as markdown on web and mobile (JEF-391) ([#937](https://github.com/mankatcheung/trakwyn/issues/937)) ([5dc1bf1](https://github.com/mankatcheung/trakwyn/commit/5dc1bf1e1b0cfd26bb1e51dd2af419bd7618d329))
* save resume match per resume and move it into the Resumes tab (JEF-397) ([#952](https://github.com/mankatcheung/trakwyn/issues/952)) ([b4bcc63](https://github.com/mankatcheung/trakwyn/commit/b4bcc63c7883982664b1d206560027262ca61434))
* section counts on mobile and a generated marker for Company Briefing (JEF-398) ([#953](https://github.com/mankatcheung/trakwyn/issues/953)) ([1295273](https://github.com/mankatcheung/trakwyn/commit/129527350283e67890c8174328f5586dc609bab0))
* show a popover for the actions button on wide application detail pages (JEF-404) ([#972](https://github.com/mankatcheung/trakwyn/issues/972)) ([52f92d8](https://github.com/mankatcheung/trakwyn/commit/52f92d88f44572c1dab495732efc0e175b712a76))
* show drafts and files in one list on the resume and cover letter tabs (JEF-399) ([#955](https://github.com/mankatcheung/trakwyn/issues/955)) ([872a81e](https://github.com/mankatcheung/trakwyn/commit/872a81ee02effb93804dc30b1fd639653e23744e))
* split documents into cover letters, resumes and other documents (JEF-396) ([#949](https://github.com/mankatcheung/trakwyn/issues/949)) ([cb4a6fc](https://github.com/mankatcheung/trakwyn/commit/cb4a6fcb1bf7c647babee5b734aff8e85d2fa87c))
* store documents in a private Blob store (JEF-51) ([#957](https://github.com/mankatcheung/trakwyn/issues/957)) ([085ac9d](https://github.com/mankatcheung/trakwyn/commit/085ac9df6bcd9e7ef0c3c025043ce1a1c9afda4b))
* toolbar above filter, row actions in the more menu, ATS and match details in modals (JEF-405) ([#974](https://github.com/mankatcheung/trakwyn/issues/974)) ([afd6775](https://github.com/mankatcheung/trakwyn/commit/afd677546a95c7eb2c32a56c3df4a3d7c44da3c8))


### Bug Fixes

* bring back the section sidebar at lg so no tab needs scrolling to (JEF-411) ([#986](https://github.com/mankatcheung/trakwyn/issues/986)) ([1d825be](https://github.com/mankatcheung/trakwyn/commit/1d825be3b862849a25ab5f14d43efb7f00594b39))
* resume ATS e2e reads the checklist from the modal (JEF-405) ([#977](https://github.com/mankatcheung/trakwyn/issues/977)) ([a4a544d](https://github.com/mankatcheung/trakwyn/commit/a4a544d1d2a64a961e834c8db836cf36543084f7))
* **web:** don't report GraphQL fetch failures while the browser is offline ([#947](https://github.com/mankatcheung/trakwyn/issues/947)) ([5111631](https://github.com/mankatcheung/trakwyn/commit/5111631256c4e631990e4160538182aaa7072778))
* **web:** retry a request once after its UNAUTHORIZED triggered a successful refresh ([#948](https://github.com/mankatcheung/trakwyn/issues/948)) ([1facccb](https://github.com/mankatcheung/trakwyn/commit/1facccb55d5ad8c5b502b1aaf917519e47204599))
