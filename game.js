"use strict";
/* ============================================================
 * 微冠王城 MicroCrown v1.1.0
 * 单文件浏览器策略游戏：无依赖、免安装、打开即玩（颠覆式创新设计）
 * 灵感来源：X 推文 https://x.com/Jackie1101081/status/2130208840578908554
 * 及其文章《烈日王城全景拆解——从系统设计到运营数据的全链路分析》
 *
 * 颠覆式设计对位：
 *  免费入口+反转漏斗        -> 免登录、零门槛、单 HTML 即玩
 *  服务器权威结算           -> 种子化确定性结算，战报可回放
 *  白天黑夜系统             -> 1 天 = 150 秒的昼夜轮转（夜行军加速）
 *  程序生成武器             -> 六段式程序化武器谱系
 *  NFT 矿机 48h 累积        -> 皇冠金库离线累积封顶
 *  玩家市场 80% 硬币信号    -> 双轨经济：金币（软）+ 皇冠币（硬）
 *  多人抢怪按血量公平分配   -> 野怪奖励按伤害占比结算
 * ============================================================ */

/* ---------------- 常量 ---------------- */
const CONF = {
  DAY_SECONDS: 150,
  DAY_PHASE: 105,
  CITIES: 28,
  LORDS: 7,
  MONSTERS: 6,
  WORLD_W: 960,
  WORLD_H: 600,
  SAVE_KEY: "microcrown.save.v1",
};

const UNITS = {
  spear:  { name: "枪兵", icon: "🔱", hp: 100, atk: 22, spd: 55, cost: { gold: 45, wood: 15 }, desc: "血量厚，前排抗线" },
  knight: { name: "骠骑", icon: "🐎", hp: 150, atk: 26, spd: 85, cost: { gold: 90, wood: 10 }, desc: "高速突击，夜袭主力" },
  archer: { name: "弓手", icon: "🏹", hp: 80,  atk: 26, spd: 45, cost: { gold: 65, wood: 25 }, desc: "输出稳定，成本低" },
};

const WEAPON_TIERS = [
  { min: 1,  name: "白蜡", grade: "凡品", atk: 3 },
  { min: 4,  name: "青铜", grade: "良品", atk: 6 },
  { min: 8,  name: "精铁", grade: "上品", atk: 10 },
  { min: 13, name: "寒银", grade: "珍品", atk: 15 },
  { min: 19, name: "烈日", grade: "极品", atk: 21 },
  { min: 26, name: "皇冠", grade: "传世", atk: 28 },
];
const WEAPON_PARTS = ["刃", "锋", "脊", "环", "柄", "镡"];

function weaponFor(level, seed) {
  const tier = [...WEAPON_TIERS].reverse().find(t => level >= t.min) || WEAPON_TIERS[0];
  const part = WEAPON_PARTS[Math.abs(seed) % WEAPON_PARTS.length];
  const plus = Math.abs(seed >> 3) % 3;
  return { name: tier.name + part, grade: tier.grade, atk: tier.atk + plus };
}

/* ---------------- 工具 ---------------- */
function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const fmt = n => n >= 10000 ? (n / 1000).toFixed(1) + "k" : String(Math.floor(n));

const LORD_NAMES = ["北境公爵", "黑石伯爵", "铁湾侯爵", "灰狼男爵", "落雁领主", "霜河守望", "赤岩方伯"];
const LORD_COLORS = ["#e05c5c", "#5c8ae0", "#5ce08a", "#e0b95c", "#b95ce0", "#5cd4e0", "#e05c94"];
const MOODS = [
  "熊市别玩合约了，快去打下王城当国王。",
  "种田一时爽，夜袭火葬场。",
  "今夜月色，适合劫掠。",
  "铁蹄踏过之处，皆为王土。",
  "十字军之王，会玩吗？",
];
const CITY_NAMES = ["王城", "晨曦关", "暮云塞", "铁砧堡", "白水镇", "黑桦寨", "金穗城", "石冠城", "落雷隘", "青藤港",
  "灰烬滩", "银月城", "赤霞岭", "风语谷", "长桥屯", "古井村", "鹰巢哨", "冬麦庄", "断矛营", "烛火堂",
  "盐井镇", "雾泽城", "红杉城", "冷杉岭", "铜锣渡", "紫杉园", "双桥集", "荒星驿"];
const TICKER_POOL = [
  "交易市场今日成交 588 笔，80% 以皇冠币计价。",
  "数据库压力过大，市场查询已限流 3222 次/天。",
  "五个模块预加载完成，主入口仅 18KB。",
  "服务器权威结算已启用，不再出现『明明打下来了』。",
  "多人抢怪奖励将按伤害占比公平分配。",
  "同一时间仅允许一台设备登录（多设备冲突已修复）。",
  "撤兵回家遇到天黑？本服夜行军加速，绝不消失。",
  "烈日王城开发者 B神：熊市别玩合约了，快去打下王城当国王。",
];

/* ---------------- 状态 ---------------- */
const world = {
  seed: (Date.now() & 0x7fffffff),
  day: 1, tod: 40,
  over: false, won: false, wonShown: false, tutorialShown: false,
  paused: false,
  stats: { raids: 0, wins: 0, coinsMinted: 0, captures: 0 },
  monsterTimer: 0, tickerTimer: 10,
};

const player = {
  name: "微冠侯",
  home: 1,
  gold: 600, wood: 300, crownCoin: 0,
  level: 1, xp: 0,
  weapon: weaponFor(1, 7),
  army: { spear: 12, knight: 6, archer: 8 },
  crownUntil: null,
  nextRaidBonus: 1,
  wallLv: 1,
};

const cities = [];
const lords = [];
const monsters = [];
const marches = [];
const floaters = [];
const reports = [];
const logLines = [];

const G = {
  sel: null,               // 当前选中目标 {type:'city'|'monster', id}
  raidComp: { spear: 0, knight: 0, archer: 0 },
  vault: { accum: 0, cap: 172.8, rate: 0.06 },
  market: { price: 220, timer: 0 },
  incomeTimer: 0,
  saveTimer: 0,
  panelTimer: 0,
};

function worldSec() { return (world.day - 1) * CONF.DAY_SECONDS + world.tod; }
function isNight() { return world.tod >= CONF.DAY_PHASE; }
function dayProgress() { return world.tod / CONF.DAY_SECONDS; }

/* ---------------- 世界生成 ---------------- */
function buildWorld(seed) {
  const rng = makeRng(seed >>> 0);
  cities.length = 0; lords.length = 0; monsters.length = 0; marches.length = 0; floaters.length = 0;

  for (let i = 0; i < CONF.CITIES; i++) {
    let x = 0, y = 0, ok = false, tries = 0;
    do {
      x = 80 + rng() * (CONF.WORLD_W - 160);
      y = 80 + rng() * (CONF.WORLD_H - 160);
      ok = cities.every(c => dist(c.x, c.y, x, y) > 100);
      tries++;
    } while (!ok && tries < 500);
    const isCapital = i === 0;
    cities.push({
      id: i,
      name: CITY_NAMES[i] || ("城池" + i),
      x: Math.round(x), y: Math.round(y),
      owner: isCapital ? "capital" : (i === 1 ? "player" : "lord" + (2 <= i ? ((i - 2) % CONF.LORDS) : 0)),
      wallMax: isCapital ? 3000 : (i === 1 ? 600 : Math.round(420 + rng() * 260)),
      wall: 0,
      garrison: isCapital ? 90 : (i === 1 ? 0 : 8 + Math.floor(rng() * 11)),
      income: isCapital ? 0 : Math.round(8 + rng() * 8),
      regen: isCapital ? 0.5 : 0.3,
    });
  }
  cities.forEach(c => { c.wall = c.wallMax; });

  for (let i = 0; i < CONF.LORDS; i++) {
    lords.push({
      id: i,
      name: LORD_NAMES[i],
      color: LORD_COLORS[i],
      aggression: 0.30 + i * 0.075,
      cooldown: 30 + i * 12,
      alive: true,
    });
  }
  recountLords();

  const M_NAMES = ["石像魔像", "深渊巨蟒", "双足飞龙", "腐沼之王", "霜狼头领", "熔岩巨兽"];
  for (let i = 0; i < CONF.MONSTERS; i++) {
    let x = 0, y = 0, tries = 0;
    do {
      x = 60 + rng() * (CONF.WORLD_W - 120);
      y = 60 + rng() * (CONF.WORLD_H - 120);
      tries++;
    } while (tries < 300 && (cities.some(c => dist(c.x, c.y, x, y) < 130) || monsters.some(m => dist(m.x, m.y, x, y) < 150)));
    const level = 6 + Math.floor(rng() * 4);
    const hp = 520 + Math.floor(rng() * 320);
    monsters.push({
      id: i, name: M_NAMES[i], x: Math.round(x), y: Math.round(y),
      level, hp, hpMax: hp,
      crownGiven: false, respawn: 0,
    });
  }
}

