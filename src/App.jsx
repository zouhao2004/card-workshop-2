import React, { useState, useEffect, useRef } from 'react';
import Card3D from './components/Card/Card3D';
import ControlPanel from './components/Editor/ControlPanel';
import { toPng } from 'html-to-image';
import CardFace from './components/Card/CardFace'; // Import CardFace for export
/**
 * App Component
 * 
 * The main entry point of the application.
 * Manages the global state for the card (including text, stats, images, layers, patterns).
 * Handles the 3D card preview and the export functionality.
 * Layout consists of a centered card preview area and a collapsible right sidebar for controls.
 */
function App() {
  const cardRef = useRef(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true); // Toggle Sidebar State

  const [cardData, setCardData] = useState({
    name: 'Glitter Cat',
    power: 100,
    type: 'Normal',
    role: 'Attack', // New Role Field: Attack, Defense, Effect
    category: 'Human',
    rarity: 'Standard',
    layout: 'Standard', // Default
    cardPattern: 'none', // Card face pattern/texture
    patternScale: 100, // Pattern size (50-200%)
    patternOpacity: 30, // Pattern opacity (0-100%)
    imageLayer: 'top', // Image layer position: 'bottom' or 'top'
    description: 'A rare cat that shines with the brilliance of a thousand suns. Extremely fluffy.',
    image: null,
    imagePos: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 },
    bgImage: null, // Background image
    bgPos: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, blur: 0 }, // BG position, scale, opacity, blur
    rarityBrightness: 100, // Rarity effect brightness (50-200%)
    level: 'Uncommon',
    stars: 5,
    enableEffect: true, // Toggle Holographic Animation
    imageLayerEffect: 11,
    fontFamily: 'Itim',
    typeStyle: 'Normal',
    categoryStyle: 'Normal',
    stickers: [], // Array of sticker objects { id, src, x, y, scale, rotate, zIndex/layer }
  });

  const [isFlipped, setIsFlipped] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [cardY, setCardY] = useState(0); // Card Position Y
  const [isAnimating, setIsAnimating] = useState(false);

  const exportCard = async () => {
    if (cardRef.current === null) {
      return;
    }

    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2, // Higher quality
        backgroundColor: 'transparent',
      });

      const link = document.createElement('a');
      link.download = `${cardData.name || 'card'}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      alert('oops, something went wrong!', err);
    }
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

  // Parallax Effect - Global Mouse Tracking for Holo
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
      {/* Hidden container for export - Flat version */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div ref={cardRef} style={{ width: '400px', height: '640px', ...exportStyle }}>
          <CardFace data={cardData} transformStyle={exportStyle} isBack={isFlipped} isExport={true} />
        </div>
      </div>

      {/* Main Preview Area - Centered */}
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        overflow: 'hidden', // Contain 3D overflow
        position: 'relative'
      }}>
        {/* Toggle Sidebar Button */}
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
          title={isSidebarOpen ? "Close Sidebar" : "Open Settings"}
        >
          {isSidebarOpen ? '⚙️' : '⚙️'}
        </button>

        {/* Card Wrapper with Y-Axis Translation */}
        <div style={{ transform: `translateY(${cardY}px)`, transition: 'transform 0.2s' }}>
          <Card3D
            data={cardData}
            isFlipped={isFlipped}
            globalScale={zoom}
            isAnimating={isAnimating}
          />
        </div>

        {/* Footer */}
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
          textTransform: 'uppercase'
        }}>
          <span>Holo Card Editor v1.0 • Designed for Collectors • GPL3.0 License</span>
        </footer>
      </div>

      {/* Right Sidebar - Scrollable & Collapsible */}
      <div style={{
        width: isSidebarOpen ? '450px' : '0px',
        minWidth: isSidebarOpen ? '320px' : '0px',
        height: '100%',
        background: '#1a1a1a', // Darker sidebar background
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
        <div style={{ minWidth: '350px' }}> {/* Inner container to prevent content squishing during transition */}
          <ControlPanel
            data={cardData}
            setData={setCardData}
            isFlipped={isFlipped}
            setIsFlipped={setIsFlipped}
            zoom={zoom}
            setZoom={setZoom}
            cardY={cardY}
            setCardY={setCardY}
            isAnimating={isAnimating}
            setIsAnimating={setIsAnimating}
            exportCard={exportCard}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
