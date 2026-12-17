const Permissions = Object.freeze({
  None: 0,
  Normal: 1,
  BAT: 2,
  Supporter: 4,
  Friend: 8,
  Peppy: 16,
  Tournament: 32
});

const ClientRequests = Object.freeze({
  Osu_SendUserStatus: 0,
  Osu_SendIrcMessage: 1,
  Osu_Exit: 2,
  Osu_RequestStatusUpdate: 3,
  Osu_Pong: 4,
  Osu_StartSpectating: 16,
  Osu_StopSpectating: 17,
  Osu_SpectateFrames: 18,
  Osu_ErrorReport: 20,
  Osu_CantSpectate: 21,
  Osu_SendIrcMessagePrivate: 25,
  Osu_LobbyPart: 29,
  Osu_LobbyJoin: 30,
  Osu_MatchCreate: 31,
  Osu_MatchJoin: 32,
  Osu_MatchPart: 33,
  Osu_MatchChangeSlot: 38,
  Osu_MatchReady: 39,
  Osu_MatchLock: 40,
  Osu_MatchChangeSettings: 41,
  Osu_MatchStart: 44,
  AllPlayersLoaded: 45,
  Osu_MatchScoreUpdate: 47,
  Osu_MatchComplete: 49,
  Osu_MatchChangeMods: 51,
  Osu_MatchLoadComplete: 52,
  Osu_MatchNoBeatmap: 54,
  Osu_MatchNotReady: 55,
  Osu_MatchFailed: 56,
  Osu_MatchHasBeatmap: 59,
  Osu_MatchSkipRequest: 60,
  Osu_ChannelJoin: 63,
  Osu_BeatmapInfoRequest: 68,
  Osu_MatchTransferHost: 70,
  Osu_FriendAdd: 73,
  Osu_FriendRemove: 74,
  Osu_MatchChangeTeam: 77,
  Osu_ChannelLeave: 78,
  Osu_ReceiveUpdates: 79,
  Osu_SetIrcAwayMessage: 82,
  Osu_UserStatsRequest: 85,
  Osu_Invite: 87,
  Osu_MatchChangePassword: 90,
  Osu_SpecialMatchInfoRequest: 93,
  Osu_UserPresenceRequest: 97,
  Osu_UserPresenceRequestAll: 98,
  Osu_UserToggleBlockNonFriendPM: 99,
  Osu_MatchAbort: 106,
  Osu_SpecialJoinMatchChannel: 108,
  Osu_SpecialLeaveMatchChannel: 109,
});

const ServerRequests = Object.freeze({
  Bancho_LoginReply: 5,
  Bancho_CommandError: 6,
  Bancho_SendMessage: 7,
  Bancho_Ping: 8,
  Bancho_HandleIrcChangeUsername: 9,
  Bancho_HandleIrcQuit: 10,
  Bancho_HandleOsuUpdate: 11,
  Bancho_HandleUserQuit: 12,
  Bancho_SpectatorJoined: 13,
  Bancho_SpectatorLeft: 14,
  Bancho_SpectateFrames: 15,
  Bancho_VersionUpdate: 19,
  Bancho_SpectatorCantSpectate: 22,
  Bancho_GetAttention: 23,
  Bancho_Announce: 24,
  Bancho_MatchUpdate: 26,
  Bancho_MatchNew: 27,
  Bancho_MatchDisband: 28,
  Bancho_LobbyJoin_UNUSED: 34,
  Bancho_LobbyPart_UNUSED: 35,
  Bancho_MatchJoinSuccess: 36,
  Bancho_MatchJoinFail: 37,
  Bancho_FellowSpectatorJoined: 42,
  Bancho_FellowSpectatorLeft: 43,
  Bancho_MatchStart: 46,
  Bancho_MatchScoreUpdate: 48,
  Bancho_MatchTransferHost: 50,
  Bancho_MatchAllPlayersLoaded: 53,
  Bancho_MatchPlayerFailed: 57,
  Bancho_MatchComplete: 58,
  Bancho_MatchSkip: 61,
  Bancho_Unauthorised: 62,
  Bancho_ChannelJoinSuccess: 64,
  Bancho_ChannelAvailable: 65,
  Bancho_ChannelRevoked: 66,
  Bancho_ChannelAvailableAutojoin: 67,
  Bancho_BeatmapInfoReply: 69,
  Bancho_LoginPermissions: 71,
  Bancho_FriendsList: 72,
  Bancho_ProtocolNegotiation: 75,
  Bancho_TitleUpdate: 76,
  Bancho_Monitor: 80,
  Bancho_MatchPlayerSkipped: 81,
  Bancho_UserPresence: 83,
  Irc_Only: 84,
  Bancho_Restart: 86,
  Bancho_Invite: 88,
  Bancho_ChannelListingComplete: 89,
  Bancho_MatchChangePassword: 91,
  Bancho_BanInfo: 92,
  Bancho_UserSilenced: 94,
  Bancho_UserPresenceSingle: 95,
  Bancho_UserPresenceBundle: 96,
  Bancho_UserPMBlocked: 100,
  Bancho_TargetIsSilenced: 101,
  Bancho_VersionUpdateForced: 102,
  Bancho_SwitchServer: 103,
  Bancho_AccountRestricted: 104,
  Bancho_RTX: 105,
  Bancho_SwitchTourneyServer: 107,
});

