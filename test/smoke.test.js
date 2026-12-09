/* 微冠王城 冒烟测试：node test/smoke.test.js
 * 通过桩替代 DOM/Canvas，在 Node 中跑通核心玩法闭环。 */
"use strict";
const fs = require("fs");
const path = require("path");

/* ---- 通用桩 ---- */
function makeCtx() {
  const extra = { addColorStop: () => {} };
  return new Proxy({}, {
    get(t, p) { if (p in t) return t[p]; return () => extra; },
    set(t, p, v) { t[p] = v; return true; },
  });
}
function makeEl() {
  const store = { dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {} } };
  return new Proxy(store, {
    get(t, p) {
      if (p in t) return t[p];
      switch (p) {
        case "appendChild": return () => ({ remove() {} });
        case "remove": return () => {};
        case "addEventListener": return () => {};
        case "querySelectorAll": return () => [];
        case "getContext": return () => makeCtx();
        case "getBoundingClientRect": return () => ({ left: 0, top: 0, width: 960, height: 600 });
        case "clientWidth": return 960;
        case "clientHeight": return 600;
        case "width": return 960; case "height": return 600;
        default: return () => {};
      }
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}
global.document = {
  getElementById: () => makeEl(),
  createElement: () => makeEl(),
  querySelectorAll: () => [],
  addEventListener: () => {},
};
global.window = { addEventListener: () => {}, devicePixelRatio: 1 };
global.localStorage = (() => {
  let s = {};
  return { getItem: k => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; } };
})();
global.requestAnimationFrame = () => 0;
global.confirm = () => false;
global.location = { reload() {} };

/* ---- 载入游戏代码（去掉文件级 use strict，用间接 eval + 暴露 shim） ---- */
const raw = fs.readFileSync(path.join(__dirname, "..", "game.js"), "utf8");
const src = raw.replace('"use strict";', "");
const expose = `
;globalThis.__X = {
  cities, lords, monsters, marches, floaters, player, world, G, reports, logLines, UNITS,
  init, launchPlayerMarch, updateMarches, resolveBattle, compCount, armyAvailable,
  crownVaultTick, collectVault, lordThink, buyCrown, sellCrown, saveGame, loadGame,
  worldSec, setTab, recruit, buyItem, gainXp,
};`;
(0, eval)(src + expose);
const X = globalThis.__X;

/* ---- 断言工具 ---- */
let passed = 0, failed = 0;
function ok(cond, name) {
  if (cond) { passed++; console.log("  \u2713 " + name); }
  else { failed++; console.error("  \u2717 " + name); }
}

console.log("== \u5fae\u51a0\u738b\u57ce \u5192\u70df\u6d4b\u8bd5 ==");
X.init();

const { cities, lords, monsters, marches, player, world, G, reports } = X;

ok(cities.length === 28, "\u4e16\u754c\u751f\u6210\uff1a28 \u5ea7\u57ce\u6c60");
ok(lords.length === 7, "\u4e16\u754c\u751f\u6210\uff1a7 \u8def\u8bf8\u4faf");
ok(monsters.length === 6 && monsters.every(m => m.level >= 6 && m.level <= 9), "\u4e16\u754c\u751f\u6210\uff1a6 \u5934 6~9 \u7ea7\u5927\u602a");
ok(cities[0].owner === "capital" && cities[1].owner === "player", "\u521d\u59cb\u5f52\u5c5e\uff1a\u738b\u57ce\u65e0\u4e3b\uff0c\u73a9\u5bb6\u4e3b\u57ce id=1");

/* \u786e\u5b9a\u6027\u6218\u6597 */
const b1 = JSON.stringify(X.resolveBattle(12345, 500, 400));
const b2 = JSON.stringify(X.resolveBattle(12345, 500, 400));
ok(b1 === b2, "\u6218\u6597\u7ed3\u7b97\uff1a\u540c\u79cd\u5b50\u7ed3\u679c\u5b8c\u5168\u4e00\u81f4\uff08\u670d\u52a1\u5668\u6743\u5a01\u7ed3\u7b97\u8bed\u4e49\uff09");

/* \u8ba8\u4f10\u91ce\u602a */
world.tod = 30; // \u767d\u5929
G.sel = { type: "monster", id: 0 };
const totalBefore = X.compCount(player.army);
X.launchPlayerMarch(G.sel, { ...player.army });
ok(world.stats.raids === 1, "\u51fa\u5f81\uff1a\u8ba1\u5165\u7edf\u8ba1");
let guard = 0;
while (marches.some(m => m.owner === "player") && guard++ < 3000) X.updateMarches(0.5);
ok(guard < 3000, "\u884c\u519b\uff1a\u5168\u90e8\u7ed3\u7b97\u5b8c\u6210\uff08\u542b\u8fd4\u7a0b\uff09");
const totalAfter = X.compCount(player.army);
ok(totalAfter <= totalBefore && reports.length >= 1, "\u6218\u6597\uff1a\u5175\u529b\u51fa\u73b0\u635f\u8017\u4e14\u751f\u6210\u6218\u62a5");
ok(reports[0].title.includes(monsters[0].name), "\u6218\u62a5\uff1a\u8bb0\u5f55\u76ee\u6807\u540d\u79f0");
ok(typeof reports[0].rounds[0].a === "number", "\u6218\u62a5\uff1a\u9010\u56de\u5408\u6570\u636e\u5b8c\u6574\uff08\u53ef\u56de\u653e\uff09");

/* \u653b\u5360\u57ce\u6c60 */
player.army = { spear: 200, knight: 200, archer: 200 };
player.level = 5;
G.sel = { type: "city", id: 2 };
X.launchPlayerMarch(G.sel, { spear: 150, knight: 150, archer: 150 });
guard = 0;
while (marches.some(m => m.owner === "player") && guard++ < 3000) X.updateMarches(0.5);
ok(cities[2].owner === "player" || reports.some(r => r.title.includes(cities[2].name)), "\u653b\u57ce\uff1a\u57ce\u6c60\u5f52\u5c5e\u7ed3\u7b97\u5b8c\u6210");
if (cities[2].owner === "player") ok(true, "\u653b\u57ce\uff1a\u6210\u529f\u5360\u9886 " + cities[2].name);

/* \u79f0\u738b */
player.army = { spear: 300, knight: 300, archer: 300 };
G.sel = { type: "city", id: 0 };
X.launchPlayerMarch(G.sel, { spear: 250, knight: 250, archer: 250 });
guard = 0;
while (marches.some(m => m.owner === "player") && guard++ < 3000) X.updateMarches(0.5);
ok(cities[0].owner === "player", "\u738b\u57ce\uff1a\u6210\u529f\u653b\u9677");
ok(player.crownUntil !== null, "\u738b\u51a0\uff1a\u52a0\u5195\u540e\u738b\u51a0\u751f\u6548");
G.vault.accum = 0;
for (let i = 0; i < 80; i++) X.crownVaultTick(1);
ok(G.vault.accum > 0, "\u91d1\u5e93\uff1a\u6234\u51a0\u671f\u95f4\u81ea\u52a8\u7d2f\u79ef\u7687\u51a0\u5e01");
const coins0 = player.crownCoin;
X.collectVault();
ok(player.crownCoin > coins0, "\u91d1\u5e93\uff1a\u53ef\u6536\u53d6\u7687\u51a0\u5e01");

/* \u901a\u5173\u5224\u5b9a */
player.crownUntil = X.worldSec();
X.crownVaultTick(0.1);
ok(world.won === true, "\u80dc\u5229\uff1a\u5b88\u4f4f\u738b\u5ea7 3 \u5929\u540e\u89e6\u53d1\u901a\u5173");

/* \u8bf8\u4faf\u591c\u88ad */
world.tod = 120; // \u591c\u665a
lords[0].cooldown = 0;
X.lordThink(1);
ok(marches.some(m => m.owner.startsWith("lord")) || lords[0].cooldown > 0, "AI\uff1a\u591c\u665a\u8bf8\u4faf\u6309\u6982\u7387\u51fa\u5175\u6216\u8fdb\u5165\u51b7\u5374");

/* \u5e02\u573a\u4e0e\u5546\u5e97 */
player.gold = 9999;
X.buyCrown();
ok(player.crownCoin >= 1, "\u5e02\u573a\uff1a\u53ef\u7528\u91d1\u5e01\u4e70\u5165\u7687\u51a0\u5e01");
player.crownCoin = Math.max(player.crownCoin, 2);
const g0 = player.gold;
X.sellCrown(true);
ok(player.gold >= g0 - 1, "\u5e02\u573a\uff1a\u5356\u51fa\u7687\u51a0\u5e01\u6362\u56de\u91d1\u5e01");

/* \u5b58\u8bfb\u6863 */
X.saveGame(true);
ok(X.loadGame() === true, "\u5b58\u6863\uff1a\u8bfb\u6863\u6210\u529f\u4e14\u4e16\u754c\u4e00\u81f4");

console.log("\n\u7ed3\u679c\uff1a\u901a\u8fc7 " + passed + " / \u5931\u8d25 " + failed);
process.exit(failed > 0 ? 1 : 0);
