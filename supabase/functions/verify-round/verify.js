import {replayPlayer,readReplay} from '../../../js/core/replay.js';
import {readConfigSnapshot} from '../../../js/core/level-config.js';
export function verifyRound(raw,round){
 const replay=readReplay(raw);if(!replay||replay.level!==round.level||replay.seed!==Number(round.seed)||replay.initial.length)throw Error('INVALID_REPLAY');
 if((replay.ruleset||1)!==Number(round.ruleset||1))throw Error('UNAUTHORIZED_RULESET');
 if((replay.lightPower||1)!==Number(round.light_power||1))throw Error('UNAUTHORIZED_LIGHT_POWER');
 const config=readConfigSnapshot(round.config_revision,round.level_config);
 if((replay.configRevision||0)!==config.configRevision||JSON.stringify(replay.levelConfig??null)!==JSON.stringify(config.levelConfig))throw Error('UNAUTHORIZED_LEVEL_CONFIG');
 const tools={hammer:0,arrow:0,cannon:0,shuffle:0};
 for(const a of replay.actions){if(['addMoves','addSpecials'].includes(a.kind))throw Error('UNAUTHORIZED_ACTION');if(['booster','beginBooster'].includes(a.kind))tools[a.args[0]]++;}
 const player=replayPlayer(replay,config);while(player.next()){}if(!player.verified())throw Error('REPLAY_DIVERGED');
 const game=player.game,won=game.status==='won',stars=won?(game.moves>=game.level.moves*.3?3:game.moves>=game.level.moves*.1?2:1):0;
 return {won,stars,moves:Math.max(0,game.moves),tools};
}
