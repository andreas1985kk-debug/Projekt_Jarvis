# REPO_MAP.md

Generated: 2026-12-05T04:20:00.689Z | Files: 278

- `.github/scripts/check-inline-node.mjs` (24L) — exports: - | imports: node:fs, node:path, node:vm
- `showcase/jarvis/10-dither.js` (965L) — exports: -
- `showcase/jarvis/12-sidekick.js` (7L) — exports: -
- `showcase/jarvis/agent-cards.js` (145L) — exports: -
- `showcase/jarvis/agent-home.js` (539L) — exports: -
- `showcase/jarvis/agent-panel.js` (266L) — exports: -
- `showcase/jarvis/agent-tools.js` (135L) — exports: -
- `showcase/jarvis/agent.js` (1349L) — exports: -
- `showcase/jarvis/ask-bar.js` (135L) — exports: -
- `showcase/jarvis/brand-icons.js` (282L) — exports: -
- `showcase/jarvis/command-graph.js` (88L) — exports: effectiveNodeHealth:5, computeRadialPositions:8, applyBusEventToGraph:19, mountGraphWorld:46
- `showcase/jarvis/command-kanban.js` (110L) — exports: KANBAN_COLUMNS:2, groupCardsByStatus:6, buildCardViewModel:13, buildBoardCommand:35, mountKanbanBoard:47
- `showcase/jarvis/command-media.js` (39L) — exports: buildMediaPlaylist:6, mountMediaPlayer:18
- `showcase/jarvis/core.js` (858L) — exports: -
- `showcase/jarvis/glass.js` (129L) — exports: -
- `showcase/jarvis/host.js` (649L) — exports: -
- `showcase/jarvis/i18n.js` (722L) — exports: -
- `showcase/jarvis/ink.js` (2388L) — exports: -
- `showcase/jarvis/ink3d.js` (156L) — exports: -
- `showcase/jarvis/jarvis.js` (156L) — exports: -
- `showcase/jarvis/markdown.js` (192L) — exports: -
- `showcase/jarvis/minis.js` (209L) — exports: -
- `showcase/jarvis/notch.js` (879L) — exports: -
- `showcase/jarvis/pen.js` (86L) — exports: -
- `showcase/jarvis/people.js` (367L) — exports: -
- `showcase/jarvis/sfx.js` (165L) — exports: -
- `showcase/jarvis/sidebar.js` (55L) — exports: -
- `showcase/jarvis/voice-out.js` (125L) — exports: -
- `showcase/jarvis/wallpaper-layout.js` (82L) — exports: -
- `showcase/jarvis/world.js` (6L) — exports: -
- `showcase/onboarding/onboarding.js` (1648L) — exports: -
- `showcase/panel/panel.js` (1674L) — exports: -
- `showcase/tauri/sidecar/a2a-bus.mjs` (196L) — exports: BUS_EVENTS:7, AgentCardSchema:11, ConnectorNodeSchema:20, formatSseEvent:29, runStreamAdapter:32, createA2ABus:49 | imports: node:crypto, node:events, node:http, zod
- `showcase/tauri/sidecar/about.mjs` (5L) — exports: aboutJarvis:4
- `showcase/tauri/sidecar/activity.mjs` (73L) — exports: describe:11, createActivity:53
- `showcase/tauri/sidecar/agentrun.mjs` (163L) — exports: trimRun:64 | imports: @kenkaiiii/gg-agent, @kenkaiiii/gg-core, node:url, zod, ./claudecode.mjs, ./codex.mjs, ./agentstream.mjs, ./tools.mjs, ./context-shrink.mjs, node:fs, node:path, ./loopguard.mjs, ./agents.mjs
- `showcase/tauri/sidecar/agents.mjs` (640L) — exports: agentsRoot:14, AGENT_TYPES:15, RETURNS:17, DEFAULT_RETURNS:18, OPERATOR_TOOLS:24, TYPE_TOOLS:25, SCREEN_TOOLS:26, toolsFor:29, dayOf:32, clockOf:33, folderName:36, wantsAgent:49, liveAgentsText:52, agentNote:80, agentBoardCards:88, agentNews:94, newsText:113, canNudge:119, newsDesk:127, steersAfterTurn:183, holdAfterLaunch:191, checkFinish:205, agentSystem:236, createAgents:278 | imports: node:fs, node:os, node:path, zod, ./quote.mjs, ./store.mjs, ./subagents.mjs
- `showcase/tauri/sidecar/agentstream.mjs` (27L) — exports: agentEvents:3, stallWatch:10
- `showcase/tauri/sidecar/areaask.mjs` (29L) — exports: LISTEN_MS:4, listenThenAsk:12
- `showcase/tauri/sidecar/beats/make.mjs` (54L) — exports: - | imports: node:fs, node:path, node:url, ../fish.mjs, ../speaker.mjs, ../secrets.mjs
- `showcase/tauri/sidecar/board-handoff.mjs` (310L) — exports: HANDOFF_FILE:9, TOOLS:13, handoffText:22, parseClaudeTail:30, parseClaudeReply:46, latestClaudeSession:61, claudeSessions:92, detectTools:123, writeHandoffFile:135, launchTool:140, antigravityPrompt:151, isAntigravityWindow:156, projectFromAntigravityTitle:162, buildIdePickerChoices:168, findAntigravityWindow:195, findAntigravityControls:213, shouldStartNewAntigravityChat:221, sendPromptToAntigravity:229 | imports: node:child_process, node:fs, node:os, node:path
- `showcase/tauri/sidecar/brain.mjs` (202L) — exports: summaryModelFor:15, sideThinking:24, oneShot:55, transcript:73, foldPrompt:97, memoryPrompt:102, foldInput:106, memoryInput:109, parseBrain:121, memoryFacts:143, oneAtATime:155, shouldLearn:166, soundsWrong:171, skillPrompt:174, skillInput:183, parseSkill:189 | imports: @kenkaiiii/gg-agent, @kenkaiiii/gg-ai, @kenkaiiii/gg-core, ./claudecode.mjs, ./agentstream.mjs, ./safety.mjs
- `showcase/tauri/sidecar/brief.mjs` (28L) — exports: DAY_STARTS:4, briefDay:7, TODOIST_TODAY:12, briefNote:18
- `showcase/tauri/sidecar/budget.mjs` (48L) — exports: estimateEuroCost:8, createBudgetGuard:15 | imports: node:path, ./store.mjs
- `showcase/tauri/sidecar/cardimage.mjs` (29L) — exports: MAX_BYTES:7, imageDir:11, imageName:14, saveCardImage:21 | imports: node:fs/promises, node:fs, node:os, node:path
- `showcase/tauri/sidecar/catalogs.mjs` (79L) — exports: CATALOG_PROVIDERS:9, REFRESH_MS:10, RETRY_MS:11, createCatalogs:17 | imports: node:path, @kenkaiiii/gg-core, ./store.mjs
- `showcase/tauri/sidecar/channels-server.mjs` (78L) — exports: createChannelsServer:21 | imports: node:http
- `showcase/tauri/sidecar/claudecode.mjs` (569L) — exports: MCP_SERVER:12, stripToolPrefix:24, effortForThinking:25, toUsage:29, toSdkUserContent:66, renderTranscript:96, createToolBridge:230, closeSpare:336, warmSpare:369, fingerprint:468, resumeId:474, ClaudeCodeAgent:486, CLAUDE_CODE_UPDATING:531, claudeCodeInstaller:534, createClaudeBusAdapter:557 | imports: @anthropic-ai/claude-agent-sdk, @kenkaiiii/gg-agent, @kenkaiiii/gg-ai, @kenkaiiii/gg-core, zod, node:crypto, ./a2a-bus.mjs
- `showcase/tauri/sidecar/codex.mjs` (256L) — exports: MCP_SERVER:20, CODEX_MODELS:23, codexModels:28, resolveCodex:62, probeCodex:73, codexError:90, codexArgs:104, CodexAgent:189, createCodexBusAdapter:244 | imports: node:child_process, node:crypto, node:fs, node:net, node:os, node:path, @kenkaiiii/gg-agent, ./a2a-bus.mjs, ./claudecode.mjs, net
- `showcase/tauri/sidecar/comfy.mjs` (213L) — exports: COMFY_URL:9, FLUX:10, findComfy:15, snap16:18, fluxWorkflow:24, withSaveImage:60, createComfy:78, runCmd:154, launchScript:160, serverScript:173, createGpuPause:179 | imports: node:child_process, node:fs, node:os, node:path
- `showcase/tauri/sidecar/connectors-catalog.mjs` (299L) — exports: CONNECTOR_CATALOG:10, SKILL_CATALOG:113, isSkillDisabled:141, setSkillDisabled:143, activeSkills:150, ensureOptionalPonytailSkill:153, buildWallpaperConnectors:168, addConnectorFromCatalog:210, installSkillEntry:227, buildPluginsGraph:247, STABLE_GEMINI_MODELS:289, registerStableGeminiModels:295 | imports: node:os, node:path, ./mcp.mjs
- `showcase/tauri/sidecar/context-monitor.mjs` (57L) — exports: createContextMonitor:8 | imports: ./limits.mjs, ./store.mjs
- `showcase/tauri/sidecar/context-shrink.mjs` (55L) — exports: KEEP_STEPS:5, STEPS_NOTE:11, shrinkSteps:18
- `showcase/tauri/sidecar/countries.mjs` (184L) — exports: COUNTRIES:5
- `showcase/tauri/sidecar/datadir.mjs` (150L) — exports: baseDir:15, jarvisDir:17, oldBase:20, OLD_ROOT_NAME:23, moveOldRoot:30, layout:46, migrateData:95, dataPaths:140, JARVIS_DIR:147, DATA_DIR:148, CONFIG_PATH:149 | imports: node:fs, node:os, node:path
- `showcase/tauri/sidecar/diagnostics.mjs` (123L) — exports: redact:23, redactKeys:35, scrubConfig:42, tail:50, buildReport:72, run:84, activityLogs:94, reportDir:108, reportName:115, reveal:118 | imports: node:child_process, node:fs/promises, node:os, node:path
- `showcase/tauri/sidecar/draw.mjs` (858L) — exports: LIMITS:9, TONES:11, SCREEN:13, ACTIONS:14, CARDS:15, KINDS:16, tidyDraw:100, DrawArgs:110, checkDraw:120, shapeRadius:246, sameWords:257, wholeLines:259, pickTextMatch:261, windowSized:268, fitWindow:271, resolveTarget:285, resolveTargets:313, partDesc:355, quizNote:362, LIST_MAX:371, createLists:372, createParts:415, describeParts:449, photoFor:479, createPhotos:494, faviconFor:523, parseSmiles:539, checkFlow:603, flowLayers:619, findCountry:687, resolveRegion:698, parseTex:747 | imports: zod, ./safety.mjs, ./countries.mjs
- `showcase/tauri/sidecar/effort.mjs` (21L) — exports: SLOTS:3, LADDER:4, isSetting:6, resolveEffort:13
- `showcase/tauri/sidecar/errors.mjs` (172L) — exports: MAX_LINE:7, GUIDE_LINE:9, GUIDE_LINKED:11, AREA_NAMES:105, explain:140, everyLine:151, detailsText:160 | imports: ./diagnostics.mjs
- `showcase/tauri/sidecar/fish.mjs` (158L) — exports: FISH_API:7, FISH_LIVE:8, FISH_MODELS:11, FREE_MODEL:12, FISH_CHOICES:15, DEFAULT_VOICE:20, RATE:21, startRequest:25, fishAccount:32, FishVoice:50 | imports: ./msgpack.mjs
- `showcase/tauri/sidecar/focus.mjs` (63L) — exports: CHECK_MS:3, DRIFT_CHECKS:4, NUDGE_GAP_MS:5, MIN_MINUTES:6, DEFAULT_DISTRACTIONS:9, parseDistractions:14, distraction:25, startBlock:44, check:53
- `showcase/tauri/sidecar/gemini-accounts.mjs` (48L) — exports: MAX_ACCOUNTS:4, secretOf:5, accountsOf:9, addAccount:15, countUsage:24, markLimited:28, accountsView:33, freeAccount:38, quotaReset:42, isQuotaError:47
- `showcase/tauri/sidecar/gemini.mjs` (229L) — exports: GEMINI_API:8, GEMINI_MODELS:10, GEMINI_MODEL:12, GEMINI_CHOICES:15, GEMINI_RATE:19, GEMINI_PITCH:22, GEMINI_PACE:24, GEMINI_DEFAULT_VOICE:25, GEMINI_LOOK_VOICES:27, GEMINI_VOICES:29, GEMINI_TAGS:44, plain:48, speechRequest:62, geminiAccount:71, GeminiVoice:89, createGeminiBusAdapter:207 | imports: ./speech.mjs
- `showcase/tauri/sidecar/handoff-packer.mjs` (130L) — exports: createHandoffPacket:22, buildEmergencyHandoff:66, renderActiveHandoffMarkdown:88, syncHandoffFiles:124 | imports: node:child_process, node:fs, node:path
- `showcase/tauri/sidecar/imagebatch.mjs` (217L) — exports: OLLAMA_URL:10, TRIES:11, genSize:17, familySeed:24, capWords:33, loadBatch:48, batchProgress:100, runImageBatch:109 | imports: node:fs, node:fs/promises, node:path, ./comfy.mjs
- `showcase/tauri/sidecar/intro.mjs` (115L) — exports: QUESTIONS:7, opener:11, openNote:18, answerNote:22, stripNote:32, answerTurn:40, wantsSkip:45, endsChat:48, questionIn:51, plain:64, splitTurn:67, goalFrom:81, tourBeats:83, SHOWCASE:98, showcaseBeats:100 | imports: ./speech.mjs, ./reply.mjs
- `showcase/tauri/sidecar/jarvis-ipc.mjs` (86L) — exports: IPC_FILENAME:8, createJarvisIpc:17, callJarvisIpc:68 | imports: node:crypto, node:fs, node:http, node:path
- `showcase/tauri/sidecar/jarvis-mcp.mjs` (224L) — exports: MCP_PROTOCOL_VERSION:13, resolveBoardDir:15, MCP_TOOLS:29, executeJarvisMcpTool:135, handleMcpRequest:172, buildMcpEntry:199, startStdioMcpServer:204 | imports: node:fs, node:os, node:path, node:readline, node:url, ./datadir.mjs, ./jarvis-ipc.mjs, ./kanban.mjs
- `showcase/tauri/sidecar/jobs.mjs` (129L) — exports: MAX_JOBS:10, addJob:40, updateJob:58, removeJob:79, getJob:87, listJobs:89, nextJobDue:92, takeDueJobs:99, markRun:112, jobsText:123, jobBrief:128 | imports: node:crypto, node:path, ./agents.mjs, ./store.mjs
- `showcase/tauri/sidecar/kanban.mjs` (195L) — exports: CARD_STATUSES:15, createCard:43, loadCard:61, listCards:66, transitionCard:78, executeBoardCard:151, approveBoardCard:190 | imports: node:child_process, node:fs, node:os, node:path, node:util, zod, ./context-monitor.mjs, ./handoff-packer.mjs, ./safety.mjs, ./worktree.mjs
- `showcase/tauri/sidecar/limits.mjs` (121L) — exports: COOLDOWN:9, resetAt:34, limitFrom:68, becauseOf:78, isQuota:83, createLimits:86, firstFree:102, untilWords:114
- `showcase/tauri/sidecar/lite.mjs` (18L) — exports: LITE_TOOLS:4, LITE_BUDGET:5, LITE_TURNS:6, liteSystem:12
- `showcase/tauri/sidecar/live-gadgets.mjs` (319L) — exports: LIVE_GADGET_CATALOG:4, isGadgetEnabled:16, setGadgetEnabled:18, listLiveGadgets:25, isBayernName:29, normalizeOpenLigaMatch:38, normalizeEspnEvent:78, fetchBayernMatches:113, createDemoBayernGoalEvent:144, evaluateBayernMatches:165, createLiveGadgetManager:258
- `showcase/tauri/sidecar/live.mjs` (175L) — exports: LIVE_IN_RATE:18, LIVE_OUT_RATE:19, geminiConnect:23, reasonFor:29, val:38, createLive:44 | imports: ./voicemode.mjs
- `showcase/tauri/sidecar/livebrain.mjs` (128L) — exports: LIVE_GUIDANCE:16, liveDeclarations:19, langLine:38, createLiveBrain:52 | imports: @kenkaiiii/gg-ai, @kenkaiiii/gg-agent, ./live.mjs, ./tools.mjs
- `showcase/tauri/sidecar/livecall.mjs` (357L) — exports: liveErrorText:20, SWITCH_TO_CLASSIC:21, DRAW_HOLD_MS:24, CUT_IN:28, ECHO_TAIL_MS:30, hasSpeechRepeatLoop:32, WAKE_SETTLE_MS:46, MIN_LEARN_CHARS:48, createLiveCall:75, openForHighlight:320, cancelHighlightOpen:335, lookAtArea:347 | imports: ./safety.mjs
- `showcase/tauri/sidecar/local.mjs` (155L) — exports: OLLAMA:9, OLLAMA_KEY:10, LMSTUDIO:11, BUILT_IN:12, MAX_SERVERS:13, MIN_CONTEXT:15, withWindow:18, localModels:21, serverList:29, serverFor:36, serverUrl:39, newServer:48, storedKey:64, forgetLocal:72, connectLocal:79, syncLocal:91, noModelsNote:100, downNote:110, LITE_MIN_CONTEXT:116, contextNote:117, modelBillions:127, isSmallModel:131, createLocalBusAdapter:134 | imports: @kenkaiiii/gg-core
- `showcase/tauri/sidecar/localstart.mjs` (47L) — exports: startable:8, healthUrl:10, createLocalStarter:12 | imports: node:fs, ./comfy.mjs
- `showcase/tauri/sidecar/loopguard.mjs` (149L) — exports: LOOP_LIMIT:11, LOOP_MESSAGE:12, GOAL_LIMIT:16, FAIL_LIMIT:17, RAN_NOTHING_FREE:20, STUCK_MESSAGE:21, actionKey:37, errorText:78, guardTools:100 | imports: node:crypto
- `showcase/tauri/sidecar/marks.mjs` (54L) — exports: shapeOf:8, placeOf:31, describeMarks:40
- `showcase/tauri/sidecar/mcp.mjs` (442L) — exports: SECRET_MARK:15, isSecretMark:17, GOOGLE_DRIVE_MCP_PRESET:18, resolveWinMcpCommand:64, explainMcpFailure:114, importPaths:155, toConfig:163, whereOf:173, createMcp:176, createMcpTools:350 | imports: node:child_process, node:crypto, node:fs, node:os, node:path, zod, ./safety.mjs, ./store.mjs
- `showcase/tauri/sidecar/msgpack.mjs` (96L) — exports: encode:5, decode:49
- `showcase/tauri/sidecar/nlm-circuit.mjs` (89L) — exports: createNlmCircuit:7 | imports: ./secondbrain.mjs
- `showcase/tauri/sidecar/notch.mjs` (5L) — exports: pickNotch:4
- `showcase/tauri/sidecar/platform.mjs` (119L) — exports: platformLine:6, linuxSession:25, seesPointer:32, hasHotkeys:36, talkChords:40, writeChords:46, samePair:51, writeChord:56, highlightChord:65, cleanMics:73, hasVoice:80, needsVoiceModel:83, hasWakeWord:86, hasHands:90, canSnap:94, canCircle:97, micTrouble:101
- `showcase/tauri/sidecar/pointing.mjs` (82L) — exports: shotMap:4, shotUnits:10, shotFits:18, snapRect:24, toScreen:39, parseSipsSize:43, sameBounds:48, rematch:54, shotProblem:68, readProblem:77
- `showcase/tauri/sidecar/privacy-router.mjs` (28L) — exports: DEFAULT_TEXT_PATTERNS:2, classifyPrivacyText:11, routeByPrivacy:22
- `showcase/tauri/sidecar/privacy-screen.mjs` (37L) — exports: BLACK_FRAME_BASE64:2, DEFAULT_WINDOW_BLACKLIST:4, matchBlacklistedWindow:12, guardScreenCapture:27
- `showcase/tauri/sidecar/providers.mjs` (54L) — exports: openAuth:11, seesImages:18, fallbackModel:22, accountKeys:25, KEY_LINKS:28, signInCards:42, keyKinds:46, keyCards:51 | imports: @kenkaiiii/gg-core, node:fs, node:path
- `showcase/tauri/sidecar/quote.mjs` (47L) — exports: exactWords:7, userWordsBlock:15, withWords:21, handoffNote:32, askedLine:43
- `showcase/tauri/sidecar/rebrand.mjs` (29L) — exports: REBRAND:8, rebrandFiles:16 | imports: node:fs, node:url
- `showcase/tauri/sidecar/reply.mjs` (183L) — exports: EMOTES:5, EchoFilter:16, ThoughtFilter:80, ReplyStream:113
- `showcase/tauri/sidecar/repo-map.mjs` (165L) — exports: DEFAULT_IGNORE:6, SUPPORTED_EXTS:10, extractSymbols:26, collectRepoFiles:60, buildRepoMapIndex:80, renderRepoMapMarkdown:93, writeRepoMap:109, syncProjectDoc:121, countCoreLines:154, auditModuleSizes:158 | imports: node:fs, node:path
- `showcase/tauri/sidecar/route.mjs` (152L) — exports: JOB_KINDS:10, KINDS:17, JOB_PATTERNS:20, isChitchat:43, jobKinds:46, kindOfTool:62, parseSpec:65, pickHeavy:72, hybridOn:81, findModelMention:121, findModelByName:137 | imports: ./agents.mjs
- `showcase/tauri/sidecar/safety.mjs` (735L) — exports: SAFE:11, RISKY_CLICK:81, isRiskyClick:82, riskyKind:84, redactArgs:90, toolLog:105, checkRead:108, HANDOFF_TARGETS:120, checkHandoff:121, READ_ONLY_REASON:131, inReadOnly:134, isBoardCardPath:143, findChangedTestFiles:146, checkKanbanVerifyWrite:159, checkWrite:181, splitCommand:207, classifyCommand:482, checkOpen:529, isPrivateAddress:556, checkUrl:572, checkFetch:584, checkLink:594, isYes:607, checkDrawAction:615, checkSkill:651, MCP_NAME:659, checkMcpServer:667, checkMcpCall:695, normalizeE164:703, checkWhatsappSend:711, checkPhoneCall:726 | imports: node:dns/promises, node:fs, node:path
- `showcase/tauri/sidecar/secondbrain.mjs` (395L) — exports: RULES_MAX:12, checkSecondBrain:17, rulesOf:34, LOCATIONS:54, KEYS:62, SUBS:63, checkLocation:89, detectLocations:114, migrateBrain:122, resolveBrain:134, checkForm:146, createBrain:210, accountNames:241, brainName:257, desktopDir:266, makeBrainAt:282, desktopBrainDir:290, makeDesktopBrain:293, brainLayout:307, layoutFound:331, secondBrainBlock:336, saveResearchBundle:368, readContextNotes:385 | imports: node:fs, node:child_process, node:path
- `showcase/tauri/sidecar/secrets.mjs` (135L) — exports: runInput:15, retryLoad:30, createSecrets:42 | imports: node:child_process, node:fs/promises, node:path
- `showcase/tauri/sidecar/sidekick.mjs` (4337L) — exports: - | imports: ./datadir.mjs, @kenkaiiii/gg-agent, ./claudecode.mjs, ./codex.mjs, ./board-handoff.mjs, ./safety.mjs, ./agents.mjs, ./agentstream.mjs, ./catalogs.mjs, @kenkaiiii/gg-core, node:child_process, node:url, node:crypto, node:fs/promises, node:fs, node:os, node:path, node:readline, ./store.mjs, ./brain.mjs, ./brief.mjs, ./focus.mjs, ./cardimage.mjs, ./wakename.mjs, ./voicemode.mjs, ./livecall.mjs, ./areaask.mjs, ./sync.mjs, ./reply.mjs, ./voicemodel.mjs, ./tools.mjs, ./marks.mjs, ./draw.mjs, ./intro.mjs, ./speech.mjs, ./speaker.mjs, ./lite.mjs, ./quote.mjs, ./subagents.mjs, ./route.mjs, ./limits.mjs, ./effort.mjs, ./notch.mjs, ./fish.mjs, ./gemini.mjs, ./secrets.mjs, ./wintray.mjs, ./activity.mjs, ./platform.mjs, ./providers.mjs, ./local.mjs, ./diagnostics.mjs, ./errors.mjs, ./about.mjs, ./whatsnew.mjs, ./mcp.mjs, ./livebrain.mjs, ./loopguard.mjs, ./skills.mjs, ./connectors-catalog.mjs, ./live-gadgets.mjs, ./jarvis-ipc.mjs, ./whatsapp-bridge.mjs, ./sip-bridge.mjs, ./webcall-bridge.mjs, ./tunnel.mjs, ./channels-server.mjs, ./secondbrain.mjs, ./jobs.mjs, zod, ./a2a-bus.mjs, ./context-monitor.mjs, ./gemini-accounts.mjs, ./comfy.mjs, ./localstart.mjs, ./kanban.mjs, ./budget.mjs, ./nlm-circuit.mjs, ./privacy-router.mjs, ./workflows.mjs, ./viz-graphs.mjs, ./uilang.mjs
- `showcase/tauri/sidecar/sip-bridge.mjs` (664L) — exports: AUTO_BLOCKED_TOOLS:9, encodeMulawSample:18, decodeMulawSample:30, encodeAlawSample:40, decodeAlawSample:51, mulawToPcm16:62, pcm16ToMulaw:68, alawToPcm16:74, pcm16ToAlaw:80, upsample8kTo16k:86, downsample24kTo8k:97, parseAuthChallenge:110, buildDigestAuth:119, parseSipMessage:140, parseSdp:162, buildSdp:178, samePhone:197, parseSipUriUser:208, createSipBridge:241 | imports: node:crypto, node:dgram, ./live.mjs, ./livebrain.mjs, ./safety.mjs
- `showcase/tauri/sidecar/skills.mjs` (322L) — exports: SKILLS_DIR:13, MAX_SKILLS:14, slugOf:17, parseSkillFile:21, skillText:36, setExtraSkillsDir:44, listSkills:81, readSkill:108, saveSkill:115, deleteSkill:136, skillIndex:145, MAX_INSTALL_FILES:149, skillSource:158, httpGet:183, fetchSkills:219, screenSkill:270, installSkill:279, skillFiles:305, readSkillFile:317 | imports: node:crypto, node:fs, node:fs/promises, node:os, node:path, ./diagnostics.mjs, ./safety.mjs, ./store.mjs
- `showcase/tauri/sidecar/snooze.mjs` (35L) — exports: SNOOZE_WINDOW_MS:4, snoozeUntil:10, snoozeTarget:30 | imports: ./store.mjs
- `showcase/tauri/sidecar/speaker.mjs` (434L) — exports: PROVIDERS:27, trimSilence:33, BEATS:43, BEATS_DE:50, STUDIO_CAPS:58, bundledBeats:66, voiceWhy:83, voiceProblemText:84, createSpeaker:91 | imports: node:fs, node:path, node:url, ./fish.mjs, ./voicestudio.mjs, ./speech.mjs, ./gemini.mjs
- `showcase/tauri/sidecar/speech.mjs` (268L) — exports: VOICE_CUES:14, FEELS:37, cueFeel:56, CUE_INTENSITY:66, CUE:71, EMOTE_TONE:79, CueFilter:82, speakable:131, SpeechText:172, endsWithQuestion:253, LISTEN_SECS:265, listenWait:266, listensAfter:267
- `showcase/tauri/sidecar/store.mjs` (567L) — exports: jarvisRoot:12, DIR:13, writeJson:21, flushWrites:41, readJson:44, newSession:67, loadLatestSession:72, saveSession:83, pruneSessions:86, archiveFolded:99, forDisk:111, forProvider:122, fitContext:144, approxTokens:186, SUMMARY_HEAD:188, isSummary:189, compactTrigger:192, foldPrint:198, planFold:208, applyFold:223, parseDue:261, MIN_REPEAT_MS:285, parseRepeat:288, nextOccurrence:340, repeatLabel:359, nextDue:386, openCommitments:391, getCommitment:394, startOfDay:397, listItems:401, clearFinished:414, addCommitment:427, updateCommitment:448, syncSnapshot:470, applySynced:477, listFacts:488, addFact:491, pickFacts:508, touchFacts:522, clearFacts:527, forgetFact:534, takeDueReminders:544 | imports: ./datadir.mjs, ./context-shrink.mjs, node:crypto, node:fs, node:fs/promises, node:path
- `showcase/tauri/sidecar/subagents.mjs` (89L) — exports: SUBAGENTS:7, SUBAGENT_IDS:19, MAX_AT_ONCE:20, JOB_OF:24, activeCrew:29, findSubagent:41, withRole:48, DELEGATE_MODES:50, crewText:54, specialistFor:71, delegateNote:84 | imports: ./route.mjs
- `showcase/tauri/sidecar/sync.mjs` (225L) — exports: SUBDIR:16, OLD_SUBDIR:17, subdirOf:19, HEADER:20, KEY_NAME:21, MIN_PASSPHRASE:22, deriveKey:29, seal:31, unseal:38, prepareFolder:51, TOMB_DAYS:67, hashItem:74, newDevice:79, cleanRemote:94, merge:110, BRAKE_MIN:160, tooMuchGone:163, suggestFolders:167, checkFolder:179, readRemotes:191, writeOwn:215, folderReady:224 | imports: node:crypto, node:fs/promises, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/a2a-bus.test.mjs` (109L) — exports: - | imports: node:assert/strict, ../a2a-bus.mjs
- `showcase/tauri/sidecar/test/about.test.mjs` (48L) — exports: - | imports: node:assert/strict, ../about.mjs
- `showcase/tauri/sidecar/test/activity.test.mjs` (60L) — exports: - | imports: node:assert/strict, ../activity.mjs
- `showcase/tauri/sidecar/test/agenthome.test.mjs` (59L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/agentrun.test.mjs` (130L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/agents.test.mjs` (585L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, node:events, ../agents.mjs, ../safety.mjs
- `showcase/tauri/sidecar/test/agentstream.test.mjs` (44L) — exports: - | imports: node:assert/strict, @kenkaiiii/gg-agent, ../agentstream.mjs
- `showcase/tauri/sidecar/test/arabic.test.mjs` (36L) — exports: - | imports: node:assert/strict, node:fs
- `showcase/tauri/sidecar/test/areaask.test.mjs` (62L) — exports: - | imports: node:assert/strict, node:fs, ../areaask.mjs
- `showcase/tauri/sidecar/test/askbar.test.mjs` (83L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/askqueue.test.mjs` (55L) — exports: - | imports: node:assert/strict, ../tools.mjs
- `showcase/tauri/sidecar/test/board-handoff.test.mjs` (294L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../board-handoff.mjs, ../connectors-catalog.mjs, ../tools.mjs
- `showcase/tauri/sidecar/test/brain.test.mjs` (85L) — exports: - | imports: node:assert/strict, ../brain.mjs
- `showcase/tauri/sidecar/test/brainname.test.mjs` (32L) — exports: - | imports: node:assert/strict, ../secondbrain.mjs
- `showcase/tauri/sidecar/test/brainsetup-panel.test.mjs` (56L) — exports: - | imports: node:assert/strict, node:fs, node:vm, linkedom
- `showcase/tauri/sidecar/test/brainsetup-sidecar.test.mjs` (193L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url, ../secondbrain.mjs
- `showcase/tauri/sidecar/test/brief.test.mjs` (30L) — exports: - | imports: node:assert/strict
- `showcase/tauri/sidecar/test/budget.test.mjs` (54L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../budget.mjs
- `showcase/tauri/sidecar/test/cardimage.test.mjs` (25L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../cardimage.mjs
- `showcase/tauri/sidecar/test/cardsize.test.mjs` (26L) — exports: - | imports: node:assert/strict, node:fs, ../draw.mjs, ../tools.mjs
- `showcase/tauri/sidecar/test/caret.test.mjs` (19L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/catalogs.test.mjs` (97L) — exports: - | imports: node:assert/strict, node:fs/promises, node:os, node:path, @kenkaiiii/gg-core, ../catalogs.mjs, ../store.mjs
- `showcase/tauri/sidecar/test/channels.test.mjs` (184L) — exports: - | imports: node:assert/strict, node:crypto, ws, ../whatsapp-bridge.mjs, ../sip-bridge.mjs, ../webcall-bridge.mjs, ../channels-server.mjs, ../tunnel.mjs, ../tools.mjs
- `showcase/tauri/sidecar/test/claudecode.test.mjs` (213L) — exports: - | imports: node:assert/strict, zod, ../claudecode.mjs, ../agentstream.mjs, @kenkaiiii/gg-core, node:fs
- `showcase/tauri/sidecar/test/codexrun.test.mjs` (156L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/comfy.test.mjs` (142L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../comfy.mjs, ../tools.mjs
- `showcase/tauri/sidecar/test/command-center.test.mjs` (78L) — exports: - | imports: node:assert/strict, node:fs, node:path, node:url, ../../../jarvis/command-graph.js, ../../../jarvis/command-kanban.js, ../../../jarvis/command-media.js, ../repo-map.mjs
- `showcase/tauri/sidecar/test/context-monitor.test.mjs` (80L) — exports: - | imports: node:assert/strict, ../context-monitor.mjs, ../limits.mjs
- `showcase/tauri/sidecar/test/cp11-12-guide.test.mjs` (270L) — exports: - | imports: node:assert/strict, node:fs, node:vm, linkedom
- `showcase/tauri/sidecar/test/cp11-12-sidecar.test.mjs` (175L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/cp13-fakeclaude.mjs` (21L) — exports: - | imports: node:fs
- `showcase/tauri/sidecar/test/cp13-providers.test.mjs` (149L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/cp14-connections.test.mjs` (226L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/datadir.test.mjs` (169L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/deep.test.mjs` (28L) — exports: - | imports: node:assert/strict, ../tools.mjs, ../draw.mjs
- `showcase/tauri/sidecar/test/desktopdir.test.mjs` (39L) — exports: - | imports: node:assert/strict, ../secondbrain.mjs
- `showcase/tauri/sidecar/test/diagnostics.test.mjs` (63L) — exports: - | imports: node:assert/strict, node:fs/promises, node:os, node:path, ../diagnostics.mjs
- `showcase/tauri/sidecar/test/dotspelling.test.mjs` (15L) — exports: - | imports: node:assert/strict, ../draw.mjs
- `showcase/tauri/sidecar/test/draw.test.mjs` (447L) — exports: - | imports: node:assert/strict, ../draw.mjs
- `showcase/tauri/sidecar/test/e2e-classic.test.mjs` (488L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/e2e-live.test.mjs` (513L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/effort.test.mjs` (25L) — exports: - | imports: node:assert/strict, ../effort.mjs
- `showcase/tauri/sidecar/test/efforthint.test.mjs` (17L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/errors.test.mjs` (159L) — exports: - | imports: node:assert/strict, ../errors.mjs
- `showcase/tauri/sidecar/test/extensibility.test.mjs` (57L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, node:url, ../a2a-bus.mjs, ../kanban.mjs, ../repo-map.mjs
- `showcase/tauri/sidecar/test/fakeagent.mjs` (59L) — exports: FakeAgent:34 | imports: node:fs, fs
- `showcase/tauri/sidecar/test/fakecodex.mjs` (98L) — exports: - | imports: node:child_process, node:fs
- `showcase/tauri/sidecar/test/fakemcpserver.mjs` (41L) — exports: FAKE_TOOLS:5, startFakeMcp:11 | imports: node:http
- `showcase/tauri/sidecar/test/fish.test.mjs` (131L) — exports: - | imports: node:assert/strict, ../msgpack.mjs, ../fish.mjs
- `showcase/tauri/sidecar/test/focus.test.mjs` (42L) — exports: - | imports: node:assert/strict, ../focus.mjs
- `showcase/tauri/sidecar/test/gemini-accounts.test.mjs` (29L) — exports: - | imports: node:assert/strict, ../gemini-accounts.mjs
- `showcase/tauri/sidecar/test/gemini.test.mjs` (174L) — exports: - | imports: node:assert/strict, ../gemini.mjs, ../speech.mjs
- `showcase/tauri/sidecar/test/handoff-packer.test.mjs` (104L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, ../handoff-packer.mjs
- `showcase/tauri/sidecar/test/hands.test.mjs` (381L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/handshelper.test.mjs` (39L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/highlight.test.mjs` (101L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/hitrects.test.mjs` (53L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/hostclick.test.mjs` (54L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/hostlive.test.mjs` (128L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/i18n.test.mjs` (136L) — exports: - | imports: node:assert/strict, node:fs, node:vm, linkedom
- `showcase/tauri/sidecar/test/imagebatch.test.mjs` (162L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../comfy.mjs, ../imagebatch.mjs
- `showcase/tauri/sidecar/test/intro.test.mjs` (77L) — exports: - | imports: node:assert/strict, ../intro.mjs
- `showcase/tauri/sidecar/test/jarvis-mcp.test.mjs` (117L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url, ../jarvis-ipc.mjs, ../jarvis-mcp.mjs
- `showcase/tauri/sidecar/test/jobs.test.mjs` (78L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/kanban.test.mjs` (123L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../kanban.mjs
- `showcase/tauri/sidecar/test/limits.test.mjs` (137L) — exports: - | imports: node:assert/strict, ../limits.mjs
- `showcase/tauri/sidecar/test/listcard.test.mjs` (63L) — exports: - | imports: node:assert/strict, ../draw.mjs
- `showcase/tauri/sidecar/test/lite.test.mjs` (41L) — exports: - | imports: node:assert/strict, @kenkaiiii/gg-ai, ../tools.mjs, ../lite.mjs, ../local.mjs
- `showcase/tauri/sidecar/test/live-gadgets.test.mjs` (147L) — exports: - | imports: node:assert/strict, node:fs, node:path, node:url, ../connectors-catalog.mjs, ../live-gadgets.mjs
- `showcase/tauri/sidecar/test/live.test.mjs` (279L) — exports: - | imports: node:assert/strict, ../live.mjs
- `showcase/tauri/sidecar/test/livebrain.test.mjs` (264L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, zod, ../tools.mjs, ../livebrain.mjs
- `showcase/tauri/sidecar/test/livecall.test.mjs` (543L) — exports: - | imports: node:assert/strict, node:fs, ../livebrain.mjs, ../livecall.mjs, ../agents.mjs
- `showcase/tauri/sidecar/test/livecutin.test.mjs` (88L) — exports: - | imports: node:assert/strict, ../livebrain.mjs, ../livecall.mjs
- `showcase/tauri/sidecar/test/livedraw.test.mjs` (123L) — exports: - | imports: node:assert/strict, ../livebrain.mjs, ../livecall.mjs, ../tools.mjs
- `showcase/tauri/sidecar/test/livememory.test.mjs` (147L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/liveversion.test.mjs` (21L) — exports: - | imports: node:assert/strict, ../live.mjs
- `showcase/tauri/sidecar/test/local.test.mjs` (144L) — exports: - | imports: node:assert/strict, @kenkaiiii/gg-core, ../local.mjs
- `showcase/tauri/sidecar/test/localstart.test.mjs` (71L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../comfy.mjs, ../localstart.mjs
- `showcase/tauri/sidecar/test/looks.test.mjs` (104L) — exports: - | imports: node:assert/strict, node:fs, node:url, ../fish.mjs
- `showcase/tauri/sidecar/test/loopguard.test.mjs` (367L) — exports: - | imports: node:assert/strict, node:fs, node:url, ../loopguard.mjs
- `showcase/tauri/sidecar/test/markdown.test.mjs` (51L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/marks.test.mjs` (35L) — exports: - | imports: node:assert/strict, ../marks.mjs
- `showcase/tauri/sidecar/test/mcp.test.mjs` (222L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/mindmap.test.mjs` (18L) — exports: - | imports: node:assert/strict, ../draw.mjs, node:fs
- `showcase/tauri/sidecar/test/mvp-dogfood.test.mjs` (107L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, ../a2a-bus.mjs, ../context-monitor.mjs, ../kanban.mjs, ../safety.mjs
- `showcase/tauri/sidecar/test/nlm-circuit.test.mjs` (92L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../mcp.mjs, ../nlm-circuit.mjs, ../secondbrain.mjs
- `showcase/tauri/sidecar/test/notch.test.mjs` (125L) — exports: - | imports: node:assert/strict, node:fs, node:vm, ../notch.mjs
- `showcase/tauri/sidecar/test/panelpages.test.mjs` (39L) — exports: - | imports: node:assert/strict, node:fs, node:vm, node:url
- `showcase/tauri/sidecar/test/platform.test.mjs` (137L) — exports: - | imports: node:assert/strict, node:child_process, ../platform.mjs
- `showcase/tauri/sidecar/test/pointing.test.mjs` (102L) — exports: - | imports: node:assert/strict, ../pointing.mjs
- `showcase/tauri/sidecar/test/privacy-router.test.mjs` (41L) — exports: - | imports: node:assert/strict, ../privacy-router.mjs
- `showcase/tauri/sidecar/test/privacy-screen.test.mjs` (45L) — exports: - | imports: node:assert/strict, ../privacy-screen.mjs
- `showcase/tauri/sidecar/test/prompt.test.mjs` (180L) — exports: - | imports: node:assert/strict, node:fs, node:url
- `showcase/tauri/sidecar/test/providers-bus.test.mjs` (51L) — exports: - | imports: node:assert/strict, ../a2a-bus.mjs, ../claudecode.mjs, ../codex.mjs, ../gemini.mjs, ../local.mjs
- `showcase/tauri/sidecar/test/providers.test.mjs` (93L) — exports: - | imports: node:assert/strict, @kenkaiiii/gg-core, ../providers.mjs, ../safety.mjs
- `showcase/tauri/sidecar/test/quote.test.mjs` (57L) — exports: - | imports: node:assert/strict, ../quote.mjs
- `showcase/tauri/sidecar/test/rebrand.test.mjs` (46L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, node:child_process, node:url, ../rebrand.mjs
- `showcase/tauri/sidecar/test/regress-live.test.mjs` (499L) — exports: - | imports: node:assert/strict, zod, ../live.mjs, ../livebrain.mjs, ../livecall.mjs, ../voicemode.mjs
- `showcase/tauri/sidecar/test/regress-multiagent.test.mjs` (89L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, node:url, ../a2a-bus.mjs, ../budget.mjs, ../handoff-packer.mjs, ../kanban.mjs, ../mcp.mjs, ../nlm-circuit.mjs, ../privacy-router.mjs, ../privacy-screen.mjs, ../repo-map.mjs, ../safety.mjs, ../worktree.mjs
- `showcase/tauri/sidecar/test/regress-trim.test.mjs` (54L) — exports: - | imports: node:assert/strict, ../agentrun.mjs
- `showcase/tauri/sidecar/test/regress-unit.test.mjs` (230L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, node:events
- `showcase/tauri/sidecar/test/repeat.test.mjs` (141L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/reply.test.mjs` (52L) — exports: - | imports: node:assert/strict
- `showcase/tauri/sidecar/test/repo-map.test.mjs` (102L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../repo-map.mjs, ./store.mjs, zod, ./worker
- `showcase/tauri/sidecar/test/route.test.mjs` (105L) — exports: - | imports: node:assert/strict, ../route.mjs
- `showcase/tauri/sidecar/test/rtl.test.mjs` (16L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/run.mjs` (74L) — exports: - | imports: node:child_process, node:fs, node:os, node:path, node:url, ../repo-map.mjs
- `showcase/tauri/sidecar/test/safety.test.mjs` (682L) — exports: - | imports: node:assert/strict, ../safety.mjs, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/secondbrain.test.mjs` (313L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, node:url
- `showcase/tauri/sidecar/test/secrets.test.mjs` (119L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../secrets.mjs
- `showcase/tauri/sidecar/test/settingsexamples.test.mjs` (44L) — exports: - | imports: node:assert/strict, node:fs, node:url, ../voicemode.mjs, ../secondbrain.mjs
- `showcase/tauri/sidecar/test/skills.test.mjs` (148L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/skipallow.test.mjs` (67L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path, ../tools.mjs
- `showcase/tauri/sidecar/test/snooze.test.mjs` (67L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/speaker.test.mjs` (553L) — exports: - | imports: node:assert/strict, ../speaker.mjs, ../fish.mjs, node:fs
- `showcase/tauri/sidecar/test/speech.test.mjs` (222L) — exports: - | imports: node:assert/strict, ../speech.mjs
- `showcase/tauri/sidecar/test/store.test.mjs` (339L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/subagents.test.mjs` (61L) — exports: - | imports: node:assert/strict, ../subagents.mjs
- `showcase/tauri/sidecar/test/sync.test.mjs` (208L) — exports: - | imports: node:assert/strict, node:fs, node:os, node:path
- `showcase/tauri/sidecar/test/tagplace.test.mjs` (128L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/thoughtleak.test.mjs` (77L) — exports: - | imports: node:assert/strict, ../reply.mjs
- `showcase/tauri/sidecar/test/toolplay.test.mjs` (30L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/toolschema.test.mjs` (201L) — exports: - | imports: node:assert/strict, @kenkaiiii/gg-ai, ../tools.mjs, child_process, fs
- `showcase/tauri/sidecar/test/uilang.test.mjs` (43L) — exports: - | imports: node:assert/strict, ../uilang.mjs
- `showcase/tauri/sidecar/test/voicemode.test.mjs` (82L) — exports: - | imports: node:assert/strict, node:fs, node:url, ../voicemode.mjs, ../gemini.mjs
- `showcase/tauri/sidecar/test/voicemodel.test.mjs` (83L) — exports: - | imports: node:assert/strict, node:crypto, node:fs, node:http, node:os, node:path, ../voicemodel.mjs
- `showcase/tauri/sidecar/test/voiceout.test.mjs` (62L) — exports: - | imports: node:assert/strict, node:fs, node:vm
- `showcase/tauri/sidecar/test/voicestudio.test.mjs` (148L) — exports: - | imports: node:assert/strict, node:http, ../voicestudio.mjs
- `showcase/tauri/sidecar/test/wakename.test.mjs` (22L) — exports: - | imports: node:assert/strict, ../wakename.mjs
- `showcase/tauri/sidecar/test/whatsnew.test.mjs` (29L) — exports: - | imports: node:assert/strict, node:fs, ../whatsnew.mjs
- `showcase/tauri/sidecar/test/winopen.test.mjs` (13L) — exports: - | imports: node:assert/strict, ../tools.mjs
- `showcase/tauri/sidecar/test/wintray.test.mjs` (34L) — exports: - | imports: node:assert/strict, ../wintray.mjs
- `showcase/tauri/sidecar/test/workflows-wallpaper.test.mjs` (245L) — exports: - | imports: node:assert/strict, node:fs, node:module, node:os, node:path, node:url, ../workflows.mjs, ../viz-graphs.mjs, ../../../jarvis/wallpaper-layout.js
- `showcase/tauri/sidecar/test/worktree.test.mjs` (104L) — exports: - | imports: node:assert/strict, node:child_process, node:fs, node:os, node:path, ../worktree.mjs
- `showcase/tauri/sidecar/tools.mjs` (1508L) — exports: SLOW_TOOLS:27, expand:30, resolveAt:32, run:61, winOpen:76, shellFor:79, parseDesktopEntry:92, findDesktopApp:110, launch:147, fitImage:202, imageBlock:209, typedAddress:219, frontLine:232, copyText:253, sideSearchFor:263, guardFetch:269, oneYesNoAtATime:273, gpuPauseFile:291, imageProgressFile:293, lastJobFile:295, imagesBusy:300, lastJob:302, createTools:311 | imports: node:child_process, node:fs, node:fs/promises, node:os, node:path, @kenkaiiii/ggcoder/web, zod, ./pointing.mjs, ./safety.mjs, ./draw.mjs, ./intro.mjs, ./platform.mjs, ./store.mjs, ./snooze.mjs, ./jobs.mjs, ./skills.mjs, ./privacy-screen.mjs, ./comfy.mjs, ./imagebatch.mjs, ./datadir.mjs, ./board-handoff.mjs
- `showcase/tauri/sidecar/tunnel.mjs` (45L) — exports: findCloudflared:9, startQuickTunnel:19, installCloudflared:38 | imports: node:child_process, node:fs, node:path
- `showcase/tauri/sidecar/uilang.mjs` (174L) — exports: tr:152, setUiLang:161, localizeUi:164
- `showcase/tauri/sidecar/viz-graphs.mjs` (149L) — exports: brainDocs:9, buildConnectorsGraph:30, buildBrainGraph:67, buildDataAccessGraph:117 | imports: node:fs, node:path, ./connectors-catalog.mjs
- `showcase/tauri/sidecar/voicemode.mjs` (26L) — exports: VOICE_MODES:3, DEFAULT_VOICE_MODE:4, DEFAULT_LIVE_MODEL:5, voiceModeOf:8, setVoiceMode:11, liveVoiceOf:18, setLiveVoice:21
- `showcase/tauri/sidecar/voicemodel.mjs` (114L) — exports: MODEL:11, totalBytes:21, sizeLabel:22, modelDir:24, isReady:32, downloadModel:52 | imports: node:crypto, node:fs, node:fs/promises, node:path, node:stream/promises, ./datadir.mjs
- `showcase/tauri/sidecar/voicestudio.mjs` (192L) — exports: STUDIO_DEFAULT_URL:11, STUDIO_RATE:12, SENTENCE_TIMEOUT:15, FIRST_SENTENCE_TIMEOUT:16, studioUrl:19, STUDIO_MESSAGES:30, studioStatus:45, plain:77, StudioVoice:92
- `showcase/tauri/sidecar/wakename.mjs` (24L) — exports: DEFAULT_WAKE_NAME:4, cleanWakeName:11, wakeName:23
- `showcase/tauri/sidecar/webcall-bridge.mjs` (236L) — exports: createWebCallBridge:103 | imports: node:crypto, ws, ./live.mjs, ./livebrain.mjs, ./sip-bridge.mjs
- `showcase/tauri/sidecar/whatsapp-bridge.mjs` (193L) — exports: verifyWhatsappSignature:15, verifyWhatsappChallenge:25, extractWhatsappMessages:35, createWhatsappBridge:57 | imports: node:crypto, ./safety.mjs
- `showcase/tauri/sidecar/whatsnew.mjs` (48L) — exports: newer:4, whatsNewOnStart:12, KINDS:18, LIMITS:19, checkWhatsNew:21
- `showcase/tauri/sidecar/wintray.mjs` (37L) — exports: trayEntries:8, entriesFor:22, showTrayIcon:26
- `showcase/tauri/sidecar/workflows.mjs` (169L) — exports: WORKFLOW_PRESETS:12, getWorkflowPreset:24, slugifyProjectName:27, scaffoldProjectDir:35, buildProjectGraph:60, workflowPromptFor:89, buildTrayMenu:132 | imports: node:child_process, node:fs, node:path, node:util, ./repo-map.mjs, ./safety.mjs
- `showcase/tauri/sidecar/worktree.mjs` (136L) — exports: isOwnWorktree:22, worktreeSpec:29, setupWorktree:71, mergeDryRun:85, defaultKillWorktreePids:103, teardownWorktree:120 | imports: node:child_process, node:fs, node:path, node:util, ./repo-map.mjs
- `showcase/tauri/src-tauri/build.rs` (52L) — exports: - | imports: std::path::PathBuf, std::process::Command
- `showcase/tauri/src-tauri/hands-win/src/act.rs` (1012L) — exports: press_combo:34, press_key:46, type_text:57, move_to:72, click:77, wheel:87, give_back:150, act:925 | imports: crate::logic::*, crate::uia::*, crate::win::*, crate::{out, progress}, serde_json::{json, Value}, std::sync::Mutex, std::thread::sleep, std::time::{Duration, Instant}, windows::Win32::Foundation::{HWND, POINT}, windows::Win32::System::SystemInformation::GetTickCount, windows::Win32::UI::Input::KeyboardAndMouse::*, windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, SetCursorPos}
- `showcase/tauri/src-tauri/hands-win/src/capture.rs` (159L) — exports: Shot:16, grab_screen:68, grab_window:89, pixels_of:103, save:115, refine:139 | imports: crate::logic::{fit_rect, Rect, Win}, crate::win::{frame_px, hwnd, primary, px_to_pt, rect_to_px, window_rect_px}, image::codecs::jpeg::JpegEncoder, image::imageops::FilterType, image::RgbaImage, std::ffi::c_void, windows::Win32::Foundation::{HWND, RECT}, windows::Win32::Graphics::Gdi::{
    BitBlt, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB,
    CAPTUREBLT, DIB_RGB_COLORS, HDC, SRCCOPY,
}, windows::Win32::Storage::Xps::{PrintWindow, PRINT_WINDOW_FLAGS}
- `showcase/tauri/src-tauri/hands-win/src/logic.rs` (868L) — exports: Rect:6, fn:14, max_x:17, max_y:20, mid_x:23, mid_y:26, area:29, is_empty:32, intersection:35, intersects:40, union:43, contains:47, inset:50, ints:53, tenths:56, Win:63, main_window:74, newer_windows:81, current_window:89, is_browser:98, app_matches:104, hands_off:118, CT_BUTTON:149, CT_CHECKBOX:150, CT_COMBOBOX:151, CT_EDIT:152, CT_HYPERLINK:153, CT_IMAGE:154, CT_LISTITEM:155, CT_LIST:156, CT_MENU:157, CT_MENUBAR:158, CT_MENUITEM:159, CT_RADIO:160, CT_SLIDER:161, CT_SPINNER:162, CT_TABITEM:163, CT_TEXT:164, CT_TREE:165, CT_TREEITEM:166, CT_CUSTOM:167, CT_GROUP:168, CT_DATAITEM:169, CT_DOCUMENT:170, CT_SPLITBUTTON:171, CT_WINDOW:172, CT_PANE:173, CT_TABLE:174, role_word:178, kind_word:202, unicode_strokes:220, may_type:229, text_fold:236, TypeVerdict:241, type_verdict:248, TYPED_UNCONFIRMED:255, fold:257, match_score:269, MATCH_NAMES:292, click_match:295, whole_match:300, risky:340, react_waits:354, nearest_after:361, page_text:368, offscreen_text:384, MOD_CTRL:413, MOD_SHIFT:414, MOD_ALT:415, MOD_WIN:416, vk:461, is_extended:501, parse_combo:506, fit_box:577, fit_rect:676, ocr_matches:699, freehand_bounds:746, self_test:768 | imports: tests {
    #[test]
    fn self_test_passes() {
        let bad: Vec<_> = super::self_test().into_iter().filter(|c| !c.1).map(|c| c.0).collect()
- `showcase/tauri/src-tauri/hands-win/src/main.rs` (373L) — exports: out:42, fail:51, progress:56, run:301 | imports: logic, act, capture, ocr, select, uia, win, serde_json::{json, Value}, std::io::Write, logic::{app_matches, whole_match}, win::{no_window, resolve, win_info, windows}, windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED}, windows::Win32::UI::HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2}, smoke {
    use crate::logic::{app_matches, hands_off}, std::process::{Command, Stdio}, std::thread::sleep, std::time::{Duration, Instant}
- `showcase/tauri/src-tauri/hands-win/src/ocr.rs` (78L) — exports: NO_LANGUAGE:12, ocr_find:24 | imports: crate::capture::{pixels_of, Shot}, crate::logic::{fit_rect, ocr_matches, Rect, Win}, image::imageops::FilterType, image::RgbaImage, serde_json::{json, Value}, windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap}, windows::Media::Ocr::OcrEngine, windows::Storage::Streams::DataWriter
- `showcase/tauri/src-tauri/hands-win/src/select.rs` (341L) — exports: select:277 | imports: crate::capture::{grab_screen, save, Shot}, crate::logic::freehand_bounds, crate::win::force_front, std::cell::RefCell, std::ffi::c_void, windows::core::w, windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, RECT, WPARAM}, windows::Win32::Graphics::Gdi::*, windows::Win32::System::LibraryLoader::GetModuleHandleW, windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, ReleaseCapture, SetCapture, SetFocus, VK_BACK, VK_CONTROL, VK_ESCAPE, VK_RETURN, VK_SPACE, VK_TAB}, windows::Win32::UI::WindowsAndMessaging::*
- `showcase/tauri/src-tauri/hands-win/src/uia.rs` (515L) — exports: Uia:13, uia:21, i4:79, Units:90, now:92, pt:95, Node:106, editable:165, is_field:169, role:173, kind:179, label:183, Tree:188, empty:195, read:199, of_window:242, walk:278, find_text:322, scan_text:342, press_text:365, index_of:394, same:401, invoke:405, toggle:408, select:411, expand:414, collapse:417, press:421, focus:424, scroll_into_view:427, set_value:430, readable_value:436, value:444, live_rect:455, is_focused:458, focused:463, editable_now:472, browser_address:480, desktop_icons_rects:496 | imports: crate::logic::*, crate::win::{hwnd, monitors, px_to_pt, Mon}, serde_json::{json, Value}, std::sync::OnceLock, windows::core::{Interface, BSTR}, windows::Win32::Foundation::{HWND, RECT}, windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER}, windows::Win32::System::Variant::{VariantClear, VARIANT, VT_BOOL, VT_BSTR, VT_I4}, windows::Win32::UI::Accessibility::*
- `showcase/tauri/src-tauri/hands-win/src/win.rs` (497L) — exports: hwnd:27, Mon:35, pt:42, monitors:58, primary:68, scale_at_px:72, px_to_pt:77, pt_to_px:94, rect_to_px:99, exe_path:106, proc_names:156, parent_pid:171, elevated_above_me:201, is_jarvis:212, class_of:229, pid_of:235, frame_px:247, window_rect_px:255, windows:322, popups_of:327, front_hwnd:331, front_pid:336, front_hands_off:349, win_info:361, no_window:365, resolve:370, force_front:410, bring_to_front:431, window_at:449, front_title:453, primary_work_area:458, desktop_listview_hwnd:478 | imports: crate::logic::{app_matches, hands_off, main_window, Rect, Win}, serde_json::{json, Value}, std::collections::HashMap, std::ffi::c_void, std::sync::{Mutex, OnceLock}, std::thread::sleep, std::time::Duration, windows::core::{BOOL, PCWSTR, PWSTR}, windows::Win32::Foundation::{CloseHandle, HANDLE, HWND, LPARAM, POINT, RECT, TRUE}, windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS}, windows::Win32::Graphics::Gdi::{EnumDisplayMonitors, GetMonitorInfoW, MonitorFromPoint, HDC, HMONITOR, MONITORINFO, MONITOR_DEFAULTTONEAREST}, windows::Win32::Security::{GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY}, windows::Win32::Storage::FileSystem::{GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW}, windows::Win32::System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS}, windows::Win32::System::Threading::{
    AttachThreadInput, GetCurrentProcess, GetCurrentThreadId, OpenProcess, OpenProcessToken, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION,
}, windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI}, windows::Win32::UI::Input::KeyboardAndMouse::{SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VK_MENU}, windows::Win32::UI::WindowsAndMessaging::{
    BringWindowToTop, EnumChildWindows, EnumWindows, FindWindowExW, FindWindowW, GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect,
    GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindowVisible, SetForegroundWindow, ShowWindow, GWL_EXSTYLE, SW_RESTORE, WS_EX_TOOLWINDOW,
}
- `showcase/tauri/src-tauri/src/fullscreen.rs` (156L) — exports: GAME:15, Rect:19, watch:41 | imports: std::ffi::c_void, std::sync::atomic::{AtomicBool, Ordering}, std::{thread, time::Duration}, objc2::rc::autoreleasepool, objc2::runtime::AnyObject, objc2::{class, msg_send}, tauri::{AppHandle, Manager}, crate::snapshot::ns_string, tests {
    use super::*
- `showcase/tauri/src-tauri/src/linux.rs` (748L) — exports: Session:16, name:22, session:39, init:44, set_hit_rects:78, unmanaged_overlay:114, set_unmanaged:125, activate:160, left_button_down:230, keys_state:252, screenshot:439, set_clipboard:484, appimage:493, login_item:554, launch_command:593, open_releases_page:600 | imports: std::path::{Path, PathBuf}, std::sync::OnceLock, std::time::Duration, serde_json::{json, Value}, tauri::{AppHandle, Manager}, gtk::cairo::{RectangleInt, Region}, gtk::prelude::WidgetExt, gtk::prelude::{GtkWindowExt, WidgetExt}, gtk::glib::prelude::ObjectExt, gtk::glib::translate::ToGlibPtr, x11rb::connection::Connection, x11rb::protocol::xproto::{ClientMessageEvent, ConnectionExt, EventMask}, x11rb::protocol::xproto::ConnectionExt, crate::tap::{COMMAND, CONTROL, OPTION, OTHER_MOD, SHIFT}, gtk::gdk::prelude::WindowExtManual, std::collections::HashMap, std::sync::atomic::{AtomicU32, Ordering}, futures_core::Stream, zbus::{Connection, OwnedObjectPath, OwnedVariant, Proxy, Variant as V}, std::sync::atomic::{AtomicBool, Ordering}, std::sync::{Arc, Mutex}, std::task::{Poll, Waker}, tests {
    use super::*
- `showcase/tauri/src-tauri/src/main.rs` (2315L) — exports: OVERLAY_HOT:95, hide_panel:858 | imports: fullscreen, linux, sidecar, snapshot, tap, voice, wallpaper, std::fs::OpenOptions, std::io::Write, std::path::PathBuf, std::process::{Child, ChildStdin, Command, Stdio}, std::sync::atomic::{AtomicBool, AtomicU8, AtomicUsize, Ordering}, std::sync::Mutex, std::time::Instant, std::{thread, time::Duration}, serde_json::{json, Value}, tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu}, tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent}, tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Wry}, sidecar::spawn_sidecar, voice::{init_hotkeys, set_esc, set_hotkey, start_voice, stop_voice, to_voice, voice_binary}, std::os::windows::process::CommandExt, objc2::runtime::{AnyObject, Bool}, objc2::{class, msg_send}, objc2::runtime::AnyObject, tauri_plugin_dialog::DialogExt, objc2::rc::Retained, objc2::msg_send, objc2::runtime::{AnyClass, AnyObject, Bool}, objc2::{msg_send, sel}, objc2_service_management::{SMAppService, SMAppServiceStatus}, tauri_plugin_updater::UpdaterExt, tests {
    use super::*
- `showcase/tauri/src-tauri/src/sidecar.rs` (173L) — exports: QUITTING:36, spawn_sidecar:42 | imports: super::*, std::io::{BufRead, BufReader}, tests {
    use super::*
- `showcase/tauri/src-tauri/src/snapshot.rs` (90L) — exports: watch_screenshots:25 | imports: std::ffi::c_void, std::{thread, time::Duration}, objc2::rc::autoreleasepool, objc2::runtime::{AnyObject, Bool}, objc2::{class, msg_send}, tauri::{AppHandle, Manager}
- `showcase/tauri/src-tauri/src/tap.rs` (168L) — exports: CONTROL:4, OPTION:5, SHIFT:6, COMMAND:7, OTHER_MOD:9, mask:15, Tap:39, fn:42, step:49 | imports: tests {
    use super::*
- `showcase/tauri/src-tauri/src/voice.rs` (406L) — exports: voice_binary:24, start_voice:28, stop_voice:100, to_voice:110, init_hotkeys:125, set_hotkey:173, set_esc:209, highlight_mods:273 | imports: super::*, std::cell::RefCell, std::io::{BufRead, BufReader, Write}, std::process::Child, std::sync::atomic::AtomicU32, global_hotkey::{GlobalHotKeyEvent, GlobalHotKeyManager, HotKeyState}, global_hotkey::hotkey::HotKey, global_hotkey::hotkey::{Code, HotKey}, global_hotkey::hotkey::Modifiers, tests {
    use super::*
- `showcase/tauri/src-tauri/src/wallpaper.rs` (435L) — exports: WALLPAPER_LABEL:13, HotBtn:16, ensure_attached:204, set_enabled:251, forward_state:322, forward_event:331, update_buttons:343, on_cursor_tick:381 | imports: std::sync::atomic::{AtomicBool, Ordering}, std::sync::Mutex, std::time::{Duration, Instant}, std::{ffi::c_void, thread}, serde_json::{json, Value}, tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder}, crate::{left_button_down, to_sidecar}
- `showcase/tauri/src-tauri/voice-win/src/audio.rs` (373L) — exports: Resampler:15, new:23, push:27, Sink:50, new:60, feed:70, MicError:92, new:98, mic_problem:111, Source:132, read_wav:144, play_file:162, has_input:186, CHOSEN:192, unique:196, mics:209, mics:219, devices:226, devices:248, has_input:253, open_mic:258, open_mic:316 | imports: crate::{Ev, RATE}, crate::log, std::path::Path, std::sync::atomic::{AtomicBool, Ordering}, std::sync::mpsc::Sender, std::sync::{Arc, Mutex}, cpal::ErrorKind::*, cpal::traits::HostTrait, cpal::traits::DeviceTrait, cpal::traits::{DeviceTrait, HostTrait}, serde_json::json, cpal::traits::{DeviceTrait, HostTrait, StreamTrait}, cpal::{FromSample, SampleFormat, SizedSample, I24, U24}, tests {
    use super::*, cpal::{Error, ErrorKind}
- `showcase/tauri/src-tauri/voice-win/src/ink.rs` (487L) — exports: Pt:9, add_point:22, closing:37, encloses:55, capture_box:74, marks:96, draw_strokes:110, downscale:151, Ink:183, set_armed:195, follow:213, capture:270, take:281, clear:292, cursor:332, capture:388, cursor:412, capture:415 | imports: serde_json::{json, Value}, imp {
    use super::{capture_box, downscale, draw_strokes, marks, Pt, PEN}, std::ffi::c_void, windows_sys::Win32::Foundation::{POINT, RECT}, windows_sys::Win32::Graphics::Gdi::*, windows_sys::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI}, windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos, imp {
    use super::Pt, tests {
    use super::*
- `showcase/tauri/src-tauri/voice-win/src/keys.rs` (228L) — exports: CONTROL:5, OPTION:6, SHIFT:7, COMMAND:8, mask:10, Held:24, held:48, other_key_down:66, mic_allowed:72, mods_from_x11:91, other_key:103, x11_session:110, held:146, other_key_down:152, mic_allowed:158, held:167, other_key_down:170, mic_allowed:173 | imports: imp {
    use super::*, windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState, windows_sys::Win32::System::Registry::{RegGetValueW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ}, std::sync::OnceLock, x11rb::connection::Connection, x11rb::protocol::xproto::ConnectionExt, x11rb::rust_connection::RustConnection, imp::*, tests {
    use super::*
- `showcase/tauri/src-tauri/voice-win/src/main.rs` (1365L) — exports: RATE:36, emit:38, log:44, Ev:53 | imports: audio, ink, keys, wake, audio::{MicError, Sink, Source}, parakeet_rs::{ExecutionConfig, ParakeetTDT, Transcriber}, serde_json::{json, Value}, std::io::{BufRead, Write}, std::path::{Path, PathBuf}, std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender}, std::sync::{Arc, Mutex}, std::thread, std::time::{Duration, Instant}, tests {
    use super::*
- `showcase/tauri/src-tauri/voice-win/src/wake.rs` (257L) — exports: WakeWord:9, Token:22, Scan:28, custom:34, set_name:40, match_rest:76, scan:81, dropping:120, tokens:131 | imports: tests {
    use super::*
- `showcase/tauri/src-tauri/voice-win/tests/wake_e2e.rs` (90L) — exports: - | imports: std::io::{BufRead, BufReader}, std::path::PathBuf, std::process::{Command, Stdio}, std::sync::mpsc, std::time::{Duration, Instant}
- `slides/order.js` (28L) — exports: -
