import React, { useState, useEffect, useRef } from 'react';
import Card3D from './components/Card/Card3D';
import ControlPanel from './components/Editor/ControlPanel';
import CardFace from './components/Card/CardFace'; // 导出用卡面
import {
  CARD_SCHEMA_VERSION,
  CARD_TEMPLATE,
  DEFAULT_FRAMING,
  createCardId,
  normalizeFraming,
} from './config/template';
import { exportCardGif, exportCardPng } from './services/exportService';

/**
 * App 组件
 *
 * 应用入口：管理卡牌数据状态（文字、数值、立绘、背景、图层、纹理、贴纸、构图），
 * 负责 3D 预览、PNG 导出与侧边控制面板。模板逻辑尺寸 600×900（2:3），默认 2x 导出 1200×1800。
 */
function App() {
  const cardRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [cardData, setCardData] = useState({
    cardId: createCardId(),
    schemaVersion: CARD_SCHEMA_VERSION,
    name: '闪光猫',
    power: 100,
    type: 'Normal',
    role: 'Attack',
    category: 'Human',
    rarity: 'Standard',
    layout: 'Standard',
    cardPattern: 'none',
    patternScale: 100,
    patternOpacity: 30,
    imageLayer: 'top',
    description: '传说中毛茸茸的猫咪，身上闪烁着如千颗太阳般的光辉。',
    image: null,
    imageMeta: null,
    framing: { ...DEFAULT_FRAMING },
    bgImage: null,
    bgPos: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 },
    rarityBrightness: 100,
    level: 'Uncommon',
    stars: 5,
    enableEffect: true,
    imageLayerEffect: 11,
    fontFamily: 'Itim',
    typeStyle: 'Normal',
    categoryStyle: 'Normal',
    stickers: [],
  });

  const [isFlipped, setIsFlipped] = useState(false);
  const [zoom, setZoom] = useState(() => {
    if (typeof window === 'undefined') return 1;
    const fitted = (window.innerHeight - 200) / CARD_TEMPLATE.height;
    return Number(Math.min(1, Math.max(0.5, fitted)).toFixed(2));
  });
  const [cardY, setCardY] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const updateCardData = (updater) => {
    setCardData(prev => (typeof updater === 'function' ? updater(prev) : updater));
    setIsDirty(true);
  };

  const updateFraming = (patch) => {
    setCardData(prev => ({
      ...prev,
      framing: normalizeFraming({ ...normalizeFraming(prev.framing, prev.imagePos), ...patch }),
    }));
    setIsDirty(true);
  };

  const exportCard = async () => {
    if (cardRef.current === null) {
      throw new Error('导出容器不可用，请刷新页面后重试。');
    }
    return exportCardPng(cardRef.current, cardData);
  };

  const exportGif = async (onProgress) => {
    if (cardRef.current === null) {
      throw new Error('导出容器不可用，请刷新页面后重试。');
    }
    return exportCardGif({ node: cardRef.current, project: cardData, onProgress });
  };

  const exportStyle = {
    '--mx': '50%',
    '--my': '50%',
    '--pointer-x': '50%',
    '--pointer-y': '50%',
    '--pointer-from-left': 0.5,
    '--pointer-from-top': 0.5,
    '--pointer-from-center': 0,
    '--background-x': '50%',
    '--background-y': '50%',
    '--card-opacity': 1
  };

  // 全息视差：全局鼠标位置写入 CSS 变量
  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      document.documentElement.style.setProperty("--mx", x + "%");
      document.documentElement.style.setProperty("--my", y + "%");
    };

    document.addEventListener("mousemove", handleGlobalMouseMove);
    return () => document.removeEventListener("mousemove", handleGlobalMouseMove);
  }, []);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'row',
      width: '100%',
      height: '100vh',
      overflow: 'hidden',
      background: 'transparent'
    }}>
      {/* 导出隐藏容器（平面版，逻辑 600×900） */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div
          ref={cardRef}
          style={{ width: `${CARD_TEMPLATE.width}px`, height: `${CARD_TEMPLATE.height}px`, ...exportStyle }}
        >
          <CardFace data={cardData} transformStyle={exportStyle} isBack={isFlipped} isExport={true} />
        </div>
      </div>

      {/* 主预览区 */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        overflow: 'hidden',
        position: 'relative'
      }}>
        {/* 收起 / 展开设置栏 */}
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          style={{
            position: 'absolute',
            right: '20px',
            top: '20px',
            zIndex: 100,
            background: '#333',
            color: 'white',
            border: '1px solid #555',
            borderRadius: '50%',
            width: '64px',
            height: '64px',
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.5)',
            fontSize: '20px'
          }}
          title={isSidebarOpen ? "收起设置栏" : "展开设置栏"}
          aria-label={isSidebarOpen ? "收起设置栏" : "展开设置栏"}
          aria-expanded={isSidebarOpen}
        >
          ⚙️
        </button>

        {/* 3D 卡牌预览 */}
        <div style={{ transform: `translateY(${cardY}px)`, transition: 'transform 0.2s' }}>
          <Card3D
            data={cardData}
            isFlipped={isFlipped}
            globalScale={zoom}
            isAnimating={isAnimating}
            onFramingChange={updateFraming}
          />
        </div>

        {/* 页脚 */}
        <footer style={{
          position: 'absolute',
          bottom: '10px',
          width: '100%',
          textAlign: 'center',
          color: 'rgba(255, 255, 255, 0.3)',
          fontSize: '0.75rem',
          pointerEvents: 'none',
          userSelect: 'none',
          letterSpacing: '1px',
        }}>
          <span>卡牌工坊 2.0 · 基于 Holo Card Editor · GPL-3.0 许可</span>
        </footer>
      </div>

      {/* 右侧设置栏 */}
      <div style={{
        width: isSidebarOpen ? '450px' : '0px',
        minWidth: isSidebarOpen ? '320px' : '0px',
        height: '100%',
        background: '#1a1a1a',
        borderLeft: isSidebarOpen ? '1px solid #333' : 'none',
        overflowY: 'auto',
        overflowX: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 10,
        boxShadow: isSidebarOpen ? '-5px 0 15px rgba(0,0,0,0.3)' : 'none',
        transition: 'width 0.3s ease, min-width 0.3s ease',
        opacity: isSidebarOpen ? 1 : 0
      }}>
        <div style={{ minWidth: '350px' }}>
          <ControlPanel
            data={cardData}
            setData={updateCardData}
            isDirty={isDirty}
            onMarkClean={() => setIsDirty(false)}
            onFramingChange={updateFraming}
            isFlipped={isFlipped}
            setIsFlipped={setIsFlipped}
            zoom={zoom}
            setZoom={setZoom}
            cardY={cardY}
            setCardY={setCardY}
            isAnimating={isAnimating}
            setIsAnimating={setIsAnimating}
            exportCard={exportCard}
            exportGif={exportGif}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
