/**
 * ControlPanel Component
 * 
 * This component provides the user interface for editing the card's properties.
 * It includes sections for:
 * - View Settings (Zoom, Position, Motion)
 * - Profile Info (Name, Stats, Role, Description)
 * - Card Design (Layout, Rarity, Patterns)
 * - Images & Background (Uploads, Positioning, Layering)
 * - Stickers (Add, Edit, Move, Remove)
 * - Save/Load/Export functionality
 * 
 * @param {Object} props - Component props
 * @param {Object} props.data - The current card data state
 * @param {Function} props.setData - Function to update card data
 * @param {boolean} props.isFlipped - State for card flip
 * @param {Function} props.setIsFlipped - Function to toggle card flip
 * @param {number} props.zoom - Current zoom level
 * @param {Function} props.setZoom - Function to update zoom
 * @param {number} props.cardY - Vertical position of the card
 * @param {Function} props.setCardY - Function to update vertical position
 * @param {Function} props.exportCard - Function to trigger PNG export
 */
import React from 'react';

export default function ControlPanel({ data, setData, isFlipped, setIsFlipped, zoom, setZoom, cardY, setCardY, setIsAnimating, exportCard }) {

    const [activeStickerId, setActiveStickerId] = React.useState(null);

    // ==============================
    // Sticker Management Handlers
    // ==============================
    // Handles adding, removing, updating, and reordering stickers (decorations)
    const handleStickerUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const newSticker = {
                    id: Date.now(),
                    src: reader.result,
                    x: 0,
                    y: 0,
                    scale: 1,
                    rotate: 0,
                    opacity: 1,
                    layer: 'over_effect', // 'under_effect' or 'over_effect' or 'back'
                };
                setData(prev => ({
                    ...prev,
                    stickers: [...(prev.stickers || []), newSticker]
                }));
                setActiveStickerId(newSticker.id);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleStickerRemove = (id) => {
        setData(prev => ({
            ...prev,
            stickers: (prev.stickers || []).filter(s => s.id !== id)
        }));
        if (activeStickerId === id) setActiveStickerId(null);
    };

    const handleStickerUpdate = (id, field, value) => {
        setData(prev => ({
            ...prev,
            stickers: (prev.stickers || []).map(s =>
                s.id === id ? { ...s, [field]: value } : s
            )
        }));
    };

    const handleStickerMove = (index, direction) => {
        setData(prev => {
            const stickers = [...(prev.stickers || [])];
            if (direction === 'up' && index < stickers.length - 1) {
                [stickers[index], stickers[index + 1]] = [stickers[index + 1], stickers[index]];
            } else if (direction === 'down' && index > 0) {
                [stickers[index], stickers[index - 1]] = [stickers[index - 1], stickers[index]];
            }
            return { ...prev, stickers };
        });
    };

    // ==============================
    // Image & Background Handlers
    // ==============================

    /**
     * Handles the upload of the main character image.
     * Reads the file as a Data URL and updates the state.
     */
    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setData(prev => ({ ...prev, image: reader.result }));
            };
            reader.readAsDataURL(file);
        }
    };

    /**
     * Generic handler for text/number inputs affecting the card data.
     */
    const handleChange = (e) => {
        const { name, value } = e.target;
        setData(prev => ({ ...prev, [name]: value }));
    };

    const handlePosChange = (name, value) => {
        setData(prev => ({
            ...prev,
            imagePos: {
                ...prev.imagePos,
                [name]: parseFloat(value)
            }
        }));
    };

    // BG Upload Handler
    const handleBGUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setData(prev => ({ ...prev, bgImage: reader.result }));
            };
            reader.readAsDataURL(file);
        }
    };

    // BG Position/Scale/Opacity Handler
    const handleBGPosChange = (name, value) => {
        setData(prev => ({
            ...prev,
            bgPos: {
                ...prev.bgPos,
                [name]: parseFloat(value)
            }
        }));
    };

    const removeImage = () => {
        setData(prev => ({ ...prev, image: null }));
    };

    const removeBG = () => {
        setData(prev => ({ ...prev, bgImage: null }));
    };

    // ==============================
    // Persistence (Save / Load)
    // ==============================
    // Functionality to save the current card configuration to a JSON file
    // and load it back later.
    const fileInputRef = React.useRef(null);

    const handleSaveFile = () => {
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: "application/json" });
        const href = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = href;
        link.download = `${data.name || "card-data"}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleImportFile = (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const importedData = JSON.parse(e.target.result);
                    if (importedData && typeof importedData === 'object') {
                        setData(prev => ({
                            ...prev,
                            ...importedData,
                            // Critical Fallbacks
                            stickers: Array.isArray(importedData.stickers) ? importedData.stickers : (prev.stickers || []),
                            role: importedData.role || prev.role || 'Attack',
                        }));
                        if (setActiveStickerId) setActiveStickerId(null);
                    }
                } catch (error) {
                    console.error("Error parsing JSON:", error);
                    alert("Invalid JSON file");
                }
            };
            reader.readAsText(file);
        }
        event.target.value = null; // Allow re-selecting same file
    };

    // Style Helpers
    const sectionStyle = { marginBottom: '10px', border: '1px solid #444', borderRadius: '6px', overflow: 'hidden', background: '#222' };
    const summaryStyle = { padding: '10px', background: '#333', cursor: 'pointer', fontWeight: 'bold', userSelect: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
    const contentStyle = { padding: '10px', display: 'flex', flexDirection: 'column', gap: '10px' };
    const btnStyle = { padding: '8px', borderRadius: '4px', border: 'none', cursor: 'pointer', fontWeight: '500', color: 'white', width: '100%' };

    return (
        <div style={{ padding: '16px', color: 'white', display: 'flex', flexDirection: 'column', gap: '12px', boxSizing: 'border-box', width: '100%' }}>
            <h2 style={{ margin: 0, fontSize: '1.2rem', borderBottom: '1px solid #444', paddingBottom: '8px' }}>Card Editor</h2>

            {/* Actions Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button onClick={handleSaveFile} style={{ ...btnStyle, background: '#28a745' }}>💾 Save JSON</button>
                <div style={{ position: 'relative' }}>
                    <button onClick={() => fileInputRef.current?.click()} style={{ ...btnStyle, background: '#17a2b8' }}>📂 Load JSON</button>
                    <input type="file" ref={fileInputRef} style={{ display: 'none' }} onChange={handleImportFile} accept=".json" />
                </div>
                <button onClick={exportCard} style={{ ...btnStyle, gridColumn: 'span 2', background: 'linear-gradient(135deg, #6e8efb, #a777e3)', padding: '12px', fontSize: '1rem', fontWeight: 'bold' }}>📥 Export PNG</button>
            </div>

            {/* View Settings */}
            <details open style={sectionStyle}>
                <summary style={summaryStyle}>👁️ View Settings</summary>
                <div style={contentStyle}>
                    <div className="control-group">
                        <label style={{ display: 'flex', justifyContent: 'space-between' }}>Zoom <span style={{ opacity: 0.7 }}>{zoom}x</span></label>
                        <input type="range" min="0.5" max="2" step="0.05" value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))} style={{ width: '100%' }} />
                    </div>
                    <div className="control-group">
                        <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                            Vertical Pos
                            <span style={{ opacity: 0.7, cursor: 'pointer' }} onClick={() => setCardY && setCardY(0)}>↺ {Math.round(cardY || 0)}px</span>
                        </label>
                        <input type="range" min="-400" max="400" step="10" value={cardY || 0} onChange={(e) => setCardY && setCardY(parseInt(e.target.value))} style={{ width: '100%' }} />
                    </div>
                    {/* iOS Motion */}
                    {typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function' && (
                        <button onClick={() => {
                            DeviceOrientationEvent.requestPermission().then(r => r === 'granted' ? alert('Granted!') : alert('Denied')).catch(console.error);
                        }}
                            style={{ ...btnStyle, background: '#007aff' }}>📱 Enable Motion (iOS)</button>
                    )}
                </div>
            </details>

            {/* --- 📝 PROFILE INFO --- */}
            <details open style={sectionStyle}>
                <summary style={summaryStyle}>📝 Profile Info</summary>
                <div style={contentStyle}>
                    <div className="control-group">
                        <label>Card Name</label>
                        <input type="text" name="name" value={data.name} onChange={handleChange} maxLength={24} style={{ width: '100%' }} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="control-group">
                            <label>HP / Power</label>
                            <input type="number" name="power" value={data.power} onChange={handleChange} style={{ width: '100%' }} />
                        </div>
                        <div className="control-group">
                            <label>Stars</label>
                            <input type="number" name="stars" value={data.stars} onChange={handleChange} min="0" max="10" style={{ width: '100%' }} />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="control-group">
                            <label>Level</label>
                            <select name="level" value={data.level} onChange={handleChange} style={{ width: '100%' }}>
                                <option value="Common">Common</option>
                                <option value="Uncommon">Uncommon</option>
                                <option value="Rare">Rare</option>
                                <option value="Epic">Epic</option>
                                <option value="Legendary">Legendary</option>
                                <option value="Mythic">Mythic</option>
                                <option value="Ancient">Ancient</option>
                                <option value="Masterwork">Masterwork</option>
                                <option value="Ethernal">Ethernal</option>
                                <option value="Secret">Secret</option>
                                <option value="SR">Super Rare</option>
                                <option value="SSR">Super Super Rare</option>
                                <option value="UR">Ultra Rare</option>
                                <option value="Extra">Extra</option>
                                <option value="Unique">Unique</option>
                            </select>
                        </div>
                        <div className="control-group">
                            <label>Role</label>
                            <select name="role" value={data.role || 'Attack'} onChange={handleChange} style={{ width: '100%' }}>
                                <option value="Attack">Attack ⚔️</option>
                                <option value="Defense">Defense 🛡️</option>
                                <option value="Effect">Effect ✨</option>
                                <option value="Support">Support 🤝</option>
                                <option value="Area">Area 🎯</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div className="control-group">
                            <label>Type</label>
                            <select name="type" value={data.type} onChange={handleChange} style={{ width: '100%' }}>
                                <option value="Electric">Electric</option>
                                <option value="Ice">Ice</option>
                                <option value="Fire">Fire</option>
                                <option value="Water">Water</option>
                                <option value="Grass">Grass</option>
                                <option value="Poison">Poison</option>
                                <option value="Psycho">Psycho</option>
                                <option value="Earth">Earth</option>
                                <option value="Normal">Normal</option>
                                <option value="Light">Light</option>
                                <option value="Dark">Dark</option>
                                <option value="Cosmic">Cosmic</option>
                            </select>
                        </div>
                        <div className="control-group">
                            <label>Category</label>
                            <select name="category" value={data.category} onChange={handleChange} style={{ width: '100%' }}>
                                <option value="Human">Human</option>
                                <option value="Mutant">Mutant</option>
                                <option value="Slayer">Slayer</option>
                                <option value="Demon">Demon</option>
                                <option value="Angel">Angel</option>
                                <option value="Alien">Alien</option>
                                <option value="Cyborg">Cyborg</option>
                                <option value="Undead">Undead</option>
                                <option value="Creature">Creature</option>
                            </select>
                        </div>
                    </div>

                    <div className="control-group">
                        <label>Description</label>
                        <textarea name="description" rows="3" value={data.description} onChange={handleChange} style={{ resize: 'vertical', width: '100%' }} />
                    </div>
                </div>
            </details>


            {/* --- 🎨 CARD DESIGN --- */}
            <details style={sectionStyle}>
                <summary style={summaryStyle}>🎨 Card Design</summary>
                <div style={contentStyle}>
                    <div className="control-group">
                        <label>Layout Style</label>
                        <select name="layout" value={data.layout || 'Standard'} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="Standard">Standard (Frame)</option>
                            <option value="Full Art">Full Art (VMAX)</option>
                        </select>
                    </div>

                    <div className="control-group">
                        <label>Rarity Style</label>
                        <select name="rarity" value={data.rarity} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="Standard">Standard</option>
                            <option value="Classic">Classic Holo</option>
                            <option value="Gold">Gold Foil</option>
                            <option value="Rainbow">Rainbow Holo</option>
                            <option value="Radiant">Radiant (Crosshatch)</option>
                            <option value="Galaxy">Galaxy</option>
                            <option value="Cosmos">Cosmos</option>
                            <option value="VMAX">VMAX (Full Art)</option>
                            <option value="VSTAR">VSTAR</option>
                            <option value="Amazing Rare">Amazing Rare</option>
                        </select>
                    </div>
                    {/* Rarity Brightness */}
                    {data.rarity !== 'Standard' && (
                        <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                            <label style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.9em' }}>Brightness</label>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <input type="range" min="20" max="300" step="5" name="rarityBrightness" value={data.rarityBrightness || 100} onChange={handleChange} style={{ flex: 1 }} />
                                <input type="number" min="20" max="300" style={{ width: '60px' }} name="rarityBrightness" value={data.rarityBrightness || 100} onChange={handleChange} />
                                <button onClick={() => setData(prev => ({ ...prev, rarityBrightness: 100 }))}>⟳</button>
                            </div>
                        </div>
                    )}

                    <div className="control-group">
                        <label>Card Pattern</label>
                        <select name="cardPattern" value={data.cardPattern || 'none'} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="none">None</option>
                            <optgroup label="🌌 Cosmic">
                                <option value="cosmos">Cosmos</option>
                                <option value="galaxy">Galaxy</option>
                            </optgroup>
                            <optgroup label="✨ Geometric">
                                <option value="ancient">Ancient</option>
                                <option value="angular">Angular</option>
                                <option value="geometric">Geometric</option>
                                <option value="crossover">Crossover</option>
                            </optgroup>
                            <optgroup label="🎨 Artistic">
                                <option value="illusion">Illusion</option>
                                <option value="illusion2">Illusion 2</option>
                                <option value="stylish">Stylish</option>
                                <option value="stylish2">Stylish 2</option>
                                <option value="wave">Wave</option>
                            </optgroup>
                            <optgroup label="💎 Material">
                                <option value="metal">Metal</option>
                                <option value="grain">Grain</option>
                                <option value="glitter">Glitter</option>
                            </optgroup>
                            <optgroup label="🎴 Background">
                                <option value="trainerbg">Trainer BG</option>
                                <option value="vmaxbg">VMAX BG</option>
                                <option value="rainbow">Rainbow</option>
                            </optgroup>
                        </select>
                    </div>
                    {/* Pattern Settings */}
                    {data.cardPattern && data.cardPattern !== 'none' && (
                        <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                            <label style={{ fontSize: '0.9em', marginBottom: '4px' }}>Pattern Adjustments</label>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' }}>
                                <span style={{ width: '40px', fontSize: '0.8em' }}>Size:</span>
                                <input type="range" min="50" max="200" step="10" name="patternScale" value={data.patternScale || 100} onChange={handleChange} style={{ flex: 1 }} />
                                <input type="number" min="50" max="200" style={{ width: '60px' }} name="patternScale" value={data.patternScale || 100} onChange={handleChange} />
                                <button onClick={() => setData(prev => ({ ...prev, patternScale: 100 }))}>⟳</button>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <span style={{ width: '40px', fontSize: '0.8em' }}>Alpha:</span>
                                <input type="range" min="0" max="100" step="5" name="patternOpacity" value={data.patternOpacity || 30} onChange={handleChange} style={{ flex: 1 }} />
                                <input type="number" min="0" max="100" style={{ width: '60px' }} name="patternOpacity" value={data.patternOpacity || 30} onChange={handleChange} />
                                <button onClick={() => setData(prev => ({ ...prev, patternOpacity: 30 }))}>⟳</button>
                            </div>
                        </div>
                    )}

                    <div className="control-group">
                        <label>Font Family</label>
                        <select name="fontFamily" value={data.fontFamily || 'Itim'} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="Arial">Arial</option>
                            <option value="Itim">Itim</option>
                            <option value="Sriracha">Sriracha</option>
                            <option value="Charm">Charm</option>
                        </select>
                    </div>
                </div>
            </details>


            {/* --- 🖼️ IMAGES & BG --- */}
            <details style={sectionStyle}>
                <summary style={summaryStyle}>🖼️ Images & Background</summary>
                <div style={contentStyle}>
                    {/* Main Image Upload */}
                    <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <label style={{ margin: 0, fontSize: '0.9em' }}>Main Image</label>
                            {data.image && <button onClick={removeImage} style={{ fontSize: '0.8em', color: '#ff6b6b' }}>Remove 🗑️</button>}
                        </div>
                        <div style={{ position: 'relative' }}>
                            <button style={{ width: '100%', padding: '6px', fontSize: '0.9em' }}>{data.image ? 'Change Image' : 'Upload Image'}</button>
                            <input type="file" accept="image/*" onChange={handleImageUpload} style={{ opacity: 0, position: 'absolute', inset: 0, cursor: 'pointer' }} />
                        </div>
                    </div>

                    {/* Image Controls */}
                    {data.image && (
                        <div className="control-group" style={{ background: '#2a2a2a', padding: '8px', borderRadius: '4px', border: '1px solid #444' }}>
                            <div style={{ marginBottom: '8px' }}>
                                <label style={{ fontSize: '0.9em' }}>Layer Order</label>
                                <select name="imageLayer" value={data.imageLayer || 'bottom'} onChange={handleChange} style={{ width: '100%' }}>
                                    <option value="bottom">Bottom (Under Pattern)</option>
                                    <option value="top">Top (Over Pattern)</option>
                                </select>
                            </div>

                            <label style={{ fontSize: '0.9em', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>Position & Filter</label>
                            {/* Simple Grid for Pos */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 60px auto', gap: '4px', alignItems: 'center', marginBottom: '4px' }}>
                                <span style={{ fontSize: '0.8em' }}>X</span>
                                <input type="range" min="-1000" max="1000" value={data.imagePos.x} onChange={(e) => handlePosChange('x', e.target.value)} />
                                <input type="number" value={data.imagePos.x} onChange={(e) => handlePosChange('x', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handlePosChange('x', 0)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>Y</span>
                                <input type="range" min="-1000" max="1000" value={data.imagePos.y} onChange={(e) => handlePosChange('y', e.target.value)} />
                                <input type="number" value={data.imagePos.y} onChange={(e) => handlePosChange('y', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handlePosChange('y', 0)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>S</span>
                                <input type="range" min="0.1" max="10" step="0.1" value={data.imagePos.scale} onChange={(e) => handlePosChange('scale', e.target.value)} />
                                <input type="number" min="0.1" max="10" step="0.1" value={data.imagePos.scale} onChange={(e) => handlePosChange('scale', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handlePosChange('scale', 1)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>R</span>
                                <input type="range" min="-180" max="180" value={data.imagePos.rotate} onChange={(e) => handlePosChange('rotate', e.target.value)} />
                                <input type="number" min="-180" max="180" value={data.imagePos.rotate} onChange={(e) => handlePosChange('rotate', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handlePosChange('rotate', 0)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>Opac</span>
                                <input type="range" min="0" max="1" step="0.1" value={data.imagePos.opacity} onChange={(e) => handlePosChange('opacity', e.target.value)} />
                                <input type="number" min="0" max="1" step="0.1" value={data.imagePos.opacity} onChange={(e) => handlePosChange('opacity', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handlePosChange('opacity', 1)}>⟳</button>
                            </div>
                        </div>
                    )}

                    {/* Background Upload */}
                    <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px', marginTop: '4px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <label style={{ margin: 0, fontSize: '0.9em' }}>Background (BG)</label>
                            {data.bgImage && <button onClick={removeBG} style={{ fontSize: '0.8em', color: '#ff6b6b' }}>Remove 🗑️</button>}
                        </div>
                        <div style={{ position: 'relative' }}>
                            <button style={{ width: '100%', padding: '6px', fontSize: '0.9em' }}>{data.bgImage ? 'Change BG' : 'Upload BG'}</button>
                            <input type="file" accept="image/*" onChange={handleBGUpload} style={{ opacity: 0, position: 'absolute', inset: 0, cursor: 'pointer' }} />
                        </div>
                    </div>

                    {/* BG Controls */}
                    {data.bgImage && (
                        <div className="control-group" style={{ background: '#2a2a2a', padding: '8px', borderRadius: '4px', border: '1px solid #444' }}>
                            <label style={{ fontSize: '0.9em', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>BG Position & Filter</label>
                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr 60px auto', gap: '4px', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8em' }}>X</span>
                                <input type="range" min="-1000" max="1000" value={data.bgPos?.x || 0} onChange={(e) => handleBGPosChange('x', e.target.value)} />
                                <input type="number" value={data.bgPos?.x || 0} onChange={(e) => handleBGPosChange('x', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handleBGPosChange('x', 0)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>Y</span>
                                <input type="range" min="-1000" max="1000" value={data.bgPos?.y || 0} onChange={(e) => handleBGPosChange('y', e.target.value)} />
                                <input type="number" value={data.bgPos?.y || 0} onChange={(e) => handleBGPosChange('y', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handleBGPosChange('y', 0)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>S</span>
                                <input type="range" min="0.1" max="10" step="0.1" value={data.bgPos?.scale || 1} onChange={(e) => handleBGPosChange('scale', e.target.value)} />
                                <input type="number" min="0.1" max="10" step="0.1" value={data.bgPos?.scale || 1} onChange={(e) => handleBGPosChange('scale', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handleBGPosChange('scale', 1)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>Opac</span>
                                <input type="range" min="0" max="1" step="0.1" value={data.bgPos?.opacity || 1} onChange={(e) => handleBGPosChange('opacity', e.target.value)} />
                                <input type="number" min="0" max="1" step="0.1" value={data.bgPos?.opacity || 1} onChange={(e) => handleBGPosChange('opacity', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handleBGPosChange('opacity', 1)}>⟳</button>

                                <span style={{ fontSize: '0.8em' }}>Blur</span>
                                <input type="range" min="0" max="10" step="0.1" value={data.bgPos?.blur || 0} onChange={(e) => handleBGPosChange('blur', e.target.value)} />
                                <input type="number" min="0" max="10" step="0.1" value={data.bgPos?.blur || 0} onChange={(e) => handleBGPosChange('blur', e.target.value)} style={{ width: '100%', padding: '2px' }} />
                                <button onClick={() => handleBGPosChange('blur', 0)}>⟳</button>
                            </div>
                        </div>
                    )}

                    <div className="control-group">
                        <label>Image Layer Effect</label>
                        <select name="imageLayerEffect" value={data.imageLayerEffect} onChange={handleChange} style={{ width: '100%' }}>
                            <option value="11">Disable</option>
                            <option value="2">Enable (Layered)</option>
                        </select>
                    </div>
                </div>
            </details>


            {/* --- ✨ STICKERS --- */}
            <details style={sectionStyle}>
                <summary style={summaryStyle}>✨ Decorations / Stickers</summary>
                <div style={contentStyle}>
                    <div className="control-group" style={{ background: '#333', padding: '8px', borderRadius: '4px' }}>
                        <div style={{ position: 'relative' }}>
                            <button style={{ width: '100%', padding: '6px' }}>➕ Add Sticker</button>
                            <input type="file" accept="image/*" onChange={handleStickerUpload} style={{ opacity: 0, position: 'absolute', inset: 0, cursor: 'pointer' }} />
                        </div>
                    </div>

                    {/* Sticker List */}
                    {data.stickers && data.stickers.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '150px', overflowY: 'auto' }}>
                            {data.stickers.map((sticker, index) => (
                                <div key={sticker.id} style={{
                                    display: 'flex', alignItems: 'center', gap: '8px',
                                    background: activeStickerId === sticker.id ? '#555' : '#333',
                                    padding: '6px', borderRadius: '4px', border: activeStickerId === sticker.id ? '1px solid #777' : 'none'
                                }}>
                                    <img src={sticker.src} alt="s" style={{ width: '24px', height: '24px', objectFit: 'contain' }} />
                                    <span style={{ flex: 1, fontSize: '0.8em' }}>Sticker {index + 1}</span>
                                    <button onClick={() => setActiveStickerId(sticker.id)} style={{ padding: '2px 6px', fontSize: '0.8em' }}>Edit</button>
                                    <button onClick={() => handleStickerMove(index, 'up')} style={{ padding: '2px 6px', fontSize: '0.8em' }}>↑</button>
                                    <button onClick={() => handleStickerMove(index, 'down')} style={{ padding: '2px 6px', fontSize: '0.8em' }}>↓</button>
                                    <button onClick={() => handleStickerRemove(sticker.id)} style={{ color: '#ff6b6b', background: 'none', border: 'none', cursor: 'pointer' }}>×</button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Active Sticker Edit */}
                    {activeStickerId && data.stickers?.find(s => s.id === activeStickerId) && (
                        <div style={{ background: '#222', padding: '8px', borderRadius: '6px', border: '1px solid #444', marginTop: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                <label style={{ fontSize: '0.9em', color: '#aaa', fontWeight: 'bold' }}>Editing Active Sticker</label>
                                <button onClick={() => setActiveStickerId(null)} style={{ fontSize: '0.7em' }}>Done</button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.8em' }}>X</span>
                                <input type="range" min="-300" max="300" value={data.stickers.find(s => s.id === activeStickerId).x} onChange={(e) => handleStickerUpdate(activeStickerId, 'x', Number(e.target.value))} />

                                <span style={{ fontSize: '0.8em' }}>Y</span>
                                <input type="range" min="-300" max="300" value={data.stickers.find(s => s.id === activeStickerId).y} onChange={(e) => handleStickerUpdate(activeStickerId, 'y', Number(e.target.value))} />

                                <span style={{ fontSize: '0.8em' }}>S</span>
                                <input type="range" min="0.1" max="5" step="0.1" value={data.stickers.find(s => s.id === activeStickerId).scale} onChange={(e) => handleStickerUpdate(activeStickerId, 'scale', Number(e.target.value))} />

                                <span style={{ fontSize: '0.8em' }}>R</span>
                                <input type="range" min="-180" max="180" value={data.stickers.find(s => s.id === activeStickerId).rotate} onChange={(e) => handleStickerUpdate(activeStickerId, 'rotate', Number(e.target.value))} />

                                <span style={{ fontSize: '0.8em' }}>Layer</span>
                                <select
                                    value={data.stickers.find(s => s.id === activeStickerId).layer}
                                    onChange={(e) => handleStickerUpdate(activeStickerId, 'layer', e.target.value)}
                                    style={{ width: '100%' }}
                                >
                                    <option value="over_effect">Over Effect (Top)</option>
                                    <option value="under_effect">Under Effect (Middle)</option>
                                    <option value="back">Back (Behind Image)</option>
                                </select>
                            </div>
                        </div>
                    )}
                </div>
            </details>
        </div>
    );
}
