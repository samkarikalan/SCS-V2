// SCS_BUILD_50_MYHUB_EMBEDDED_CLUBS_REPORT
/* Sports Club Scheduler service worker — complete installed-app updates. */
const APP_BASE = new URL('./', self.location.href);
const CACHE_PREFIX = 'scs-repo-cache-' + encodeURIComponent(APP_BASE.pathname) + '-';
const RELEASE = 'Rev2-20261219-InteractiveAssist-080';
const CACHE_NAME = CACHE_PREFIX + RELEASE;
const APP_SHELL = './index.html?v=' + RELEASE;

const REQUIRED = [
  "./HomeScreen.js?v=Rev2-20261219-InteractiveAssist-080",
  "./account-status.js?v=Rev2-20261219-InteractiveAssist-080",
  "./app-update.js?v=Rev2-20261219-InteractiveAssist-080",
  "./app.css?v=Rev2-20261219-InteractiveAssist-080",
  "./auth.js?v=Rev2-20261219-InteractiveAssist-080",
  "./authUI.js?v=Rev2-20261219-InteractiveAssist-080",
  "./badminton/index.html?v=Rev2-20261219-InteractiveAssist-080",
  "./club-sport.js?v=Rev2-20261219-InteractiveAssist-080",
  "./court-center.js?v=Rev2-20261219-InteractiveAssist-080",
  "./dashboard.js?v=Rev2-20261219-InteractiveAssist-080",
  "./engjap.js?v=Rev2-20261219-InteractiveAssist-080",
  "./event-court-pool.js?v=Rev2-20261219-InteractiveAssist-080",
  "./full-schedule.js?v=Rev2-20261219-InteractiveAssist-080",
  "./games.js?v=Rev2-20261219-InteractiveAssist-080",
  "./group-tournament.js?v=Rev2-20261219-InteractiveAssist-080",
  "./help.js?v=Rev2-20261219-InteractiveAssist-080",
  "./importPlayers.js?v=Rev2-20261219-InteractiveAssist-080",
  "./index.html?v=Rev2-20261219-InteractiveAssist-080",
  "./knockout-walkthrough.js?v=Rev2-20261219-InteractiveAssist-080",
  "./main.js?v=Rev2-20261219-InteractiveAssist-080",
  "./mbm.js?v=Rev2-20261219-InteractiveAssist-080",
  "./member-home-empty.js?v=Rev2-20261219-InteractiveAssist-080",
  "./notifications.js?v=Rev2-20261219-InteractiveAssist-080",
  "./offline-db.js?v=Rev2-20261219-InteractiveAssist-080",
  "./offline-rounds.js?v=Rev2-20261219-InteractiveAssist-080",
  "./pickleball-scoring.js?v=Rev2-20261219-InteractiveAssist-080",
  "./pickleball/index.html?v=Rev2-20261219-InteractiveAssist-080",
  "./players.js?v=Rev2-20261219-InteractiveAssist-080",
  "./profile.js?v=Rev2-20261219-InteractiveAssist-080",
  "./qrcode-generator.js?v=Rev2-20261219-InteractiveAssist-080",
  "./report.js?v=Rev2-20261219-InteractiveAssist-080",
  "./role-workspaces.js?v=Rev2-20261219-InteractiveAssist-080",
  "./round-assistant.js?v=Rev2-20261219-InteractiveAssist-080",
  "./round-storage.js?v=Rev2-20261219-InteractiveAssist-080",
  "./round-walkthrough.js?v=Rev2-20261219-InteractiveAssist-080",
  "./rounds.js?v=Rev2-20261219-InteractiveAssist-080",
  "./scoreboard-app.js?v=Rev2-20261219-InteractiveAssist-080",
  "./scoreboard-guest.js?v=Rev2-20261219-InteractiveAssist-080",
  "./scoreboard-reference.css?v=Rev2-20261219-InteractiveAssist-080",
  "./scoreboard-walkthrough.js?v=Rev2-20261219-InteractiveAssist-080",
  "./scoreboard/index.html?v=Rev2-20261219-InteractiveAssist-080",
  "./scoring.js?v=Rev2-20261219-InteractiveAssist-080",
  "./scs-api.js?v=Rev2-20261219-InteractiveAssist-080",
  "./settings.js?v=Rev2-20261219-InteractiveAssist-080",
  "./shared-court-popup.js?v=Rev2-20261219-InteractiveAssist-080",
  "./shared-match-center.js?v=Rev2-20261219-InteractiveAssist-080",
  "./single-login.js?v=Rev2-20261219-InteractiveAssist-080",
  "./slot-options.js?v=Rev2-20261219-InteractiveAssist-080",
  "./slots.js?v=Rev2-20261219-InteractiveAssist-080",
  "./snapshot.js?v=Rev2-20261219-InteractiveAssist-080",
  "./sport-context.js?v=Rev2-20261219-InteractiveAssist-080",
  "./sport-pwa.js?v=Rev2-20261219-InteractiveAssist-080",
  "./sport-theme.js?v=Rev2-20261219-InteractiveAssist-080",
  "./standalone-scoring.js?v=Rev2-20261219-InteractiveAssist-080",
  "./subscription.js?v=Rev2-20261219-InteractiveAssist-080",
  "./summary.js?v=Rev2-20261219-InteractiveAssist-080",
  "./supabase.js?v=Rev2-20261219-InteractiveAssist-080",
  "./team-tournament.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-assignment-order.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-bracket.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-courts.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-drive-backup.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-engine.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-entry.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-local.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-player-level.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-players-page.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-rev1.css?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-score-sync.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournament-team-picker.js?v=Rev2-20261219-InteractiveAssist-080",
  "./tournaments/index.html?v=Rev2-20261219-InteractiveAssist-080",
  "./unfinished-rounds.js?v=Rev2-20261219-InteractiveAssist-080",
  "./v2-session.js?v=Rev2-20261219-InteractiveAssist-080",
  "./viewer.js?v=Rev2-20261219-InteractiveAssist-080",
  "./workspace-bounds.js?v=Rev2-20261219-InteractiveAssist-080",
  "./workspace-help.js?v=Rev2-20261219-InteractiveAssist-080"
];

