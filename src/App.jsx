import { useEffect, useRef, useState } from "react";
import { createGameEngine, createInitialView } from "./game/engine";

const HELP_TEXT = [
  ["方向键 / WASD", "移动"],
  ["Space / J", "射击"],
  ["Enter", "开始 / 重开"],
  ["P", "暂停"],
];

function EnemyDots({ total, remaining }) {
  return (
    <div className="enemy-grid">
      {Array.from({ length: total }, (_, index) => {
        const active = index >= total - remaining;
        return <div key={index} className={`enemy-dot${active ? "" : " enemy-dot--off"}`} />;
      })}
    </div>
  );
}

function Overlay({ view }) {
  const messageMap = {
    menu: {
      title: "坦克大战",
      body: "React 重构版：修复了出生点卡墙，输入、碰撞和 AI 已拆成独立系统。",
      hint: "按 Enter 开始游戏",
    },
    paused: {
      title: "暂停中",
      body: "当前游戏已暂停。",
      hint: "按 P 继续",
    },
    gameover: {
      title: "GAME OVER",
      body: `最终得分 ${view.score}，最高分 ${view.bestScore}`,
      hint: "按 Enter 重新开始",
    },
    victory: {
      title: "胜利！",
      body: `三关通关，最终得分 ${view.score}，最高分 ${view.bestScore}`,
      hint: "按 Enter 再来一局",
    },
  };

  const content = messageMap[view.mode];
  if (!content) return null;

  return (
    <div className={`overlay overlay--${view.mode}`}>
      <div className="overlay-card">
        <h2>{content.title}</h2>
        <p>{content.body}</p>
        <span>{content.hint}</span>
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [view, setView] = useState(createInitialView());

  useEffect(() => {
    const canvas = canvasRef.current;
    const engine = createGameEngine({
      canvas,
      onViewChange: setView,
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  return (
    <main className="app-shell">
      <section className="game-frame">
        <div className="canvas-wrap">
          <canvas ref={canvasRef} width="624" height="624" />
          <Overlay view={view} />
        </div>

        <aside className="sidebar">
          <div className="brand">
            <small>React + Canvas</small>
            <h1>坦克大战</h1>
          </div>

          <div className="stat-card">
            <span>分数</span>
            <strong>{view.score}</strong>
          </div>
          <div className="stat-card">
            <span>最高分</span>
            <strong>{view.bestScore}</strong>
          </div>
          <div className="stat-card">
            <span>生命</span>
            <strong>{view.lives}</strong>
          </div>
          <div className="stat-card">
            <span>关卡</span>
            <strong>{view.level + 1}</strong>
          </div>
          <div className="stat-card">
            <span>剩余敌人</span>
            <strong>{view.enemiesRemaining}</strong>
            <EnemyDots total={view.totalEnemies} remaining={view.enemiesRemaining} />
          </div>

          <div className="info-card">
            <h2>优化说明</h2>
            <p>玩家出生点改为安全区域，移动使用固定步进更新，子弹速度降低，最高分自动保存。</p>
          </div>

          <div className="info-card">
            <h2>操作</h2>
            {HELP_TEXT.map(([key, value]) => (
              <div key={key} className="help-row">
                <kbd>{key}</kbd>
                <span>{value}</span>
              </div>
            ))}
          </div>
        </aside>
      </section>
    </main>
  );
}