function recountLords() {
  lords.forEach(l => {
    l.cities = cities.filter(c => c.owner === "lord" + l.id).map(c => c.id);
  });
}

function ownerLabel(owner) {
  if (owner === "player") return "你（" + player.name + "）";
  if (owner === "capital") return "无主王城（旧王朝残部）";
  if (owner.startsWith("lord")) {
    const l = lords.find(x => "lord" + x.id === owner);
    return l ? l.name : "未知诸侯";
  }
  return "未知";
}
function ownerColor(owner) {
  if (owner === "player") return "#4da3ff";
  if (owner === "capital") return "#c9a227";
  if (owner.startsWith("lord")) {
    const l = lords.find(x => "lord" + x.id === owner);
    return l ? l.color : "#888";
  }
  return "#888";
}
function kingName() {
  const cap = cities[0];
  return ownerLabel(cap.owner);
}

/* ---------------- 战力与结算 ---------------- */
function unitValue(u) { return u.hp * 0.12 + u.atk * 0.9; }

function powerOf(comp, level, weapon, bonus) {
  let p = 0, kinds = 0;
  for (const k in UNITS) {
    const n = comp[k] || 0;
    if (n > 0) { kinds++; p += n * unitValue(UNITS[k]); }
  }
  if (kinds === 3) p *= 1.12;                 // 三兵种协同加成
  p *= 1 + (level - 1) * 0.05;                // 等级成长
  if (weapon) p += weapon.atk * 4;            // 程序生成武器加成
  return p * (bonus || 1);
}

function armyCommitted() {
  let c = { spear: 0, knight: 0, archer: 0 };
  marches.forEach(m => {
    if (m.owner === "player") { for (const k in c) c[k] += m.comp[k] || 0; }
  });
  return c;
}
function armyAvailable() {
  const c = { spear: 0, knight: 0, archer: 0 };
  const committed = armyCommitted();
  for (const k in c) c[k] = Math.max(0, (player.army[k] || 0) - committed[k]);
  return c;
}

/* 确定性战斗：种子化，战报可回放（对应“服务器权威结算”） */
function resolveBattle(seed, aPower, dPower) {
  const rng = makeRng(seed >>> 0);
  const aAtk = aPower * 0.14;
  const dAtk = dPower * 0.12;
  let a = aPower, d = dPower;
  const rounds = [];
  for (let r = 1; r <= 60; r++) {
    d -= aAtk * (0.85 + 0.3 * rng());
    const dAfter = Math.max(0, d);
    let aAfter = a;
    if (dAfter > 0) {
      a -= dAtk * (0.85 + 0.3 * rng());
      aAfter = Math.max(0, a);
    }
    rounds.push({ r, a: Math.round(aAfter), d: Math.round(dAfter) });
    if (dAfter <= 0 || aAfter <= 0) break;
  }
  const awin = d <= 0 && a > 0;
  const aRatio = aPower > 0 ? clamp(a / aPower, awin ? 0.12 : 0.2, 1) : 0;
  const dRatio = dPower > 0 ? clamp(Math.max(0, d) / dPower, 0, 1) : 0;
  return { awin, rounds, aRatio, dRatio, aLeft: Math.round(a), dLeft: Math.round(Math.max(0, d)) };
}

function scaleComp(comp, ratio) {
  const out = {};
  for (const k in UNITS) out[k] = Math.floor((comp[k] || 0) * ratio);
  return out;
}
function compCount(comp) { let n = 0; for (const k in comp) n += comp[k] || 0; return n; }

/* ---------------- 战报 ---------------- */
function pushLog(msg) {
  logLines.unshift("【第" + world.day + "天】" + msg);
  if (logLines.length > 80) logLines.pop();
  updateTicker();
}
function addReport(title, win, rounds, summary) {
  reports.unshift({ id: Date.now() + Math.floor(Math.random() * 999), t: worldSec(), title, win, rounds, summary });
  if (reports.length > 40) reports.pop();
}
function addFloater(x, y, text, color) {
  floaters.push({ x, y, text, color: color || "#fff", t: 0 });
  if (floaters.length > 30) floaters.shift();
}

/* ---------------- 出兵与行军 ---------------- */
function etaSeconds(fromX, fromY, toX, toY, comp, night) {
  let spd = 55;
  for (const k in comp) if (comp[k] > 0) spd = Math.min(spd, UNITS[k].spd);
  const d = dist(fromX, fromY, toX, toY);
  return d / spd / (night ? 1.5 : 1);
}

function launchPlayerMarch(target, comp) {
  const avail = armyAvailable();
  for (const k in comp) {
    if ((comp[k] || 0) > avail[k]) return toast("兵力不足：" + UNITS[k].name);
    if ((comp[k] || 0) < 0) return toast("兵力数据异常");
  }
  if (compCount(comp) <= 0) return toast("请先配置出征兵力");
  const home = cities[player.home];
  let tx, ty;
  if (target.type === "city") { tx = cities[target.id].x; ty = cities[target.id].y; }
  else { tx = monsters[target.id].x; ty = monsters[target.id].y; }
  const dur = Math.max(3, etaSeconds(home.x, home.y, tx, ty, comp, isNight()));
  const seed = (world.seed ^ hashStr(JSON.stringify(target)) ^ ((world.day * 131 + Math.floor(world.tod * 17)) >>> 0)) >>> 0;
  marches.push({
    owner: "player", target, phase: "out",
    hx: home.x, hy: home.y, tx, ty,
    p: 0, dur, comp,
    seed,
    bonus: player.nextRaidBonus,
  });
  player.nextRaidBonus = 1;
  world.stats.raids++;
  pushLog("⚔️ 出征 " + (target.type === "city" ? cities[target.id].name : monsters[target.id].name) +
    "（" + compCount(comp) + " 人，行军约 " + Math.ceil(dur) + " 秒）");
  G.raidComp = { spear: 0, knight: 0, archer: 0 };
  renderPanel();
}

function launchLordMarch(lordId, targetCityId) {
  const lord = lords[lordId];
  const own = lord.cities.length;
  const n = Math.max(1, own);
  const comp = { spear: 5 + 3 * n, knight: 3 + 2 * n, archer: 4 + 2 * n };
  const home = cities[lord.cities[0] !== undefined ? lord.cities[0] : 0];
  const target = cities[targetCityId];
  if (!home || !target) return;
  const kingBonus = cities[0].owner === "lord" + lordId ? 1.1 : 1;
  const dur = Math.max(3, dist(home.x, home.y, target.x, target.y) / 60);
  const seed = (world.seed ^ hashStr("lord" + lordId + ":" + targetCityId + ":" + world.day)) >>> 0;
  marches.push({
    owner: "lord" + lordId, lordId, target: { type: "city", id: targetCityId }, phase: "out",
    hx: home.x, hy: home.y, tx: target.x, ty: target.y,
    p: 0, dur, comp, seed, bonus: kingBonus,
  });
}

function updateMarches(dt) {
  const nightMul = isNight() ? 1.5 : 1;
  for (let i = marches.length - 1; i >= 0; i--) {
    const m = marches[i];
    if (m.phase === "instant") m.p = 1;
    m.p += (dt * nightMul) / m.dur;
    if (m.p >= 1) { m.p = 1; resolveMarch(m); }
  }
}

function marchPos(m) {
  const t = clamp(m.p, 0, 1);
  const x = lerp(m.hx, m.tx, t), y = lerp(m.hy, m.ty, t);
  return { x, y };
}