const ASSETS = [
  './v2-session.js?v=Rev2-20261219-InteractiveAssist-080','./qrcode-generator.js?v=Rev2-20261219-InteractiveAssist-080',
  './tournament-entry.js?v=Rev2-20261219-InteractiveAssist-080',
  './scoreboard-guest.js?v=Rev2-20261219-InteractiveAssist-080',
  './app-update.js?v=Rev2-20261219-InteractiveAssist-080',
  './scoreboard-reference.css?v=Rev2-20261219-InteractiveAssist-080',
  './scoreboard-app.js?v=Rev2-20261219-InteractiveAssist-080',
  './tournament-assignment-order.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-rev1.css?v=Rev2-20261219-InteractiveAssist-080',
  './tournament-local.js?v=Rev2-20261219-InteractiveAssist-080',
  './workspace-bounds.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-score-sync.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-drive-backup.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-courts.js?v=Rev2-20261219-InteractiveAssist-080', './event-court-pool.js?v=Rev2-20261219-InteractiveAssist-080',
  './sport-context.js?v=Rev2-20261219-InteractiveAssist-080', './single-login.js?v=Rev2-20261219-InteractiveAssist-080', './scoreboard-app.js?v=Rev2-20261219-InteractiveAssist-080', './sport-pwa.js?v=Rev2-20261219-InteractiveAssist-080', './slot-options.js?v=Rev2-20261219-InteractiveAssist-080',
  './badminton/index.html?v=Rev2-20261219-InteractiveAssist-080', './pickleball/index.html?v=Rev2-20261219-InteractiveAssist-080', './scoreboard/index.html?v=Rev2-20261219-InteractiveAssist-080', './tournaments/index.html?v=Rev2-20261219-InteractiveAssist-080',
  './badminton/manifest.json?v=V939', './pickleball/manifest.json?v=V939', './scoreboard/manifest.json?v=V965-R3', './tournaments/manifest.json?v=V965-R3',
  ...['badminton','pickleball','scoreboard','tournaments'].flatMap(sport=>['180','192','512','maskable-512'].map(size=>'./'+sport+'/icon-'+size+'.png?v='+(sport==='scoreboard'||sport==='tournaments'?'V965-R3':'V939'))),
  './club-sport.js?v=Rev2-20261219-InteractiveAssist-080',
  './app.css?v=Rev2-20261219-InteractiveAssist-080', './round-storage.js?v=Rev2-20261219-InteractiveAssist-080',
  './scs-icon-180.png?v=V921', './scs-icon-192.png?v=V921', './scs-icon-512.png?v=V921', './scs-icon-maskable-512.png?v=V921',
  './sport-theme.js?v=Rev2-20261219-InteractiveAssist-080',
  APP_SHELL,
  './shared-court-popup.js?v=Rev2-20261219-InteractiveAssist-080', './scs-api.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-engine.js?v=Rev2-20261219-InteractiveAssist-080', './team-tournament.js?v=Rev2-20261219-InteractiveAssist-080', './shared-match-center.js?v=Rev2-20261219-InteractiveAssist-080', './group-tournament.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-team-picker.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-players-page.js?v=Rev2-20261219-InteractiveAssist-080', './tournament-bracket.js?v=Rev2-20261219-InteractiveAssist-080', './pickleball-scoring.js?v=Rev2-20261219-InteractiveAssist-080', './scoring.js?v=Rev2-20261219-InteractiveAssist-080', './standalone-scoring.js?v=Rev2-20261219-InteractiveAssist-080', './court-center.js?v=Rev2-20261219-InteractiveAssist-080', './offline-db.js?v=Rev2-20261219-InteractiveAssist-080', './full-schedule.js?v=Rev2-20261219-InteractiveAssist-080', './snapshot.js?v=Rev2-20261219-InteractiveAssist-080', './unfinished-rounds.js?v=Rev2-20261219-InteractiveAssist-080', './supabase.js?v=Rev2-20261219-InteractiveAssist-080', './auth.js?v=Rev2-20261219-InteractiveAssist-080',
  './authUI.js?v=Rev2-20261219-InteractiveAssist-080', './subscription.js?v=Rev2-20261219-InteractiveAssist-080', './HomeScreen.js?v=Rev2-20261219-InteractiveAssist-080', './role-workspaces.js?v=Rev2-20261219-InteractiveAssist-080', './round-walkthrough.js?v=Rev2-20261219-InteractiveAssist-080', './scoreboard-walkthrough.js?v=Rev2-20261219-InteractiveAssist-080', './knockout-walkthrough.js?v=Rev2-20261219-InteractiveAssist-080', './workspace-help.js?v=Rev2-20261219-InteractiveAssist-080', './member-home-empty.js?v=Rev2-20261219-InteractiveAssist-080',
  './engjap.js?v=Rev2-20261219-InteractiveAssist-080', './main.js?v=Rev2-20261219-InteractiveAssist-080', './games.js?v=Rev2-20261219-InteractiveAssist-080',
  './round-assistant.js?v=Rev2-20261219-InteractiveAssist-080', './offline-rounds.js?v=Rev2-20261219-InteractiveAssist-080', './rounds.js?v=Rev2-20261219-InteractiveAssist-080', './mbm.js?v=Rev2-20261219-InteractiveAssist-080', './players.js?v=Rev2-20261219-InteractiveAssist-080',
  './importPlayers.js?v=Rev2-20261219-InteractiveAssist-080', './settings.js?v=Rev2-20261219-InteractiveAssist-080', './summary.js?v=Rev2-20261219-InteractiveAssist-080',
  './help.js?v=Rev2-20261219-InteractiveAssist-080', './profile.js?v=Rev2-20261219-InteractiveAssist-080', './account-status.js?v=Rev2-20261219-InteractiveAssist-080', './dashboard.js?v=Rev2-20261219-InteractiveAssist-080',
  './slots.js?v=Rev2-20261219-InteractiveAssist-080', './notifications.js?v=Rev2-20261219-InteractiveAssist-080', './viewer.js?v=Rev2-20261219-InteractiveAssist-080',
  './report.js?v=Rev2-20261219-InteractiveAssist-080', './manifest.json?v=V921',
  './male.png?v=V149', './female.png?v=V149', './win-cup.png?v=V149',
  './welcome-default-myhub.png?v=V149', './welcome-default-round-manager.png?v=V149', './welcome-default-slot-manager.png?v=V149',
  './lock.png?v=V149', './unlock.png?v=V149', './icon-192.png?v=V921',
  './icon-512.png?v=V921', './clubs-brand.png?v=V149', './google-g.svg?v=V149', './help_en.json?v=V149', './help_jp.json?v=V149',
  './help_kr.json?v=V149', './help_zh.json?v=V149', './help_vi.json?v=V149'
];

