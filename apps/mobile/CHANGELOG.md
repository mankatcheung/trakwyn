# Changelog

## [0.15.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.14.0...mobile-v0.15.0) (2026-12-10)


### Features

* **mobile:** a five-step type scale, tabular figures and no emphasis italic (JEF-745) ([#1777](https://github.com/mankatcheung/trakwyn/issues/1777)) ([636dfa0](https://github.com/mankatcheung/trakwyn/commit/636dfa0d432471ca41fbc74869edb125de1b1623))
* **mobile:** one colour per status, one backdrop, no rainbow charts (JEF-743) ([#1775](https://github.com/mankatcheung/trakwyn/issues/1775)) ([f9abe0f](https://github.com/mankatcheung/trakwyn/commit/f9abe0ff3035d6d707cb0500ba8990da1a48154d))
* **mobile:** put spacing on the 4px grid and corners on one radius scale (JEF-744) ([#1776](https://github.com/mankatcheung/trakwyn/issues/1776)) ([695acac](https://github.com/mankatcheung/trakwyn/commit/695acac3a474c2d110cfe9ba3a921bbe7efcce2d))
* **mobile:** replace emoji and typed symbols with one lucide icon set (JEF-742) ([#1774](https://github.com/mankatcheung/trakwyn/issues/1774)) ([d361bad](https://github.com/mankatcheung/trakwyn/commit/d361badfad933e1702be58747de2a98c49bfe52b))


### Bug Fixes

* **mobile:** drop the dashboard's duplicate in-page heading (JEF-737) ([#1763](https://github.com/mankatcheung/trakwyn/issues/1763)) ([26d0ef3](https://github.com/mankatcheung/trakwyn/commit/26d0ef3c0d496c64789b9e0f450121e8e9fd6b86))
* **mobile:** hide the status badge on board cards (JEF-739) ([#1765](https://github.com/mankatcheung/trakwyn/issues/1765)) ([b42c779](https://github.com/mankatcheung/trakwyn/commit/b42c779c8cddfd04d979cb4b7a469f88c97492b8))
* **mobile:** keep navigation in the tab you started in, so Back returns where you came from (JEF-750) ([#1788](https://github.com/mankatcheung/trakwyn/issues/1788)) ([a3a3c02](https://github.com/mankatcheung/trakwyn/commit/a3a3c026204f458e19926f07102e3dda6bac9547))
* **mobile:** keep the Assistant chat input at the bottom and above the keyboard (JEF-752) ([#1792](https://github.com/mankatcheung/trakwyn/issues/1792)) ([c090b2a](https://github.com/mankatcheung/trakwyn/commit/c090b2afab4578d4bff93a8af947f6b5007af691))
* **mobile:** show all five dashboard stat cards without sideways scrolling (JEF-738) ([#1764](https://github.com/mankatcheung/trakwyn/issues/1764)) ([3fc7d4a](https://github.com/mankatcheung/trakwyn/commit/3fc7d4afd9cf3e43576006f03f75bc2b01667495))
* **mobile:** stop tags running under the date and status badge on application cards (JEF-751) ([#1791](https://github.com/mankatcheung/trakwyn/issues/1791)) ([a779639](https://github.com/mankatcheung/trakwyn/commit/a779639556fd3a3a06f60b2303a98dab40c160a8))
* **mobile:** stop the calendar's day-mode title being cut off (JEF-740) ([#1766](https://github.com/mankatcheung/trakwyn/issues/1766)) ([5bb8c7c](https://github.com/mankatcheung/trakwyn/commit/5bb8c7cf2f8a6ee5168f14059e0e4a7115c5ab47))

## [0.14.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.13.0...mobile-v0.14.0) (2026-12-06)


### Features

* **mobile:** page the applications list with infinite scroll (JEF-731) ([#1746](https://github.com/mankatcheung/trakwyn/issues/1746)) ([e73a1f3](https://github.com/mankatcheung/trakwyn/commit/e73a1f3143e1ab7ffd81beea452c4634f7e92904))
* page the assistant chat history, loading older messages on scroll-up (JEF-730) ([#1741](https://github.com/mankatcheung/trakwyn/issues/1741)) ([ae83b64](https://github.com/mankatcheung/trakwyn/commit/ae83b6482ddf6f741b6ba0f92f3501eba47daa7a))
* paginate an application's activity log on the API, web and mobile (JEF-732) ([#1747](https://github.com/mankatcheung/trakwyn/issues/1747)) ([e6a1f88](https://github.com/mankatcheung/trakwyn/commit/e6a1f88db6b555a879232e7762059ec3674aa971))

## [0.13.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.12.0...mobile-v0.13.0) (2026-11-25)


### Features

* align emails, guide screenshots, done page and mobile header with the new look (JEF-687) ([#1640](https://github.com/mankatcheung/trakwyn/issues/1640)) ([dc326d2](https://github.com/mankatcheung/trakwyn/commit/dc326d254d5b4700be7e2d8bb9fcf195a88182e9))
* **api:** log the GraphQL operation name for each request (JEF-689) ([#1646](https://github.com/mankatcheung/trakwyn/issues/1646)) ([47adc58](https://github.com/mankatcheung/trakwyn/commit/47adc5817dea670414f225f8ef4580139b9403c2))


### Bug Fixes

* **mobile:** keep the Assistant chat composer above the keyboard on iOS (JEF-377) ([#1580](https://github.com/mankatcheung/trakwyn/issues/1580)) ([06d122f](https://github.com/mankatcheung/trakwyn/commit/06d122f635d7dde843ac4fa733802ccda6336fe9))
* **mobile:** keep the dashboard avatar on screen when the email is long (JEF-669) ([#1605](https://github.com/mankatcheung/trakwyn/issues/1605)) ([1770c34](https://github.com/mankatcheung/trakwyn/commit/1770c34c22f3f19f81d609d445f87f170ccbbd55))
* **mobile:** measure the iOS keyboard offset on every header and page-sheet screen (JEF-661) ([#1589](https://github.com/mankatcheung/trakwyn/issues/1589)) ([f93cf21](https://github.com/mankatcheung/trakwyn/commit/f93cf21e0131c0b16a7a4f7f2a65394c683bd571))
* **mobile:** repair flow 04 (AI helper assertion, Android back presses) ([#1578](https://github.com/mankatcheung/trakwyn/issues/1578)) ([7c9bc70](https://github.com/mankatcheung/trakwyn/commit/7c9bc70c268d3cebea7e42524367575575a00bfe))
* **mobile:** return to the Applications tab after leaving a detail screen in flows 10 and 11 ([#1602](https://github.com/mankatcheung/trakwyn/issues/1602)) ([86ef7d3](https://github.com/mankatcheung/trakwyn/commit/86ef7d34a68f9bc541cd87121c21d1faeff35a62))
* **mobile:** set the theme text colour on seven inputs and guard it with a test (JEF-683) ([#1632](https://github.com/mankatcheung/trakwyn/issues/1632)) ([bed50e8](https://github.com/mankatcheung/trakwyn/commit/bed50e8bdad34c35a76ec4cb8c31783f758db4e1))
* **mobile:** show the notification bell as a native header item on iOS 26 (JEF-659) ([#1584](https://github.com/mankatcheung/trakwyn/issues/1584)) ([67a92ed](https://github.com/mankatcheung/trakwyn/commit/67a92ed0b8ab5ec918311af704631c146216064d))

## [0.12.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.11.0...mobile-v0.12.0) (2026-11-17)


### Features

* **mobile:** bring profile sections, posting requirements and resume gaps to mobile (JEF-600) ([#1455](https://github.com/mankatcheung/trakwyn/issues/1455)) ([4d41e4e](https://github.com/mankatcheung/trakwyn/commit/4d41e4e4a82fc71df765daa45f53455e2b9e617b))

## [0.11.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.10.0...mobile-v0.11.0) (2026-11-16)


### Features

* **mobile:** AI actions on the selected text in the draft editor (JEF-587) ([#1422](https://github.com/mankatcheung/trakwyn/issues/1422)) ([86e6345](https://github.com/mankatcheung/trakwyn/commit/86e6345855dfa9653f85ec72fee937456d8635eb))
* **mobile:** complete the formatting toolbar, add a word count and a clear save status (JEF-589) ([#1424](https://github.com/mankatcheung/trakwyn/issues/1424)) ([3d527ad](https://github.com/mankatcheung/trakwyn/commit/3d527adcefdb570c7f3713ae6238f358143effa8))
* **mobile:** draft history sheet with preview and restore (JEF-588) ([#1423](https://github.com/mankatcheung/trakwyn/issues/1423)) ([5bfec32](https://github.com/mankatcheung/trakwyn/commit/5bfec328fb3575d11dc294517ca0030376be47aa))


### Bug Fixes

* **mobile:** keep web formatting when a draft is edited, via a Markdown round trip (JEF-586) ([#1421](https://github.com/mankatcheung/trakwyn/issues/1421)) ([5d2798f](https://github.com/mankatcheung/trakwyn/commit/5d2798fc257ec4bad812a383c4cd29893f1868da))

## [0.10.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.9.0...mobile-v0.10.0) (2026-11-12)


### Features

* pin the privacy policy's AI data-handling claims to code and link each provider's data use (JEF-549) ([#1337](https://github.com/mankatcheung/trakwyn/issues/1337)) ([f40ff2a](https://github.com/mankatcheung/trakwyn/commit/f40ff2a37180b83dc557dfa436b390f8aba6f1ee))
* thumbs up/down on AI output (JEF-547) ([#1334](https://github.com/mankatcheung/trakwyn/issues/1334)) ([e248ab2](https://github.com/mankatcheung/trakwyn/commit/e248ab2bfa452f5e01631214429cddf1cdc7faf6))

## [0.9.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.8.0...mobile-v0.9.0) (2026-11-09)


### Features

* add Tavily web search to company briefings for Pro users (JEF-538) ([#1310](https://github.com/mankatcheung/trakwyn/issues/1310)) ([98112ae](https://github.com/mankatcheung/trakwyn/commit/98112ae1aaffd8be3b129d63fb9b8a4035f6a027))
* ground company briefings in the company's own site and show sources (JEF-475) ([#1308](https://github.com/mankatcheung/trakwyn/issues/1308)) ([a6b2352](https://github.com/mankatcheung/trakwyn/commit/a6b235284a03ed978e82a6d81a7820a241cff276))


### Performance Improvements

* **api:** replace bcryptjs with native @node-rs/bcrypt (JEF-534) ([#1299](https://github.com/mankatcheung/trakwyn/issues/1299)) ([45571fa](https://github.com/mankatcheung/trakwyn/commit/45571fa51948eae6d8266b3abd31fb89f7e3fe85))

## [0.8.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.7.0...mobile-v0.8.0) (2026-11-08)


### Features

* **mobile:** add user prompts and AI credit meters to mock interview, talking points and company briefing (JEF-509) ([#1240](https://github.com/mankatcheung/trakwyn/issues/1240)) ([bd2a401](https://github.com/mankatcheung/trakwyn/commit/bd2a4013905e7dd30e1c63304a411b3abeb12ea6))
* **mobile:** move the CV profile to the Home tab with a dashboard summary card (JEF-513) ([#1252](https://github.com/mankatcheung/trakwyn/issues/1252)) ([ef5ee7a](https://github.com/mankatcheung/trakwyn/commit/ef5ee7ae41a5dfea374121afc11d58b9b2ce28ee))
* show the AI credits meter by the chat composer on web and mobile (JEF-511) ([#1248](https://github.com/mankatcheung/trakwyn/issues/1248)) ([186e104](https://github.com/mankatcheung/trakwyn/commit/186e104dea8815b8200e06479f0871c67ec48a12))
* **web:** OAuth first on register and login, clearer check-your-email step (JEF-520) ([#1268](https://github.com/mankatcheung/trakwyn/issues/1268)) ([a7db303](https://github.com/mankatcheung/trakwyn/commit/a7db303fcc5346e58b13a377c8d24ffa5fd940de))


### Bug Fixes

* **mobile:** stop the "maximum update depth exceeded" loop on launch after the Expo 58 upgrade ([#1244](https://github.com/mankatcheung/trakwyn/issues/1244)) ([3c2e206](https://github.com/mankatcheung/trakwyn/commit/3c2e20667cd43dddd8dfb3e8ad28337fccfbef55))

## [0.7.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.6.0...mobile-v0.7.0) (2026-11-06)


### Features

* **mobile:** add the AI helper and direct Create new to the resume and cover letter editor (JEF-508) ([#1236](https://github.com/mankatcheung/trakwyn/issues/1236)) ([aa4165e](https://github.com/mankatcheung/trakwyn/commit/aa4165ea49e507d2a8a4e4a85189f03121ba0b3d))

## [0.6.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.5.0...mobile-v0.6.0) (2026-11-05)


### Features

* **api,web,mobile:** choose which AI answers with one ordered provider list (JEF-503) ([#1224](https://github.com/mankatcheung/trakwyn/issues/1224)) ([d314bfa](https://github.com/mankatcheung/trakwyn/commit/d314bfae563ee21024ba881fa99834d858b97eb7))
* show remaining quota at create affordances on web and mobile (JEF-494) ([#1199](https://github.com/mankatcheung/trakwyn/issues/1199)) ([a05e9c9](https://github.com/mankatcheung/trakwyn/commit/a05e9c9f5dee845083e3bdefc9346b521b524c8b))
* show Trakwyn AI, credits and upgrade prompts in web, mobile and the Clipper (JEF-451) ([#1209](https://github.com/mankatcheung/trakwyn/issues/1209)) ([047196b](https://github.com/mankatcheung/trakwyn/commit/047196b53b91803204cf472b25a765a8147db859))


### Bug Fixes

* **web,mobile:** drop the per-chat provider picker and say what actually answers (JEF-503) ([#1223](https://github.com/mankatcheung/trakwyn/issues/1223)) ([bbb6c30](https://github.com/mankatcheung/trakwyn/commit/bbb6c3058ae97ed394a843292dd82ba641e04bf2))

## [0.5.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.4.0...mobile-v0.5.0) (2026-11-01)


### Features

* multi-line assistant chat input capped at 10 lines (JEF-481) ([#1159](https://github.com/mankatcheung/trakwyn/issues/1159)) ([c586b13](https://github.com/mankatcheung/trakwyn/commit/c586b13c9a3b3d1388406981d5cf031da2f48099))
* tailor practice questions and talking points to the user's profile and resume (JEF-394) ([#1161](https://github.com/mankatcheung/trakwyn/issues/1161)) ([3d6f0aa](https://github.com/mankatcheung/trakwyn/commit/3d6f0aaff0fb4c2f7d3d2c37c23011be45fd2282))

## [0.4.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.3.1...mobile-v0.4.0) (2026-10-29)


### Features

* harden account deletion with step-up for every sign-in method, email confirmation and a 14-day grace period (JEF-463) ([#1133](https://github.com/mankatcheung/trakwyn/issues/1133)) ([16e6594](https://github.com/mankatcheung/trakwyn/commit/16e6594e3ce49bfcfad44c0ee2a98ef186f75b01))
* let the chat assistant propose writes the user confirms (JEF-469) ([#1132](https://github.com/mankatcheung/trakwyn/issues/1132)) ([253c0bc](https://github.com/mankatcheung/trakwyn/commit/253c0bcd6521cfb522b58af9c71b94e5855d0099))


### Bug Fixes

* never load images or unsafe URLs from AI-rendered markdown (JEF-464) ([#1126](https://github.com/mankatcheung/trakwyn/issues/1126)) ([a205447](https://github.com/mankatcheung/trakwyn/commit/a205447e0116793dd88355f650bf19ec465f1420))

## [0.3.1](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.3.0...mobile-v0.3.1) (2026-10-27)


### Bug Fixes

* block unverified email accounts behind a verification wall (JEF-438) ([#1063](https://github.com/mankatcheung/trakwyn/issues/1063)) ([8b0ee3e](https://github.com/mankatcheung/trakwyn/commit/8b0ee3e057e733a380acb00e0187cca00fabf820))

## [0.3.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.2.0...mobile-v0.3.0) (2026-10-23)


### Features

* add Free and Pro plans, entitlements and tier enforcement (JEF-344) ([#1038](https://github.com/mankatcheung/trakwyn/issues/1038)) ([9efb7ec](https://github.com/mankatcheung/trakwyn/commit/9efb7eccc64bf2f5eabd6bed629a812fbc9761be))
* cap total document storage per user and show usage (JEF-425) ([#1034](https://github.com/mankatcheung/trakwyn/issues/1034)) ([d6e8d77](https://github.com/mankatcheung/trakwyn/commit/d6e8d77f30d678f2920a1df1be1b5756beb1956c))

## [0.2.0](https://github.com/mankatcheung/trakwyn/compare/mobile-v0.1.0...mobile-v0.2.0) (2026-10-16)


### Features

* ATS-readiness score for uploaded and created resumes, saved per resume (JEF-395) ([#959](https://github.com/mankatcheung/trakwyn/issues/959)) ([5adf194](https://github.com/mankatcheung/trakwyn/commit/5adf1940c010e0e4d9570631f2f47f0161b7e7de))
* captcha and rate limits on register, login and password reset (JEF-401) ([#964](https://github.com/mankatcheung/trakwyn/issues/964)) ([88448fa](https://github.com/mankatcheung/trakwyn/commit/88448faa8b87d4cf89b8522942162f70c572be20))
* practice interview questions and AI answers (JEF-393) ([#944](https://github.com/mankatcheung/trakwyn/issues/944)) ([dfdd213](https://github.com/mankatcheung/trakwyn/commit/dfdd2135b7df37b1e3e2bbefd5f9b459ce9ad314))
* record questions and responses per interview round (JEF-392) ([#940](https://github.com/mankatcheung/trakwyn/issues/940)) ([074c688](https://github.com/mankatcheung/trakwyn/commit/074c68865b23c82ad47d355564594b4417265f45))
* render the company briefing as markdown on web and mobile (JEF-391) ([#937](https://github.com/mankatcheung/trakwyn/issues/937)) ([5dc1bf1](https://github.com/mankatcheung/trakwyn/commit/5dc1bf1e1b0cfd26bb1e51dd2af419bd7618d329))
* save resume match per resume and move it into the Resumes tab (JEF-397) ([#952](https://github.com/mankatcheung/trakwyn/issues/952)) ([b4bcc63](https://github.com/mankatcheung/trakwyn/commit/b4bcc63c7883982664b1d206560027262ca61434))
* section counts on mobile and a generated marker for Company Briefing (JEF-398) ([#953](https://github.com/mankatcheung/trakwyn/issues/953)) ([1295273](https://github.com/mankatcheung/trakwyn/commit/129527350283e67890c8174328f5586dc609bab0))
* show drafts and files in one list on the resume and cover letter tabs (JEF-399) ([#955](https://github.com/mankatcheung/trakwyn/issues/955)) ([872a81e](https://github.com/mankatcheung/trakwyn/commit/872a81ee02effb93804dc30b1fd639653e23744e))
* split documents into cover letters, resumes and other documents (JEF-396) ([#949](https://github.com/mankatcheung/trakwyn/issues/949)) ([cb4a6fc](https://github.com/mankatcheung/trakwyn/commit/cb4a6fcb1bf7c647babee5b734aff8e85d2fa87c))


### Bug Fixes

* **ci:** retry the Maestro app launch and gate deploys to pushes ([#934](https://github.com/mankatcheung/trakwyn/issues/934)) ([d625a76](https://github.com/mankatcheung/trakwyn/commit/d625a76316d64a82e36e2b471714c2abd13e7372))