function resolveMarch(m) {
  const idx = marches.indexOf(m);
  if (idx >= 0) marches.splice(idx, 1);

  if (m.phase === "return") {
    // 兵力始终留在玩家池中（行军中标记为“出征中”），抵达后自动恢复可用
    if (compCount(m.comp) > 0) toast("残部回城：" + compCount(m.comp) + " 人");
    renderPanel();
    return;
  }

  if (m.owner === "player") resolvePlayerArrival(m);
  else resolveLordArrival(m);
}

function resolvePlayerArrival(m) {
  if (m.target.type === "monster") {
    const mon = monsters[m.target.id];
    const power = powerOf(m.comp, player.level, player.weapon, m.bonus) * (isNight() ? 0.95 : 1);
    const dPower = mon.hp * 0.9 * (isNight() ? 1.2 : 1);
    const res = resolveBattle(m.seed, power, dPower);
    const dmgDealt = Math.min(mon.hp, power * 0.14 * res.rounds.length);
    mon.hp = Math.max(0, mon.hp - dmgDealt);
    const share = dmgDealt / mon.hpMax;
    let gold = 0, xpGain = 0, crown = 0;
    let killed = false;
    if (mon.hp <= 0) {
      killed = true;
      gold = Math.round(55 * mon.level * share);
      xpGain = Math.round(15 * mon.level * share);
      if (!mon.crownGiven && mon.level >= 8) { crown = 1; mon.crownGiven = true; }
      mon.respawn = 100 + Math.random() * 60;
      addFloater(mon.x, mon.y - 20, "讨伐成功！", "#ffd700");
      world.stats.wins++;
    } else {
      gold = Math.round(55 * mon.level * share * 0.5);
      xpGain = Math.round(15 * mon.level * share * 0.5);
      addFloater(mon.x, mon.y - 20, mon.name + " 受创撤退", "#ff8888");
    }
    player.gold += gold;
    gainXp(xpGain);
    // 结算阵亡：从玩家池中扣除损失（幸存者步行返程）
    const back = scaleComp(m.comp, res.aRatio);
    for (const k in UNITS) {
      const dead = (m.comp[k] || 0) - (back[k] || 0);
      if (dead > 0) player.army[k] = Math.max(0, (player.army[k] || 0) - dead);
    }
    marches.push({ owner: "player", target: null, phase: "return", hx: m.tx, hy: m.ty, tx: m.hx, ty: m.hy, p: 0, dur: Math.max(3, m.dur), comp: back, seed: m.seed, bonus: 1 });
    const title = "讨伐 " + mon.name + "（Lv" + mon.level + "）";
    addReport(title, mon.hp <= 0, res.rounds,
      "我方战力 " + Math.round(power) + " vs 怪物战力 " + Math.round(dPower) +
      "｜奖励按伤害占比公平分配：" + sharePercent(share) + "｜金币 +" + gold + " 经验 +" + xpGain + (crown ? "｜👑 皇冠币 +1" : ""));
    pushLog((mon.hp <= 0 ? "✅ " : "⚔️ ") + title + "：伤害占比 " + sharePercent(share) + (gold ? "，分得金币 " + gold : ""));
  } else {
    const c = cities[m.target.id];
    const isOwnCity = c.owner === "player";
    const power = powerOf(m.comp, player.level, player.weapon, m.bonus) * (isNight() ? 0.95 : 1);
    if (isOwnCity) {
      // 驻防增援：把部队放进城防驻军
      c.garrison += compCount(m.comp);
      for (const k in UNITS) player.army[k] -= (m.comp[k] || 0);
      pushLog("🛡️ " + compCount(m.comp) + " 人进驻 " + c.name + " 协防。");
      renderPanel();
      return;
    }
    const g0 = Math.floor(c.garrison), w0 = Math.round(c.wall); // 战前守军/城墙（战报用）
    const dPower = c.garrison * 12 + c.wall * 0.6;
    const res = resolveBattle(m.seed, power, dPower);
    let loot = 0, xpGain = 0;
    if (res.awin) {
      const prevOwner = c.owner;
      loot = Math.round(25 + c.income * 3 + c.wallMax * 0.08);
      xpGain = Math.round(25 + c.income * 2);
      c.owner = "player";
      c.wall = Math.max(40, Math.round(c.wallMax * 0.25));
      c.garrison = Math.max(4, Math.round(c.garrison * 0.15));
      world.stats.wins++; world.stats.captures++;
      recountLords();
      addFloater(c.x, c.y - 24, "占领 " + c.name + "！", "#ffd700");
      if (c.id === 0) onCrownCaptured("player", prevOwner);
      else pushLog("🏳️ 你攻占了 " + c.name + "（原属 " + ownerLabel(prevOwner) + "），掠得金币 " + loot + "。");
    } else {
      c.garrison = Math.max(2, Math.round(c.garrison * 0.85));
      c.wall = Math.max(0, Math.round(c.wall - c.wallMax * 0.15));
      addFloater(c.x, c.y - 24, "进攻受挫", "#ff6a6a");
      pushLog("❌ 进攻 " + c.name + " 失败，残部撤回。");
    }
    player.gold += loot;
    gainXp(xpGain);
    // 结算阵亡：从玩家池中扣除损失（幸存者步行返程）
    const back = scaleComp(m.comp, res.aRatio);
    for (const k in UNITS) {
      const dead = (m.comp[k] || 0) - (back[k] || 0);
      if (dead > 0) player.army[k] = Math.max(0, (player.army[k] || 0) - dead);
    }
    marches.push({ owner: "player", target: null, phase: "return", hx: m.tx, hy: m.ty, tx: m.hx, ty: m.hy, p: 0, dur: Math.max(3, m.dur), comp: back, seed: m.seed, bonus: 1 });
    addReport((res.awin ? "攻占 " : "进攻 ") + c.name, res.awin, res.rounds,
      "我方战力 " + Math.round(power) + " vs 守军战力 " + Math.round(dPower) +
      "（驻军 " + g0 + " · 城墙 " + w0 + "）" + (loot ? "｜战利品金币 +" + loot : "") + (xpGain ? "｜经验 +" + xpGain : ""));
  }
  renderPanel();
}

function resolveLordArrival(m) {
  const c = cities[m.target.id];
  if (!c) return;
  const power = powerOf(m.comp, 3, null, m.bonus);
  let dPower, isPlayerCity = c.owner === "player", isHome = c.id === player.home;
  if (isPlayerCity && isHome) {
    const avail = armyAvailable();
    dPower = powerOf(avail, player.level, player.weapon, 1) + c.wall * 0.6;
  } else {
    dPower = c.garrison * 12 + c.wall * 0.6;
  }
  const res = resolveBattle(m.seed, power, dPower);
  const lord = lords[m.lordId];
  if (res.awin) {
    const prevOwner = c.owner;
    c.owner = "lord" + m.lordId;
    c.wall = Math.max(40, Math.round(c.wallMax * 0.25));
    c.garrison = Math.max(4, Math.round(c.garrison * 0.2));
    if (isPlayerCity && isHome) {
      // 主城陷落：留守部队全灭（行军中的部队不受影响）
      const avail = armyAvailable();
      for (const k in UNITS) player.army[k] = Math.max(0, (player.army[k] || 0) - (avail[k] || 0));
      pushLog("💀 主城陷落！留守部队全灭，仅外出行军的队伍幸存。");
    }
    recountLords();
    addFloater(c.x, c.y - 24, lord.name + " 攻占", "#ff6a6a");
    if (c.id === 0) onCrownCaptured("lord" + m.lordId, prevOwner);
    else if (isPlayerCity) pushLog("🔥 " + lord.name + " 攻占了你的 " + c.name + "！赋税流失。");
    else pushLog("⚔️ " + lord.name + " 与 " + ownerLabel(prevOwner) + " 争夺 " + c.name + " 得手。");
  } else {
    if (isPlayerCity && isHome) {
      // 守城成功但可能有伤亡：按守方存活比例扣除损失
      const avail = armyAvailable();
      for (const k in UNITS) {
        const dead = Math.round((avail[k] || 0) * (1 - res.dRatio));
        if (dead > 0) player.army[k] = Math.max(0, (player.army[k] || 0) - dead);
      }
    }
    addFloater(c.x, c.y - 24, "击退 " + lord.name, "#7CFC9A");
    pushLog("🛡️ " + (isPlayerCity ? "你守住了 " + c.name : ownerLabel(c.owner) + " 守住了 " + c.name) + "，击退 " + lord.name + "。");
  }
  renderPanel();
}