const Status = Object.freeze({
  Idle: 0,
  Afk: 1,
  Playing: 2,
  Editing: 3,
  Modding: 4,
  Multiplayer: 5,
  Watching: 6,
  Unknown: 7,
  Testing: 8,
  Submitting: 9,
  Paused: 10,
  Lobby: 11,
  Multiplaying: 12,
  OsuDirect: 13
});

const LoginErrors = Object.freeze({
  AuthenticationFailed: -1,
  OldVersion: -2,
  Banned: -4,
  NeedSupport: -6
});

// Setup bitwise values cleanly
const Mods = {
  None: 0,
  NoFail: 1 << 0,
  Easy: 1 << 1,
  Hidden: 1 << 3,
  HardRock: 1 << 4,
  SuddenDeath: 1 << 5,
  DoubleTime: 1 << 6,
  Relax: 1 << 7,
  HalfTime: 1 << 8,
  Nightcore: 1 << 9,
  Flashlight: 1 << 10,
  Autoplay: 1 << 11,
  SpunOut: 1 << 12,
  Relax2: 1 << 13,
  Perfect: 1 << 14,
  Key4: 1 << 15,
  Key5: 1 << 16,
  Key6: 1 << 17,
  Key7: 1 << 18,
  Key8: 1 << 19,
  FadeIn: 1 << 20,
  Random: 1 << 21,
  Cinema: 1 << 22,
  Target: 1 << 23,
  Key9: 1 << 24,
  KeyCoop: 1 << 25,
  Key1: 1 << 26,
  Key3: 1 << 27,
  Key2: 1 << 28,
  LastMod: 1 << 29,
};

// Map bitwise flag combinations using simple assignments
Mods.KeyMod = Mods.Key1 | Mods.Key2 | Mods.Key3 | Mods.Key4 | Mods.Key5 | Mods.Key6 | Mods.Key7 | Mods.Key8 | Mods.Key9 | Mods.KeyCoop;
Mods.FreeModAllowed = Mods.NoFail | Mods.Easy | Mods.Hidden | Mods.HardRock | Mods.SuddenDeath | Mods.Flashlight | Mods.FadeIn | Mods.Relax | Mods.Relax2 | Mods.SpunOut | Mods.KeyMod;
Mods.ScoreIncreaseMods = Mods.Hidden | Mods.HardRock | Mods.DoubleTime | Mods.Flashlight | Mods.FadeIn;

// Freeze the object after assignments are complete
Object.freeze(Mods);

const SlotTeams = Object.freeze({
  Neutral: 0,
  Blue: 1,
  Red: 2
});

const PlayModes = Object.freeze({
  Osu: 0,
  Taiko: 1,
  CatchTheBeat: 2,
  OsuMania: 3
});

const LinkId = Object.freeze({
  Set: 0,
  Beatmap: 1,
  Topic: 2,
  Post: 3,
  Checksum: 4
});

const MatchTypes = Object.freeze({
  Standard: 0,
  Powerplay: 1
});

const MatchScoringTypes = Object.freeze({
  Score: 0,
  Accuracy: 1,
  Combo: 2,
  ScoreV2: 3
});

const MatchTeamTypes = Object.freeze({
  HeadToHead: 0,
  TagCoop: 1,
  TeamVs: 2,
  TagTeamVs: 3
});

const SubmissionStatus = Object.freeze({
  Unknown: 0,
  NotSubmitted: 1,
  Pending: 2,
  EditableCutoff: 3,
  Ranked: 4,
  Approved: 5,
  Qualified: 6
});

const Ranks = Object.freeze({
  XH: 0,
  SH: 1,
  X: 2,
  S: 3,
  A: 4,
  B: 5,
  C: 6,
  D: 7,
  F: 8,
  N: 9
});

const ReceiveUpdates = Object.freeze({
  None: 0,
  All: 1,
  Friends: 2
});

const ScaleMode = Object.freeze({
  Letterbox: 0,
  WidescreenConservative: 1,
  WidescreenAlways: 2
});

const ImageFileFormat = Object.freeze({
  Bmp: 0,
  Jpg: 1,
  Png: 2
});

const FileType = Object.freeze({
  Beatmap: 0,
  BeatmapPackage: 1,
  BeatmapPackage2: 2,
  BeatmapPack: 3,
  Zip: 4,
  OsuMagnet: 5,
  OsuM: 6,
  AudioTrack: 7,
  AudioSample: 8,
  Storyboard: 9,
  Skin: 10,
  Replay: 11,
  Image: 12,
  Video: 13,
  Database: 14,
  Exe: 15,
  Unknown: 16
});

module.exports = {
  Permissions,
  ClientRequests,
  ServerRequests,
  Status,
  LoginErrors,
  Mods,
  SlotTeams,
  PlayModes,
  LinkId,
  MatchTypes,
  MatchScoringTypes,
  MatchTeamTypes,
  SubmissionStatus,
  Ranks,
  ReceiveUpdates,
  ScaleMode,
  ImageFileFormat,
  FileType
};