// A required file may be copied from an earlier installation only if its
// SHA-256 matches this release. Run tools/refresh-release-digests.py from
// the full repository after editing code or bumping the release.
// This avoids downloading the whole app again without mixing versions.
const REQUIRED_DIGESTS = /* RELEASE_DIGESTS_START */ {
  "HomeScreen.js": "6558bae83e53907b2662ad7f58042605308db4ec8ac375496d7d8439467f6a33",
  "account-status.js": "8ca194a4d06d4bac00c96f1b1aee234b0e87a80168011441c2464d13384aabf9",
  "app-update.js": "2f6d1e6dc829fdfa1c271fbfa48c46bed92f6c376eca53b406ad6b49aaaa1e2c",
  "app.css": "fe3ed351ca5b2b3662a72e9606aa87bf5b2e9c5b09eacc8b5d52e229cb5f0ca3",
  "auth.js": "c01ba802dd872fae86a2c5a01cbe1080cf53acc67335621fe4d186ab267e4e7d",
  "authUI.js": "b9f7aff305333a7eff11a244e5d51e164d693a2ca4e3e9a3d38438317ed38931",
  "badminton/index.html": "eec1efd7ce042914b5cc24d92a39dd5a22147f66e0685dc7dd916738cc8ebfcf",
  "club-sport.js": "e61c2532b5a5f329e5906e63b0f065ccda8dfae0fc545d85f4269f0ffb787abc",
  "court-center.js": "820d97d32a6060d32ce408dac6103fa4b4ed1c1b61c42c71a5d5a14893c4748e",
  "dashboard.js": "eb62ecf906b3321bbc9ca5a79337ed049a2098ada837456fa1ce5f02427a8156",
  "engjap.js": "2410fd5f4a5cccbff078ddb603de869ba1733171915cc8ff6311bdefb5d9fc22",
  "event-court-pool.js": "23dca822b4ec5cc9789953b71edf51b08b0f34b39dfc48725847a64f9fc3c71d",
  "full-schedule.js": "a56784f9e299d2d2f32b08e31364c432db57edbec029fa21a037efad576ee1f2",
  "games.js": "bef0bfa664a89dacac4fdd69c8c2341856a6aafe74a142c07bc0bb3e5a393188",
  "group-tournament.js": "ec2f61a6b906337b156cd22f66322f94437b60ed9094f99628ae600ce5ffe0b3",
  "help.js": "07a1a10adc07e00d4b4fcb5b53ff442d16fc4ad073613d03565b57897b37d320",
  "importPlayers.js": "3448bd9f299a87b21f459f20a2d563ed7a8a2e34bc68affeef96cf1d390d0e66",
  "index.html": "67a75e418b0f600805c85a4e7848855c632cf193fe85122c42396e59bff3dcbc",
  "knockout-walkthrough.js": "4b2d3491049a3278c5ed95e6cc53ff3de5387abfeb26cea16a0c3996c9a11a21",
  "main.js": "2a7e4ed412b9f30504c7c145685f7dd21a2dac8e9f9061d0dccfe95953270662",
  "mbm.js": "df5ad36f41f886795b86bd3c00558ad9ec9d5b950959b46f94365e706b1440dc",
  "member-home-empty.js": "c08e0a4ec7dd582df105c7dfa3f9d11a79c9e26eacd17e4a8b49ca6ac9bf721c",
  "notifications.js": "535bd644f8159a074c8000213c84251b3225ab3faff38c522d4d0b2a28ed41c4",
  "offline-db.js": "bef19bb967ae3b260dc87bcefa951eed4eec3fb24b1712216a0288226f20e70a",
  "offline-rounds.js": "d0abb6f7530d300d611e4a2210ab97a5b6f97da86509d0f2a1b585d303ee3a15",
  "pickleball-scoring.js": "744acc7db49fdd98ec334d2491bcbc569de99af74f934f559850261d914f3d72",
  "pickleball/index.html": "8f02150d24a63ef86eefbcd2fd238343a0884af6c706cd3f8da1bdbad6cfa5cd",
  "players.js": "15e84f462075c190e953cbce5a228eced20eaa601743c949c3453607b5e75ddc",
  "profile.js": "7d5733f8b2b7e6450af0de410a00d728c8443ec109c8679bdab9396e68f80a2e",
  "qrcode-generator.js": "18ae399f81182bc9de916e9c77b195df20cc58d6f2d55a62b085a299f1bf1780",
  "report.js": "360ecb9a341ea49963fce5b54acd17ba5e1277dd4101f5cc39dc4fb62b0a88d8",
  "role-workspaces.js": "4508880072993ed09c6b66b0df9ce14a1b2d81afe91eaeab69be162441e724f2",
  "round-assistant.js": "5193b6402fd09a3cbf6766d7967bbbc92b34274df7ffa9e0072a8bf1d47e223e",
  "round-storage.js": "b5b9973dfdca14c449caedc50d9abb5d5f2f0bcd8b30ddef540519e8500adf0d",
  "round-walkthrough.js": "0f47f8218580d672b17ec3c5873756018f40ba4ada64c6e6ec657c69799b5101",
  "rounds.js": "425276eb9c5103efd91e7fa8716c39f2e7829601a0c10739d6e425bf91d0719f",
  "scoreboard-app.js": "16ccc6087687ff7122b2bf39c2d9b647565077a495b5902ff0b20cf6952ba2e2",
  "scoreboard-guest.js": "faa21e89442aebb2f1d81b7008467ec7b825703701ee660d80493be6d29178d1",
  "scoreboard-reference.css": "a80b00b94ee9d40c5ea9d97b5839e55a4893c5effb6618aa520ca83099a54cfe",
  "scoreboard-walkthrough.js": "4ecde84bd9202f936f3acd84a81d55a5948df77b803bc6d25409721e6e92aae2",
  "scoreboard/index.html": "026cbf75fa2cb6eacd580d8b739b11ae72fdac0b77ee8d04e10ed89a0345474f",
  "scoring.js": "0affe3f71308dea8ac05301987a2517b72f3de9b07ac2d5fd00d1b2bd8b5edc9",
  "scs-api.js": "b13edaf2c76cd650940078666c98a5c445b6011a7916b9ca47abf777056f180c",
  "settings.js": "9bee59f224a9f731e4f67404ab18d7ebf8a63aa323ed11e3aafb1b285728b4ae",
  "shared-court-popup.js": "2a6e063382cd19370cdaff5c95f9e8fbc52a39f6bbb73c78398ef549a2e2b285",
  "shared-match-center.js": "16a973fab697e64a0fda13bbb29b8090dba63e7fa141a6b6d042ea189412d043",
  "single-login.js": "8453f6a33d4d48800c000850069d8796039dde6b7e5835a29a589758412429b3",
  "slot-options.js": "ea729b42bd6089660b7c9815a3bff56739ffdfdbe407af8544d95b2ff3710242",
  "slots.js": "0caf6a0250dd51bc66095b58e28309bbc67ff910263ae089c366b8b65e501d3e",
  "snapshot.js": "84010b237e7b3e43bbe8be8119b6fcb21585a10bd11c574cbf24c5f2c28d7837",
  "sport-context.js": "a002772abfa20cae1f2cdf6687554042601e097f95e0fbe8829cefd039109d4e",
  "sport-pwa.js": "69ea402061da5de105b0135496b76a47e897f67478e770f07ce3564bd4f39991",
  "sport-theme.js": "bb804e1a20eccb98a6d513e41f6e7f8a05a5714a314b1134dfa5ff5bca91b636",
  "standalone-scoring.js": "a41ee5557d6ce4f93396f3920a416734882682b7cc93869b91f24d9b1c70e671",
  "subscription.js": "3f9d449af7b753f4c9007d04e52014e459bef9efd28948f78496369c0de3b7ca",
  "summary.js": "e4f1d351f4224d7a70bd3280f69e2b522716f3bd8aca8bebf48be3ebcd049327",
  "supabase.js": "47e797a4d084b44a1bc52bece09b4965c365522b0f1d9392bf73c3f5d5308d10",
  "team-tournament.js": "5b87599b60f909bad8bbfac6529355dab93c5e76717b41bc5c2da26ef6473846",
  "tournament-assignment-order.js": "8d8c25f23b205d3459b30059fb73227ab38ef5a319d3c41c4451c0bb48987171",
  "tournament-bracket.js": "e958f71c28c111dfebbd80bb18021c342302ac4d7a58e139cb880c8d8fb3d544",
  "tournament-courts.js": "7c79365e1f2dead1a5bea4b968935098e2f5de09250457948a216d29556b4982",
  "tournament-drive-backup.js": "7083a3da8e1a8e3c211c6ea4a25301a4198711f248e8b54aeb3b028e5c0bd8f0",
  "tournament-engine.js": "6532611745977d52dbe7b07189af551f98753498025e6b5ccbfdaef72e107fa6",
  "tournament-entry.js": "dd09ece3056b26a02adf6c7663212420ab4ff4e5cb5b9ac3106674f2e8429693",
  "tournament-local.js": "4b73d11ee45d054fa3ad59b1f53f9fa6b89efaad7975d43068a55ee3c746446f",
  "tournament-player-level.js": "a147dd5d66269251b1a8c93872cd85b98ba061e3c8265df5dcf2ac18e67274cf",
  "tournament-players-page.js": "dc280b3a701c987cbd2cba8f7211d4971225327ba331703637167da024cdf3d2",
  "tournament-rev1.css": "d36f90a8938827cc8117124517bb9eaea6df3c6db0326a39e9ac3ec93c489c23",
  "tournament-score-sync.js": "58dd71d78cf148aeb98b393c5dd43385ca64ce111d2cdca804a254b5eb84fb66",
  "tournament-team-picker.js": "3836d8020ff5e7a8d68e683f016a2b2fdd3f30fb9f8cb4f110664125a85097f2",
  "tournaments/index.html": "671cb07cd5df50e03be0f263f735f739006c049e69ddbd740693a00c03f6ba3f",
  "unfinished-rounds.js": "f9cd3c0a9263d6bec643b76984e89eecd6a0a2d0a017414136a8be0c87307059",
  "v2-session.js": "ebccd85a04707a88c21ac01cc3bf28ead70efda4b11674689230db83a6bfdd13",
  "viewer.js": "9999a4bf7cd1d6c52546d6fbfe77bd119f900018bccd8267aeb0ad5e1beb1311",
  "workspace-bounds.js": "c3a260567b54f85621c69abeecdcac5f840f56822b4869659f3538932d7c053c",
  "workspace-help.js": "5e30fbdc28172e0526643c718edc0b8da75120100c49a51e6ebf350e66ba41cb"
} /* RELEASE_DIGESTS_END */;
const DOWNLOAD_PARALLEL = 6;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const assetAddress = url => new URL(url, APP_BASE).href;
const assetName = url => url.split('?')[0].replace(/^\.\//, '');
function isReleaseShell(url) {
  return url.includes('/index.html?');
}
async function validateRequired(response, url) {
  if (!response || !response.ok) throw Error('HTTP ' + (response?.status || 'unavailable'));
  const expected = REQUIRED_DIGESTS[assetName(url)];
  if (!expected) throw Error('Missing release checksum');
  if (isReleaseShell(url)) {
    const html = await response.clone().text();
    if (!html.includes('name="scs-release" content="' + RELEASE + '"')) throw Error('Release not yet available');
  } else if (/\.(?:js|css)\?/i.test(url) && /text\/html/i.test(response.headers.get('content-type') || '')) {
    throw Error('Received a page instead of an app file');
  }
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const actual = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2,'0')).join('');
  if (actual !== expected) throw Error('Release checksum mismatch');
}
async function reuseAsset(cache, previousCaches, url, required) {
  const address = assetAddress(url);
  const current = await cache.match(address);
  if (current) {
    try { if (required) await validateRequired(current, url); else if (!current.ok) throw Error('Invalid cached file'); return true; }
    catch (_) { /* Re-download an incomplete or stale cached copy. */ }
  }
  // Old HTML shells cannot match the new version. Avoid opening and hashing
  // them repeatedly; only the exact current-release cache may resume a shell.
  if (required && isReleaseShell(url)) return false;
  for (const previous of previousCaches) {
    try {
      const response = await previous.match(address, {ignoreSearch:required});
      if (!response || !response.ok) continue;
      if (required) await validateRequired(response, url);
      await cache.put(address, response);
      return true;
    } catch (_) { /* Never reuse bytes which cannot be verified and copied. */ }
  }
  return false;
}
async function downloadAsset(cache, previousCaches, url, required, allowNetwork=true) {
  try { if (await reuseAsset(cache, previousCaches, url, required)) return 'reused'; }
  catch (error) { if (!required) return 'deferred'; /* Retry through the network if the cache lookup failed. */ }
  if (!allowNetwork) return 'deferred';
  const attempts = required ? 3 : 1;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await sleep(700 * Math.pow(2, attempt - 1));
    const address = new URL(url, APP_BASE);
    if (attempt) address.searchParams.set('_scs_retry', Date.now() + '-' + attempt);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), required ? 25000 : 8000);
    try {
      const response = await fetch(new Request(address.href, {cache:'reload', signal:controller.signal}));
      if (!response.ok) throw Error('HTTP ' + response.status);
      if (required) await validateRequired(response, url);
      await cache.put(assetAddress(url), response);
      return 'downloaded';
    } catch (error) {
      lastError = error;
      if (attempt + 1 < attempts) console.warn('Retrying SCS app asset:', url, error.message);
    } finally { clearTimeout(timeout); }
  }
  if (required) {
    const error = Error('Required app asset unavailable: ' + url + ' (' + (lastError?.message || 'network error') + ')');
    error.asset = assetName(url);
    throw error;
  }
  return 'deferred';
}
async function downloadBatch(cache, previousCaches, urls, required, allowNetwork=true) {
  let next = 0, failure, counts = {reused:0,downloaded:0,deferred:0};
  await Promise.all(Array.from({length: Math.min(DOWNLOAD_PARALLEL, urls.length)}, async () => {
    while (!failure && next < urls.length) {
      const url = urls[next++];
      try { counts[await downloadAsset(cache, previousCaches, url, required, allowNetwork)]++; }
      catch (error) { failure = error; }
    }
  }));
  if (failure) throw failure;
  return counts;
}
// Installation must not depend on CacheStorage, many network requests or
// an iOS background execution window. The user's existing consent-to-update
// flow still activates this worker only after SKIP_WAITING (or a normal
// browser lifecycle transition). No prior cache or tournament data is removed
// during installation or activation.
self.addEventListener('install', event => event.waitUntil(Promise.resolve()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const requiredUrls = [...new Set(REQUIRED)];
const requiredCode = requiredUrls.filter(url => !isReleaseShell(url));
const completeMarker = assetAddress('./.scs-offline-ready?v=' + RELEASE);
let warming, currentCacheFlight, previousCacheFlight;
async function boundedCacheRead(read,fallback) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(read),
      new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),1500);})
    ]);
  } catch (_) { return fallback; }
  finally {clearTimeout(timer);}
}
function openCache(key) {
  return boundedCacheRead(()=>caches.open(key),null);
}
function currentCache() {
  if(!currentCacheFlight)currentCacheFlight=openCache(CACHE_NAME).then(cache=>{
    if(!cache)setTimeout(()=>{currentCacheFlight=null;},10000);
    return cache;
  });
  return currentCacheFlight;
}
function matchCache(cache, url, options) {
  return cache?boundedCacheRead(()=>cache.match(url,options),undefined):Promise.resolve(undefined);
}
function oldCaches() {
  if(!previousCacheFlight)previousCacheFlight=(async()=>{
    const keys=(await boundedCacheRead(()=>caches.keys(),[])).filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).reverse();
    const rows=await Promise.all(keys.map(async key=>{
      const cache=await openCache(key);
      return cache?{key,release:key.slice(CACHE_PREFIX.length),cache}:null;
    }));
    return rows.filter(Boolean);
  })();
  return previousCacheFlight;
}
async function hasKeys(cache, urls) {
  if (!cache) return false;
  const entries=await boundedCacheRead(()=>cache.keys(),[]);
  const keys=new Set(entries.map(request=>request.url));
  return urls.every(url=>keys.has(assetAddress(url)));
}
function withRelease(url, release) {
  const address = new URL(url, APP_BASE);
  address.searchParams.set('v', release);
  return address.href;
}
async function previousShell(previous, shell) {
  // Older failed downloads can contain a shell without its code. Only use a
  // shell when that release's required code is present, never a partial cache.
  for (const entry of previous) {
    const response = await matchCache(entry.cache, withRelease(shell, entry.release));
    if (!response?.ok) continue;
    if (!await hasKeys(entry.cache, requiredCode.map(url => withRelease(url, entry.release)))) continue;
    try {
      if ((await response.clone().text()).includes('name="scs-release" content="' + entry.release + '"')) return response;
    } catch (_) {}
  }
  return null;
}
function saveLater(cache, key, response, defer) {
  if (!cache || !response?.ok) return;
  try {
    const copy = response.clone();
    // A quota error or Safari cache write failure cannot block a valid online
    // response. The old offline snapshot remains available.
    defer(Promise.resolve().then(() => cache.put(key, copy)).catch(() => {}));
  } catch (_) {}
}
async function verifiedCachedResponse(cache, previous, url, defer) {
  const address = assetAddress(url);
  const current = await matchCache(cache,address);
  if (current?.ok) {
    try { await validateRequired(current,url); return current; } catch (_) {}
  }
  if (isReleaseShell(url)) return null;
  for (const entry of previous) {
    const response = await matchCache(entry.cache,address,{ignoreSearch:true});
    if (!response?.ok) continue;
    try {
      await validateRequired(response,url);
      saveLater(cache,address,response,defer);
      return response;
    } catch (_) {}
  }
  return null;
}
async function fetchVerified(url,cache,defer) {
  for(let attempt=0;attempt<2;attempt++){
    const address=new URL(url,APP_BASE);
    if(attempt) address.searchParams.set('_scs_retry',Date.now()+'');
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(new Request(address.href,{cache:'no-store',signal:controller.signal}));
      await validateRequired(response,url);
      saveLater(cache,assetAddress(url),response,defer);
      return response;
    }catch(error){
      console.warn('SCS release file unavailable:',assetName(url),error.message);
    }finally{clearTimeout(timeout);}
  }
  return null;
}
async function warmOffline() {
  const cache = await currentCache();
  if (!cache) return;
  if (await matchCache(cache,completeMarker) && await hasKeys(cache,requiredUrls)) return;
  try {
    const previous = await oldCaches();
    const list = previous.slice(0,5).map(entry => entry.cache);
    // This work runs after the new app opens, not during installation.
    await downloadBatch(cache,list,requiredUrls,true);
    await downloadBatch(cache,list,[...new Set(ASSETS)].filter(url=>!requiredUrls.includes(url)),false);
    if (!await hasKeys(cache,requiredUrls)) return;
    await cache.put(completeMarker,new Response('ready'));
    // Retain the previous complete offline snapshot. Do not remove cached
    // releases while another app page may still be using them.
    try {
      const appClients = (await self.clients.matchAll({type:'window',includeUncontrolled:true}))
        .filter(client => new URL(client.url).href.startsWith(APP_BASE.href));
      if (appClients.length > 1) return;
      let retainedPrevious = false;
      for (const entry of previous) {
        if (!retainedPrevious && await hasKeys(entry.cache,requiredUrls.map(url=>withRelease(url,entry.release)))) {
          retainedPrevious = true;
        } else {
          await caches.delete(entry.key);previousCacheFlight=null;
        }
      }
    } catch (_) {}
  } catch (error) {
    // An offline copy may be incomplete, but online usage and old cached files
    // remain available; no failed-install state or blocking update banner.
    console.warn('SCS offline cache will resume later:',error.message);
  }
}
self.addEventListener('message', function(event) {
  if (event.data?.type === 'SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
  } else if (event.data?.type === 'WARM_RELEASE' && event.data.release === RELEASE) {
    if (!warming) warming = warmOffline().finally(()=>{warming=null;});
    event.waitUntil(warming);
  }
});