function sharePercent(s) { return Math.round(s * 100) + "%"; }

/* ---------------- 王冠 ---------------- */
function onCrownCaptured(newOwner, prevOwner) {
  if (newOwner === "player") {
    player.crownUntil = worldSec() + 3 * CONF.DAY_SECONDS;
    pushLog("👑 你攻入王城，加冕为王！王冠将持续 3 天，期间金库自动累积皇冠币。小心：诸侯的讨伐随时到来。");
    toast("👑 加冕为王！守住王座 3 天即通关");
    lords.forEach(l => { l.cooldown = Math.min(l.cooldown, 20 + Math.random() * 20); });
  } else {
    player.crownUntil = null;
    pushLog("👑 " + ownerLabel(newOwner) + " 攻入王城称王（原：" + ownerLabel(prevOwner) + "）。天下震动！");
  }
}

function crownVaultTick(dt) {
  const cap = cities[0];
  if (cap.owner === "player" && player.crownUntil !== null) {
    if (worldSec() >= player.crownUntil) {
      if (!world.won) { triggerVictory(); }
      player.crownUntil = worldSec() + 3 * CONF.DAY_SECONDS;
      pushLog("👑 王朝稳固，王冠续期 3 天，金库继续累积。");
      return;
    }
    G.vault.accum = Math.min(G.vault.accum + G.vault.rate * dt, G.vault.cap);
  }
}

function collectVault() {
  const got = Math.floor(G.vault.accum);
  if (got <= 0) return toast("金库还没有可收取的皇冠币");
  G.vault.accum -= got;
  player.crownCoin += got;
  world.stats.coinsMinted += got;
  toast("👑 收取皇冠币 ×" + got + "（金库累积上限 48 分钟，对应矿机 48h 设定）");
  pushLog("⛏️ 从王城金库收取皇冠币 ×" + got + "。");
  renderPanel();
}

/* ---------------- 经验与武器 ---------------- */
function xpNext(lv) { return Math.round(40 * Math.pow(1.35, lv - 1)); }
function gainXp(n) {
  if (n <= 0) return;
  player.xp += n;
  while (player.xp >= xpNext(player.level)) {
    player.xp -= xpNext(player.level);
    player.level++;
    const old = player.weapon;
    player.weapon = weaponFor(player.level, (world.seed + player.level * 977) >>> 0);
    toast("⬆️ 升到 Lv" + player.level + "！程序生成武器：『" + player.weapon.name + "·" + player.weapon.grade + "』攻击 +" + player.weapon.atk + (old ? "（原 " + old.name + "）" : ""));
    pushLog("⬆️ " + player.name + " 升至 Lv" + player.level + "，锻造出新武器『" + player.weapon.name + "·" + player.weapon.grade + "』。");
  }
}

/* ---------------- 诸侯 AI ---------------- */
function lordThink(dt) {
  if (world.over) return;
  lords.forEach(l => {
    l.cooldown -= dt;
    if (!isNight() || l.cooldown > 0) return;
    if (Math.random() > l.aggression) { l.cooldown = 8 + Math.random() * 10; return; }
    const capOwner = cities[0].owner;
    let target = null;
    const playerCities = cities.filter(c => c.owner === "player").map(c => c.id);
    if (capOwner === "player" && Math.random() < 0.7) target = 0;
    else if (playerCities.length > 0 && Math.random() < 0.55) {
      target = pick(playerCities.length > 1 ? playerCities.filter(id => id !== player.home) : playerCities, Math.random);
    } else {
      const others = cities.filter(c => c.owner !== "player" && c.owner !== "capital" && c.owner !== "lord" + l.id).map(c => c.id);
      if (others.length > 0 && Math.random() < 0.4) target = pick(others, Math.random);
      else if (playerCities.length > 0) target = pick(playerCities, Math.random);
    }
    if (target === null || target === undefined) { l.cooldown = 20 + Math.random() * 20; return; }
    launchLordMarch(l.id, target);
    l.cooldown = 50 + Math.random() * 60 - l.aggression * 20;
    if (target === 0 || cities[target].owner === "player") {
      pushLog("🌙 " + l.name + "：" + pick(MOODS, Math.random));
    }
  });
}

/* ---------------- 市场与商店 ---------------- */
function marketTick(dt) {
  G.market.timer -= dt;
  if (G.market.timer <= 0) {
    G.market.timer = 8;
    const drift = (Math.random() - 0.5) * 0.12;
    G.market.price = clamp(Math.round(G.market.price * (1 + drift)), 120, 420);
  }
}
function buyCrown() {
  if (player.gold < G.market.price) return toast("金币不足（市价 " + G.market.price + " 金币/枚）");
  player.gold -= G.market.price;
  player.crownCoin += 1;
  toast("买入皇冠币 ×1，花费 " + G.market.price + " 金币");
  renderPanel();
}
function sellCrown(all) {
  const n = all ? player.crownCoin : 1;
  if (n <= 0) return toast("没有皇冠币可卖");
  const gain = G.market.price * n;
  player.crownCoin -= n;
  player.gold += gain;
  toast("卖出皇冠币 ×" + n + "，获得 " + gain + " 金币");
  pushLog("💱 玩家市场：皇冠币以 " + G.market.price + " 金币/枚成交（80% 交易以皇冠币计价）。");
  renderPanel();
}

const SHOP = [
  { id: "truce",  name: "免战牌", cost: 3, desc: "所有诸侯冷却 +120 秒，换一夜安眠" },
  { id: "swift",  name: "速行令", cost: 2, desc: "你的所有行军队伍瞬时抵达" },
  { id: "royal",  name: "王师令", cost: 6, desc: "立即免费招募 6 名骠骑" },
  { id: "banner", name: "军团旗", cost: 4, desc: "下一次出征战力 +25%" },
  { id: "repair", name: "抢修令", cost: 3, desc: "主城城墙立即修复至满" },
];
function buyItem(id) {
  const item = SHOP.find(s => s.id === id);
  if (!item) return;
  if (player.crownCoin < item.cost) return toast("皇冠币不足（需 " + item.cost + " 枚）");
  player.crownCoin -= item.cost;
  if (id === "truce") { lords.forEach(l => { l.cooldown += 120; }); toast("🪧 免战牌生效：诸侯行动普遍推迟"); }
  if (id === "swift") { marches.forEach(m => { if (m.owner === "player" && m.phase === "out") m.p = 0.999; }); toast("💨 速行令生效：队伍将在数秒内抵达"); }
  if (id === "royal") { player.army.knight += 6; toast("🐎 王师令：6 名骠骑加入部队"); }
  if (id === "banner") { player.nextRaidBonus = 1.25; toast("🚩 军团旗：下一次出征战力 +25%"); }
  if (id === "repair") { const h = cities[player.home]; h.wall = h.wallMax; toast("🧱 主城城墙已修复至满"); }
  pushLog("🛒 你花费 " + item.cost + " 皇冠币购买了『" + item.name + "』。");
  renderPanel();
}

/* ---------------- 内政 ---------------- */
function recruit(kind, n) {
  const u = UNITS[kind];
  const cost = { gold: u.cost.gold * n, wood: u.cost.wood * n };
  if (player.gold < cost.gold) return toast("金币不足");
  if (player.wood < cost.wood) return toast("木材不足");
  player.gold -= cost.gold; player.wood -= cost.wood;
  player.army[kind] += n;
  renderPanel();
}
function wallUpgrade() {
  if (player.wallLv >= 6) return toast("城墙已达最高等级");
  const cost = { gold: 120 + 70 * player.wallLv, wood: 60 + 30 * player.wallLv };
  if (player.gold < cost.gold) return toast("金币不足");
  if (player.wood < cost.wood) return toast("木材不足");
  player.gold -= cost.gold; player.wood -= cost.wood;
  player.wallLv++;
  const h = cities[player.home];
  h.wallMax = Math.round(h.wallMax * 1.4);
  h.wall = h.wallMax;
  toast("🧱 主城城墙升级 Lv" + player.wallLv + "（耐久 " + h.wallMax + "）");
  renderPanel();
}