function sportShell(address){const path=new URL(address).pathname;if(!path.startsWith(APP_BASE.pathname))return null;const tail=path.slice(APP_BASE.pathname.length);if(tail===''||tail==='index.html')return APP_SHELL;const match=tail.match(/^(badminton|pickleball|scoreboard|tournaments)(?:\/(?:index\.html)?)?$/);return match?'./'+match[1]+'/index.html?v='+RELEASE:null;}
function isApiRequest(url) {
  return url.includes('supabase.co') || url.includes('workers.dev') ||
    url.includes('/db/') || url.includes('/auth/') || url.includes('/sub/') ||
    url.includes('/generate-round') || url.includes('/tournament/');
}

async function handleAppRequest(request,address,defer) {
  const cache=await currentCache();
  const shell=request.mode==='navigate'?sportShell(request.url):null;
  const version=address.searchParams.get('v');
  const code=/\.(?:js|css)$/i.test(address.pathname);
  const relative='./'+address.pathname.slice(APP_BASE.pathname.length)+'?v='+RELEASE;
  const required=code&&Object.prototype.hasOwnProperty.call(REQUIRED_DIGESTS,assetName(relative));
  if(shell){
    // A fully cached current shell remains instant/offline. Otherwise load the
    // verified online shell; if unavailable, recover the last complete shell.
    const saved=await matchCache(cache,assetAddress(shell));
    if(saved?.ok&&await hasKeys(cache,requiredCode)){
      try {await validateRequired(saved,shell);return saved;} catch(_) {}
    }
    const response=await fetchVerified(shell,cache,defer);
    if(response)return response;
    const fallback=await previousShell(await oldCaches(),shell);
    return fallback||Response.error();
  }
  if(required&&version===RELEASE){
    const current=await verifiedCachedResponse(cache,[],relative,defer);
    if(current)return current;
    const reused=await verifiedCachedResponse(null,await oldCaches(),relative,
      task=>defer(task));
    if(reused){saveLater(cache,assetAddress(relative),reused,defer);return reused;}
    return await fetchVerified(relative,cache,defer)||Response.error();
  }
  if(required&&version&&version.startsWith('Rev2-')&&version!==RELEASE){
    // Old pages and offline fallback shells must keep their exact release.
    const previous=(await oldCaches()).find(entry=>entry.release===version);
    const response=await matchCache(previous?.cache,request);
    return response||Response.error();
  }
  // Non-release resources, including the version check, use the network when
  // available and a cached response only as a fallback.
  try{
    const response=await fetch(request,{cache:'no-store'});
    if(response.ok&&response.type==='basic'&&request.mode!=='navigate')saveLater(cache,request,response,defer);
    return response;
  }catch(_){
    const current=await matchCache(cache,request);
    if(current)return current;
    for(const entry of await oldCaches()){
      const response=await matchCache(entry.cache,request);
      if(response)return response;
    }
    return Response.error();
  }
}
self.addEventListener('fetch',function(event){
  const address=new URL(event.request.url);
  if(event.request.method!=='GET'||address.origin!==APP_BASE.origin||!address.pathname.startsWith(APP_BASE.pathname)||isApiRequest(event.request.url))return;
  const tasks=[];
  const response=handleAppRequest(event.request,address,task=>tasks.push(task));
  event.respondWith(response);
  event.waitUntil(response.then(()=>Promise.allSettled(tasks),()=>Promise.allSettled(tasks)));
});