/* ---------------- 经济 ---------------- */
function economyTick(dt) {
  G.incomeTimer += dt;
  if (G.incomeTimer >= 1) {
    const step = G.incomeTimer; G.incomeTimer = 0;
    let goldRate = 12; // 主城基础产出 /10秒
    cities.forEach(c => { if (c.owner === "player" && c.id !== player.home) goldRate += c.income; });
    player.gold += (goldRate / 10) * step;

    // 驻军回补与城墙缓慢自修
    cities.forEach(c => {
      if (c.owner !== "player" || c.id === player.home) return;
      const capG = c.id === 0 ? 90 : 25;
      if (c.garrison < capG) c.garrison = Math.min(capG, c.garrison + c.regen * step);
      if (c.wall < c.wallMax) c.wall = Math.min(c.wallMax, c.wall + c.wallMax * 0.01 * step);
    });
    const h = cities[player.home];
    if (h.wall < h.wallMax) h.wall = Math.min(h.wallMax, h.wall + h.wallMax * 0.02 * step);
  }
}

/* ---------------- 怪物 ---------------- */
function monsterTick(dt) {
  monsters.forEach(m => {
    if (m.hp < m.hpMax && m.hp > 0) m.hp = Math.min(m.hpMax, m.hp + m.hpMax * 0.01 * dt); // 缓慢回血
    if (m.hp <= 0) {
      m.respawn -= dt;
      if (m.respawn <= 0) {
        m.hp = m.hpMax; m.crownGiven = false;
        pushLog("🐗 野外大怪「" + m.name + "」刷新了（Lv" + m.level + "）。");
      }
    }
  });
}

/* ---------------- 时间与昼夜 ---------------- */
function timeTick(dt) {
  world.tod += dt;
  if (world.tod >= CONF.DAY_SECONDS) {
    world.tod -= CONF.DAY_SECONDS;
    world.day++;
    onDawn();
  }
  if (world.tod >= CONF.DAY_PHASE && world.tod - dt < CONF.DAY_PHASE) {
    pushLog("🌙 夜幕降临：行军速度 +50%，诸侯开始蠢动……");
  }
}
function onDawn() {
  pushLog("☀️ 第 " + world.day + " 天黎明。诸侯领地持续扩张，野怪回血。");
  lords.forEach(l => { l.aggression = Math.min(0.9, l.aggression + 0.02); });
}

/* ---------------- 胜负 ---------------- */
function checkHomeLoss() {
  const h = cities[player.home];
  if (h.owner !== "player" && !world.over) {
    world.over = true;
    showOverModal("你的主城 " + h.name + " 被 " + ownerLabel(h.owner) + " 攻陷，王朝覆灭。");
  }
}
function triggerVictory() {
  if (world.wonShown) return;
  world.won = true; world.wonShown = true;
  showVictoryModal();
}

/* ---------------- 主循环 ---------------- */
let lastTs = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const dtMs = Math.min(100, ts - (lastTs || ts));
  lastTs = ts;
  const dt = dtMs / 1000;

  if (!world.paused && !world.over) {
    timeTick(dt);
    economyTick(dt);
    crownVaultTick(dt);
    marketTick(dt);
    lordThink(dt);
    monsterTick(dt);
    updateMarches(dt);
    checkHomeLoss();

    world.tickerTimer -= dt;
    if (world.tickerTimer <= 0) {
      world.tickerTimer = 18 + Math.random() * 16;
      pushLog("📣 " + pick(TICKER_POOL, Math.random));
    }

    G.saveTimer += dt;
    if (G.saveTimer > 10) { G.saveTimer = 0; saveGame(false); }
    G.panelTimer += dt;
    if (G.panelTimer > 0.5) { G.panelTimer = 0; renderTop(); }
  }

  floaters.forEach(f => { f.t += dt; });
  for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t > 2.2) floaters.splice(i, 1);

  draw();
}

/* ---------------- 渲染 ---------------- */
const cv = document.getElementById("map");
const ctx = cv.getContext("2d");
let viewScale = 1, viewOx = 0, viewOy = 0;
let bgCache = null;

function makeBg() {
  const off = document.createElement("canvas");
  off.width = CONF.WORLD_W; off.height = CONF.WORLD_H;
  const o = off.getContext("2d");
  o.fillStyle = "#18231b";
  o.fillRect(0, 0, CONF.WORLD_W, CONF.WORLD_H);
  const rng = makeRng(world.seed ^ 0x5f5f);
  for (let i = 0; i < 900; i++) {
    const x = rng() * CONF.WORLD_W, y = rng() * CONF.WORLD_H;
    o.fillStyle = ["#1d2b1f", "#15201a", "#20301f", "#1a2618"][i % 4];
    o.fillRect(x, y, 2 + rng() * 8, 2 + rng() * 6);
  }
  o.strokeStyle = "rgba(255,255,255,0.035)";
  o.lineWidth = 1;
  for (let x = 0; x <= CONF.WORLD_W; x += 60) { o.beginPath(); o.moveTo(x, 0); o.lineTo(x, CONF.WORLD_H); o.stroke(); }
  for (let y = 0; y <= CONF.WORLD_H; y += 60) { o.beginPath(); o.moveTo(0, y); o.lineTo(CONF.WORLD_W, y); o.stroke(); }
  bgCache = off;
}

function resizeCanvas() {
  const wrap = document.getElementById("mapWrap");
  const w = wrap.clientWidth, h = wrap.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr;
  cv.style.width = w + "px"; cv.style.height = h + "px";
  viewScale = Math.min(w / CONF.WORLD_W, h / CONF.WORLD_H);
  viewOx = (w - CONF.WORLD_W * viewScale) / 2;
  viewOy = (h - CONF.WORLD_H * viewScale) / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function draw() {
  const w = cv.width / (window.devicePixelRatio || 1), h = cv.height / (window.devicePixelRatio || 1);
  ctx.save();
  ctx.fillStyle = "#0b0f0a";
  ctx.fillRect(0, 0, w, h);
  ctx.translate(viewOx, viewOy);
  ctx.scale(viewScale, viewScale);

  if (!bgCache) makeBg();
  ctx.drawImage(bgCache, 0, 0);

  // 行军路线
  marches.forEach(m => {
    ctx.strokeStyle = m.owner === "player" ? "rgba(120,180,255,0.35)" : "rgba(255,120,120,0.3)";
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(m.hx, m.hy); ctx.lineTo(m.tx, m.ty); ctx.stroke();
    ctx.setLineDash([]);
  });

  // 野怪
  monsters.forEach(m => {
    if (m.hp <= 0) {
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.font = "12px system-ui";
      ctx.fillText(" respawn " + Math.ceil(m.respawn) + "s", m.x - 30, m.y);
      return;
    }
    const pulse = 1 + 0.12 * Math.sin(Date.now() / 300 + m.id);
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.scale(pulse, pulse);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeStyle = "#ff8f7a"; ctx.lineWidth = 2;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    ctx.fillStyle = "#ffb4a2";
    ctx.font = "bold 12px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("Lv" + m.level + " " + m.name, m.x, m.y - 20);
    ctx.textAlign = "left";
  });

  // 城池
  cities.forEach(c => drawCity(c));

  // 行军队伍
  marches.forEach(m => {
    const pos = marchPos(m);
    const col = m.owner === "player" ? "#4da3ff" : ownerColor(m.owner);
    ctx.fillStyle = col;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(String(compCount(m.comp)), pos.x, pos.y - 10);
    ctx.textAlign = "left";
  });

  // 选中目标
  if (G.sel) {
    let sx, sy;
    if (G.sel.type === "city") { sx = cities[G.sel.id].x; sy = cities[G.sel.id].y; }
    else { sx = monsters[G.sel.id].x; sy = monsters[G.sel.id].y; }
    ctx.strokeStyle = "#ffd700";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(sx, sy, 30 + 4 * Math.sin(Date.now() / 200), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  // 昼夜遮罩：tod 0~6 为拂晓余暗，105 起入夜渐深
  let night = 0;
  if (world.tod < 6) night = 1 - world.tod / 6;
  else if (world.tod >= CONF.DAY_PHASE) night = clamp((world.tod - CONF.DAY_PHASE) / 7, 0, 1);
  if (night > 0) {
    ctx.fillStyle = "rgba(8,12,40," + (0.5 * night) + ")";
    ctx.fillRect(0, 0, CONF.WORLD_W, CONF.WORLD_H);
    // 王城与主城火光
    [cities[0], cities[player.home]].forEach(c => {
      const g = ctx.createRadialGradient(c.x, c.y, 5, c.x, c.y, 90);
      g.addColorStop(0, "rgba(255,190,80," + 0.28 * night + ")");
      g.addColorStop(1, "rgba(255,190,80,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(c.x, c.y, 90, 0, Math.PI * 2); ctx.fill();
    });
  }

  // 飘字
  floaters.forEach(f => {
    ctx.globalAlpha = clamp(1.2 - f.t / 2.2, 0, 1);
    ctx.fillStyle = f.color;
    ctx.font = "bold 14px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(f.text, f.x, f.y - f.t * 22);
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  });

  ctx.restore();
}

function drawCity(c) {
  const big = c.id === 0;
  const w = big ? 54 : 36, h = big ? 40 : 26;
  const col = ownerColor(c.owner);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(c.x - w / 2 + 3, c.y - h / 2 + 4, w, h);
  ctx.fillStyle = "#2b2b33";
  ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(c.x - w / 2, c.y - h / 2);
  ctx.lineTo(c.x, c.y - h / 2 - (big ? 18 : 12));
  ctx.lineTo(c.x + w / 2, c.y - h / 2);
  ctx.closePath();
  ctx.fill();

  // 城墙弧
  if (c.wall > c.wallMax * 0.05) {
    ctx.strokeStyle = "rgba(220,220,220,0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, (big ? 42 : 30), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (c.wall / c.wallMax));
    ctx.stroke();
  }

  // 王冠标记
  if (c.id === 0) {
    ctx.font = "16px system-ui";
    ctx.fillText("👑", c.x - 8, c.y - h / 2 - 24);
  }

  ctx.fillStyle = "#e8e2d0";
  ctx.font = (big ? "bold 13px" : "11px") + " system-ui";
  ctx.textAlign = "center";
  ctx.fillText(c.name, c.x, c.y + h / 2 + 14);
  ctx.fillStyle = "rgba(232,226,208,0.7)";
  ctx.font = "10px system-ui";
  const own = c.owner === "player" ? "你" : ownerLabel(c.owner);
  ctx.fillText(own + " · 守" + Math.floor(c.garrison) + " · 墙" + Math.floor(c.wall), c.x, c.y + h / 2 + 26);
  ctx.textAlign = "left";
}

/* ---------------- 输入 ---------------- */
function canvasToWorld(evt) {
  const rect = cv.getBoundingClientRect();
  const x = (evt.clientX - rect.left - viewOx) / viewScale;
  const y = (evt.clientY - rect.top - viewOy) / viewScale;
  return { x, y };
}
cv.addEventListener("click", evt => {
  if (world.over) return;
  const p = canvasToWorld(evt);
  let hit = null;
  for (const m of monsters) { if (m.hp > 0 && dist(p.x, p.y, m.x, m.y) < 26) { hit = { type: "monster", id: m.id }; break; } }
  if (!hit) {
    for (const c of cities) { if (dist(p.x, p.y, c.x, c.y) < (c.id === 0 ? 46 : 34)) { hit = { type: "city", id: c.id }; break; } }
  }
  if (hit) {
    G.sel = hit;
    if (hit.type === "city" && hit.id === player.home) setTab("home");
    else setTab("target");
    renderPanel();
  }
});

/* ---------------- UI ---------------- */
const $ = id => document.getElementById(id);
const elTop = $("topStats"), elPanel = $("panel"), elTicker = $("tickerText");

function setTab(t) {
  G.ui = G.ui || {};
  G.ui.tab = t;
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === t));
  renderPanel();
}
window.setTab = setTab;

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  $("toasts").appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function updateTicker() {
  if (elTicker && logLines[0]) elTicker.textContent = logLines[0];
}

function renderTop() {
  const xpMax = xpNext(player.level);
  const nightIcon = isNight() ? "🌙" : "☀️";
  const king = kingName();
  const crowned = cities[0].owner === "player";
  const remain = crowned && player.crownUntil !== null ? Math.max(0, Math.ceil(player.crownUntil - worldSec())) : null;
  elTop.innerHTML =
    '<span class="res">🪙 ' + fmt(player.gold) + '</span>' +
    '<span class="res">🪵 ' + fmt(player.wood) + '</span>' +
    '<span class="res">👑 ' + player.crownCoin + '</span>' +
    '<span class="res">Lv' + player.level + ' <small>' + player.xp + '/' + xpMax + '</small></span>' +
    '<span class="res">⚔ ' + player.weapon.name + '·' + player.weapon.grade + ' +' + player.weapon.atk + '</span>' +
    '<span class="res">' + nightIcon + ' 第' + world.day + '天 ' + Math.floor(dayProgress() * 100) + '%</span>' +
    '<span class="res">王座: ' + king + (remain !== null ? '（守 ' + remain + 's）' : '') + '</span>';
}

function renderPanel() {
  const tab = (G.ui && G.ui.tab) || "target";
  if (tab === "target") renderTargetTab();
  else if (tab === "home") renderHomeTab();
  else if (tab === "market") renderMarketTab();
  else if (tab === "reports") renderReportsTab();
}

function renderTargetTab() {
  let html = '<h3>🎯 出征目标</h3>';
  if (!G.sel) {
    html += '<p class="dim">点击地图上的城池或野怪作为目标。<br>提示：夜晚行军 +50% 速度；三兵种齐编有 12% 协同加成。</p>';
  } else if (G.sel.type === "monster") {
    const m = monsters[G.sel.id];
    if (m.hp <= 0) {
      html += '<p class="dim">' + m.name + ' 已被讨伐，' + Math.ceil(m.respawn) + ' 秒后刷新。</p>';
    } else {
      html += '<p><b>' + m.name + '</b> Lv' + m.level + '（6~9 级大怪）</p>' +
        '<p class="dim">生命 ' + Math.floor(m.hp) + '/' + m.hpMax + '｜击败掉落大量金币' + (m.level >= 8 && !m.crownGiven ? '与 1 枚皇冠币' : '') + '｜奖励按伤害占比公平分配</p>';
      html += raidCompHtml();
    }
  } else {
    const c = cities[G.sel.id];
    const isOwn = c.owner === "player";
    html += '<p><b>' + c.name + '</b>（' + (c.id === 0 ? "王城" : "城池") + '）</p>' +
      '<p class="dim">归属：' + ownerLabel(c.owner) + '｜驻军 ' + Math.floor(c.garrison) + '｜城墙 ' + Math.floor(c.wall) + '/' + c.wallMax + '｜' +
      (c.id === 0 ? '攻陷即称王 👑' : '占领后每 10 秒产出 ' + c.income + ' 金币') + '</p>';
    if (isOwn && c.id !== player.home) {
      html += '<p class="dim">你的城池：可派兵进驻协防（增加 garrison）。</p>';
      html += raidCompHtml(true);
    } else if (!isOwn) {
      html += raidCompHtml();
    } else {
      html += '<p class="dim">这是你的主城。切到「内政」经营。</p>';
    }
  }
  html += inFlightHtml();
  elPanel.innerHTML = html;
  bindRaidComp();
}

function raidCompHtml(garrisonMode) {
  const avail = armyAvailable();
  let html = '<div class="raidbox"><h4>' + (garrisonMode ? "驻防配置" : "出征兵力") + '</h4>';
  for (const k in UNITS) {
    const u = UNITS[k];
    html += '<div class="urow"><span>' + u.icon + ' ' + u.name + '</span>' +
      '<span class="dim">可用 ' + avail[k] + '</span>' +
      '<span><button data-dec="' + k + '">−</button> <b id="rc_' + k + '">' + (G.raidComp[k] || 0) + '</b> <button data-inc="' + k + '">＋</button></span></div>';
  }
  html += '<p class="dim" id="raidEst"></p>' +
    '<button id="btnRaid" class="primary">' + (garrisonMode ? "派驻协防" : "⚔️ 出征") + '</button></div>';
  return html;
}

function bindRaidComp() {
  document.querySelectorAll("[data-inc]").forEach(b => b.onclick = () => {
    const k = b.dataset.inc;
    const avail = armyAvailable()[k];
    G.raidComp[k] = Math.min(avail, (G.raidComp[k] || 0) + 1);
    renderPanel();
  });
  document.querySelectorAll("[data-dec]").forEach(b => b.onclick = () => {
    const k = b.dataset.dec;
    G.raidComp[k] = Math.max(0, (G.raidComp[k] || 0) - 1);
    renderPanel();
  });
  const btn = $("btnRaid");
  if (btn) btn.onclick = () => {
    if (!G.sel) return toast("先点击地图选择目标");
    const comp = { spear: G.raidComp.spear || 0, knight: G.raidComp.knight || 0, archer: G.raidComp.archer || 0 };
    if (compCount(comp) <= 0) return toast("请配置兵力");
    if (G.sel.type === "city" && cities[G.sel.id].owner === "player") {
      // 驻防
      const c = cities[G.sel.id];
      c.garrison += compCount(comp);
      for (const k in UNITS) player.army[k] -= (comp[k] || 0);
      pushLog("🛡️ " + compCount(comp) + " 人进驻 " + c.name + " 协防。");
      G.raidComp = { spear: 0, knight: 0, archer: 0 };
      renderPanel();
    } else {
      launchPlayerMarch(G.sel, comp);
    }
  };
  updateRaidEstimate();
}

function updateRaidEstimate() {
  const est = $("raidEst");
  if (!est || !G.sel) return;
  const comp = { spear: G.raidComp.spear || 0, knight: G.raidComp.knight || 0, archer: G.raidComp.archer || 0 };
  if (compCount(comp) <= 0) { est.textContent = ""; return; }
  let tx, ty, label;
  if (G.sel.type === "city") { const c = cities[G.sel.id]; tx = c.x; ty = c.y; label = c.name; }
  else { const m = monsters[G.sel.id]; tx = m.x; ty = m.y; label = m.name; }
  const home = cities[player.home];
  const etaDay = etaSeconds(home.x, home.y, tx, ty, comp, false);
  const etaNight = etaSeconds(home.x, home.y, tx, ty, comp, true);
  const power = powerOf(comp, player.level, player.weapon, player.nextRaidBonus > 1 ? player.nextRaidBonus : 1);
  est.textContent = "目标 " + label + "｜白天行军 " + Math.ceil(etaDay) + "s / 夜晚 " + Math.ceil(etaNight) + "s｜预估战力 " + Math.round(power);
}

function inFlightHtml() {
  const mine = marches.filter(m => m.owner === "player");
  if (mine.length === 0) return "";
  let html = '<h4>🚩 行军中（可召回）</h4>';
  mine.forEach((m, i) => {
    const label = m.phase === "return" ? "回城途中" : ("→ " + (m.target && m.target.type === "city" ? cities[m.target.id].name : (m.target ? monsters[m.target.id].name : "回城")));
    html += '<div class="mrow"><span>' + label + ' · ' + compCount(m.comp) + '人 · ' + Math.round(m.p * 100) + '%</span>' +
      (m.phase === "out" ? '<button data-recall="' + i + '">召回</button>' : '') + '</div>';
  });
  elPanel; // noop
  setTimeout(() => {
    document.querySelectorAll("[data-recall]").forEach(b => b.onclick = () => {
      const m = marches.filter(x => x.owner === "player")[Number(b.dataset.recall)];
      if (!m) return;
      m.phase = "return";
      const pos = marchPos(m);
      m.hx = pos.x; m.hy = pos.y;
      m.tx = cities[player.home].x; m.ty = cities[player.home].y;
      const d = dist(m.hx, m.hy, m.tx, m.ty);
      const spd = Math.min(...Object.keys(m.comp).filter(k => m.comp[k] > 0).map(k => UNITS[k].spd), 55);
      m.dur = Math.max(2, d / spd);
      toast("队伍召回中……（天黑也不消失）");
      renderPanel();
    });
  }, 0);
  return html;
}

function renderHomeTab() {
  const h = cities[player.home];
  const avail = armyAvailable();
  let html = '<h3>🏠 内政 · ' + h.name + '</h3>';
  html += '<p class="dim">主城基础产出 12 金币/10秒，每占领一城另有产出。城墙缓慢自修。</p>';
  html += '<h4>招募（即时入列）</h4>';
  for (const k in UNITS) {
    const u = UNITS[k];
    html += '<div class="urow"><span>' + u.icon + ' ' + u.name + ' <small class="dim">🪙' + u.cost.gold + ' 🪵' + u.cost.wood + '</small></span>' +
      '<span>库存 ' + (player.army[k] || 0) + '</span>' +
      '<span><button data-r1="' + k + '">+1</button> <button data-r5="' + k + '">+5</button></span></div>';
  }
  html += '<div class="urow"><span>🧱 城墙 Lv' + player.wallLv + ' → ' + (player.wallLv < 6 ? "Lv" + (player.wallLv + 1) : "MAX") +
    ' <small class="dim">耐久 ' + Math.floor(h.wall) + '/' + h.wallMax + '</small></span>' +
    '<button id="btnWall">' + (player.wallLv < 6 ? "🪙" + (120 + 70 * player.wallLv) + " 🪵" + (60 + 30 * player.wallLv) + " 升级" : "已满级") + '</button></div>';
  const vaultReady = Math.floor(G.vault.accum);
  html += '<div class="urow"><span>⛏️ 皇冠金库（戴冠期间 0.06 枚/秒，48 分钟封顶）</span><span>可取 <b>' + vaultReady + '</b> 枚</span>' +
    '<button id="btnVault">收取</button></div>';
  html += '<h4>王朝</h4><p class="dim">等级 Lv' + player.level + '（经验 ' + player.xp + '/' + xpNext(player.level) + '）｜武器 ' +
    player.weapon.name + '·' + player.weapon.grade + ' +攻' + player.weapon.atk + '｜出征加成 ×' + player.nextRaidBonus + '</p>';
  html += '<p class="dim">三兵种齐编 +12% 协同战力；弓手 ↔ 枪兵 ↔ 骠骑 各有所长。</p>';
  elPanel.innerHTML = html;
  document.querySelectorAll("[data-r1]").forEach(b => b.onclick = () => recruit(b.dataset.r1, 1));
  document.querySelectorAll("[data-r5]").forEach(b => b.onclick = () => recruit(b.dataset.r5, 5));
  const bw = $("btnWall"); if (bw) bw.onclick = wallUpgrade;
  const bv = $("btnVault"); if (bv) bv.onclick = collectVault;
}

function renderMarketTab() {
  let html = '<h3>💱 皇冠币市场（双轨经济）</h3>';
  html += '<p>市价：<b>' + G.market.price + '</b> 金币/枚（每 8 秒波动 ±6%）</p>';
  html += '<div class="urow"><span>持有 👑 ' + player.crownCoin + ' ｜ 🪙 ' + fmt(player.gold) + '</span>' +
    '<span><button id="buyC">买入1枚</button> <button id="sellC">卖出1枚</button> <button id="sellAll">全部卖出</button></span></div>';
  html += '<p class="dim">占领王城或击败 Lv8+ 大怪获得皇冠币；在市场变现，或购买下列道具——这是“免费入口做大用户量、硬通货给核心玩家变现”的微缩模型。</p>';
  html += '<h4>🛒 商店（皇冠币计价）</h4>';
  SHOP.forEach(s => {
    html += '<div class="urow"><span><b>' + s.name + '</b> <small class="dim">' + s.desc + '</small></span>' +
      '<button data-item="' + s.id + '">👑' + s.cost + '</button></div>';
  });
  elPanel.innerHTML = html;
  $("buyC").onclick = buyCrown;
  $("sellC").onclick = () => sellCrown(false);
  $("sellAll").onclick = () => sellCrown(true);
  document.querySelectorAll("[data-item]").forEach(b => b.onclick = () => buyItem(b.dataset.item));
}

function renderReportsTab() {
  let html = '<h3>📜 战报（确定性结算 · 可回放）</h3>';
  if (reports.length === 0) html += '<p class="dim">还没有战斗记录。点击地图目标并出征。</p>';
  reports.forEach(r => {
    html += '<div class="rrow ' + (r.win ? "win" : "lose") + '" data-report="' + r.id + '">' +
      '<b>' + (r.win ? "✅" : "❌") + ' ' + r.title + '</b><small class="dim">' + r.summary + '（点击回放）</small></div>';
  });
  elPanel.innerHTML = html;
  document.querySelectorAll("[data-report]").forEach(d => d.onclick = () => showReport(Number(d.dataset.report)));
}

/* ---------------- 弹窗 ---------------- */
function showModal(html) {
  const m = $("modal");
  m.innerHTML = '<div class="mbox">' + html + '</div>';
  m.classList.remove("hidden");
  const close = $("mClose");
  if (close) close.onclick = hideModal;
}
function hideModal() { $("modal").classList.add("hidden"); }

function showReport(id) {
  const r = reports.find(x => x.id === id);
  if (!r) return;
  let rows = r.rounds.map(rd => '<tr><td>' + rd.r + '</td><td>' + rd.a + '</td><td>' + rd.d + '</td></tr>').join("");
  showModal(
    '<h3>战报回放：' + r.title + '</h3>' +
    '<p class="dim">' + r.summary + '</p>' +
    '<p class="dim">种子化确定性结算——每一拍双方战力如下（攻击方先手 14% / 守方反击 12%）：</p>' +
    '<table class="rtable"><tr><th>回合</th><th>我方战力</th><th>敌方战力</th></tr>' + rows + '</table>' +
    '<button id="mClose" class="primary">关闭</button>'
  );
}

function showTutorial() {
  showModal(
    '<h2>👑 微冠王城 MicroCrown</h2>' +
    '<p>一款「打开即玩」的单文件策略游戏——灵感来自一条推文里 9 年级开发者 4 天做到日活 1800 的《烈日王城》。</p>' +
    '<ol>' +
    '<li><b>目标：</b>发展军队 → 攻陷中央 <b>王城</b> → 戴上王冠收税 → <b>守住王座 3 天</b>即通关。</li>' +
    '<li><b>昼夜：</b>1 天 = 150 秒。白天安全发育；<b>夜晚行军 +50%</b>，但诸侯 AI 会出兵劫掠。</li>' +
    '<li><b>经济：</b>金币木材用于招兵升级；<b>皇冠币</b>靠称王金库与 Lv8+ 大怪获取，可在市场变现或购买强力道具。</li>' +
    '<li><b>战斗：</b>种子化确定性结算，战报可逐回合回放；野怪奖励按伤害占比公平分配。</li>' +
    '<li><b>操作：</b>点击地图选目标 → 「出征目标」页配置兵力 → 出征。空格暂停。</li>' +
    '</ol>' +
    '<button id="mClose" class="primary">开始我的王朝</button>'
  );
  world.tutorialShown = true;
}

function showVictoryModal() {
  showModal(
    '<h2>👑 王朝稳固！</h2>' +
    '<p>你守住王座整整 3 天，天下臣服。</p>' +
    '<ul>' +
    '<li>在位天数：第 ' + world.day + ' 天</li>' +
    '<li>累计出征：' + world.stats.raids + ' 次（胜 ' + world.stats.wins + '）</li>' +
    '<li>攻占城池：' + world.stats.captures + ' 座</li>' +
    '<li>铸造皇冠币：' + world.stats.coinsMinted + ' 枚</li>' +
    '</ul>' +
    '<p class="dim">“熊市别玩合约了，快去打下王城当国王。”—— 你做到了。</p>' +
    '<button id="mClose" class="primary">继续经营王朝</button>'
  );
  pushLog("🏆 王朝稳固：你守住了王座 3 天（通关成就达成）。");
}

function showOverModal(reason) {
  saveGame(true);
  showModal(
    '<h2>💀 王朝覆灭</h2><p>' + reason + '</p>' +
    '<p class="dim">在位天数：第 ' + world.day + ' 天｜出征 ' + world.stats.raids + ' 次（胜 ' + world.stats.wins + '）</p>' +
    '<button id="btnRestart" class="primary">重启新王朝</button>'
  );
  const b = $("btnRestart");
  if (b) b.onclick = () => { localStorage.removeItem(CONF.SAVE_KEY); location.reload(); };
}

/* ---------------- 存档 ---------------- */
function saveGame(manual) {
  try {
    const data = {
      v: 1,
      seed: world.seed, day: world.day, tod: world.tod,
      over: world.over, wonShown: world.wonShown, tutorialShown: world.tutorialShown,
      stats: world.stats,
      player: {
        gold: player.gold, wood: player.wood, crownCoin: player.crownCoin,
        level: player.level, xp: player.xp, weapon: player.weapon,
        army: player.army, crownUntil: player.crownUntil,
        nextRaidBonus: player.nextRaidBonus, wallLv: player.wallLv,
      },
      cities: cities.map(c => ({ o: c.owner, w: Math.round(c.wall), g: Math.round(c.garrison) })),
      lords: lords.map(l => ({ ag: l.aggression, cd: Math.round(l.cooldown) })),
      monsters: monsters.map(m => ({ hp: Math.round(m.hp), cg: m.crownGiven, rs: Math.round(m.respawn) })),
      vault: { accum: G.vault.accum },
      market: { price: G.market.price },
      logs: logLines.slice(0, 30),
      reports: reports.slice(0, 15),
    };
    localStorage.setItem(CONF.SAVE_KEY, JSON.stringify(data));
    if (manual) toast("💾 已存档");
  } catch (e) { /* 存储不可用时静默 */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(CONF.SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || d.v !== 1) return false;
    world.seed = d.seed;
    buildWorld(d.seed);
    world.day = d.day; world.tod = d.tod;
    world.over = d.over; world.wonShown = d.wonShown; world.tutorialShown = d.tutorialShown;
    world.stats = d.stats || world.stats;
    Object.assign(player, d.player);
    player.weapon = d.player.weapon || weaponFor(player.level, 7);
    d.cities.forEach((s, i) => { if (cities[i]) { cities[i].owner = s.o; cities[i].wall = s.w; cities[i].garrison = s.g; } });
    d.lords.forEach((s, i) => { if (lords[i]) { lords[i].aggression = s.ag; lords[i].cooldown = s.cd; } });
    d.monsters.forEach((s, i) => { if (monsters[i]) { monsters[i].hp = s.hp; monsters[i].crownGiven = s.cg; monsters[i].respawn = s.rs; } });
    if (d.vault) G.vault.accum = d.vault.accum || 0;
    if (d.market) G.market.price = d.market.price || 220;
    (d.logs || []).forEach(l => logLines.push(l));
    (d.reports || []).forEach(r => reports.push(r));
    recountLords();
    return true;
  } catch (e) {
    return false;
  }
}

/* ---------------- 启动 ---------------- */
function bindTopButtons() {
  $("btnHelp").onclick = showTutorial;
  $("btnPause").onclick = () => {
    world.paused = !world.paused;
    $("btnPause").textContent = world.paused ? "▶ 继续" : "⏸ 暂停";
  };
  $("btnSave").onclick = () => saveGame(true);
  $("btnReset").onclick = () => {
    if (confirm("放弃当前王朝，重新开始？")) { localStorage.removeItem(CONF.SAVE_KEY); location.reload(); }
  };
  document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => setTab(b.dataset.tab));
  window.addEventListener("keydown", e => {
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      world.paused = !world.paused;
      $("btnPause").textContent = world.paused ? "▶ 继续" : "⏸ 暂停";
    }
    if (e.code === "Escape") hideModal();
  });
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("beforeunload", () => saveGame(false));
}

function init() {
  const loaded = loadGame();
  if (!loaded) {
    buildWorld(world.seed);
    pushLog("🌍 新王朝开启：28 座城池、7 路诸侯、6 头大怪。王城无主，逐鹿开始。");
    pushLog("📣 " + pick(TICKER_POOL, Math.random));
  } else {
    pushLog("💾 读档成功：继续第 " + world.day + " 天的王朝。");
  }
  resizeCanvas();
  makeBg();
  bindTopButtons();
  setTab("target");
  renderTop();
  if (!world.tutorialShown) showTutorial();
  if (world.over) showOverModal("读档时王朝已覆灭。");
  requestAnimationFrame(ts => { lastTs = ts; requestAnimationFrame(loop); });
}

document.addEventListener("DOMContentLoaded", init);
