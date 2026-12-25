import React, { useRef, useState } from 'react';
import { Sparkles, Zap, Flame, Droplets, Leaf, Skull, Star, HandFist, Sword, Shield, Wand2, Handshake, Target, Snowflake, FlaskConical, Eye, Mountain } from 'lucide-react';
import styles from './CardStyles.module.css';
import {
    CATEGORY_LABELS,
    LEVEL_LABELS,
    ROLE_LABELS,
    TYPE_LABELS,
    displayLabel,
    getFontStack,
} from '../../i18n/zh';
import { normalizeFraming } from '../../config/template';
import CardParticles from './CardParticles';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const TypeIcons = {
    Electric: <Zap size={16} />,
    Fire: <Flame size={16} />,
    Water: <Droplets size={16} />,
    Grass: <Leaf size={16} />,
    Light: <Sparkles size={16} />,
    Dark: <Skull size={16} />,
    Normal: <HandFist size={16} />,
    Ice: <Snowflake size={16} />,
    Poison: <FlaskConical size={16} />,
    Psycho: <Eye size={16} />,
    Earth: <Mountain size={16} />,
    Cosmic: <Star size={16} />,
    Attack: <Sword size={16} />,
    Defense: <Shield size={16} />,
    Effect: <Wand2 size={16} />,
    Support: <Handshake size={16} />,
    Area: <Target size={16} />
};

const getTypeColor = (type) => {
    switch (type) {
        case 'Fire': return '#ff5e00ff';
        case 'Water': return '#0099ff';
        case 'Grass': return '#44cc00';
        case 'Electric': return '#ffcc00';
        case 'Dark': return '#333';
        case 'Light': return '#D4AF37';
        case 'Cosmic': return '#8000ff';
        case 'Attack': return '#cc0000';
        case 'Defense': return '#0044cc';
        case 'Effect': return '#9900cc';
        case 'Support': return '#00cc66';
        case 'Area': return '#ff9900';
        case 'Ice': return '#00ccff';
        case 'Poison': return '#006b05ff';
        case 'Psycho': return '#ff00cc';
        case 'Earth': return '#996633';
        default: return '#999';
    }
};

export default function CardFace({
    data,
    transformStyle,
    isBack = false,
    isExport = false,
    onFramingChange,
    onFramingDragChange,
}) {
    const dragRef = useRef(null);
    const [isDragging, setIsDragging] = useState(false);

    if (isBack) {
        return (
            <div
                className={`${styles.card} ${styles.cardBack} ${!isExport ? 'depth-shadow' : ''}`}
                style={transformStyle}
            >
                <div className={styles.cardBackLogo}></div>
                <div className={styles.holoOverlay} style={{ opacity: 0.3 }} />
            </div>
        );
    }

    const {
        name,
        power,
        type,
        role,
        category,
        description,
        image,
        rarity,
        imageLayerEffect,
        fontFamily
    } = data;
    const layout = data.layout || 'Standard';
    const isFullArt = layout === 'Full Art';
    const layoutClass = isFullArt ? styles.fullArt : '';
    const rarityClass = styles[rarity.toLowerCase()] || styles.standard;

    // 立绘构图：新字段 framing 优先，旧工程 JSON 的 imagePos 自动换算
    const framing = normalizeFraming(data.framing, data.imagePos);
    const canDrag = Boolean(onFramingChange) && !isExport && Boolean(image);

    const updateFraming = (patch) => {
        if (onFramingChange) {
            onFramingChange({ ...framing, ...patch });
        }
    };

    const setDraggingState = (active) => {
        setIsDragging(active);
        if (onFramingDragChange) onFramingDragChange(active);
    };

    const handlePointerDown = (e) => {
        if (!canDrag) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const el = e.currentTarget;
        try {
            el.setPointerCapture(e.pointerId);
        } catch {
            // 合成事件或旧浏览器不支持捕获时忽略
        }
        const rect = el.getBoundingClientRect();
        dragRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            startOffsetX: framing.offsetX,
            startOffsetY: framing.offsetY,
            width: Math.max(1, rect.width),
            height: Math.max(1, rect.height),
        };
        setDraggingState(true);
    };

    const handlePointerMove = (e) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        const dx = (e.clientX - drag.startX) / drag.width;
        const dy = (e.clientY - drag.startY) / drag.height;
        updateFraming({
            offsetX: clamp(drag.startOffsetX + dx, -1.5, 1.5),
            offsetY: clamp(drag.startOffsetY + dy, -1.5, 1.5),
        });
    };

    const endDrag = (e) => {
        const drag = dragRef.current;
        if (!drag) return;
        if (e && e.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
        dragRef.current = null;
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        setDraggingState(false);
    };

    const artTransform = `translate(${framing.offsetX * 100}%, ${framing.offsetY * 100}%) scale(${framing.zoom}) rotate(${framing.rotation}deg)`;

    // 立绘视口：所有布局共用同一渲染，裁剪由视口 overflow 完成，GIF 全部帧共用同一变换
    const renderArtViewport = (className = '') => {
        if (!image) return null;
        return (
            <div
                className={`${styles.artViewport} ${className}`.trim()}
                style={{ cursor: canDrag ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
                onPointerDown={canDrag ? handlePointerDown : undefined}
                onPointerMove={canDrag ? handlePointerMove : undefined}
                onPointerUp={canDrag ? endDrag : undefined}
                onPointerCancel={canDrag ? endDrag : undefined}
                onLostPointerCapture={canDrag ? endDrag : undefined}
                onClick={canDrag ? (e) => e.stopPropagation() : undefined}
                onDragStart={(e) => e.preventDefault()}
                data-art-viewport="true"
                data-art-gif={data.imageMeta?.isGif ? 'true' : 'false'}
            >
                <img
                    src={image}
                    alt={name || '立绘'}
                    className={styles.artImage}
                    draggable={false}
                    style={{
                        objectFit: framing.fit === 'contain' ? 'contain' : 'cover',
                        transform: artTransform,
                        opacity: framing.opacity,
                        filter: `blur(${framing.blur}px)`,
                    }}
                />
            </div>
        );
    };

    // 判断是否需要纹理（VMAX 质感）
    const showTexture = rarity === 'Rainbow' || rarity === 'Gold' || rarity === 'Galaxy' || rarity === 'Radiant';

    // 稀有度对应的 pokemon-cards-css 全息类名
    const holoEffectClass = {
        'Classic': 'classic-holo',
        'Radiant': 'radiant-holo',
        'Galaxy': 'cosmos-holo',
        'Cosmos': 'cosmos-holo',
        'VSTAR': 'vstar-holo',
        'Amazing Rare': 'amazing-rare',
        'VMAX': 'vmax-holo',
        'Rainbow': 'rainbow-holo',
        'Secret': 'secret-rare'
    }[rarity] || '';

    // 卡面纹理映射
    const cardPattern = data.cardPattern || 'none';
    const getPatternUrl = (pattern) => {
        if (pattern === 'none') return null;

        const patternMap = {
            'cosmos': 'cosmos.png',
            'galaxy': 'galaxy.jpg',
            'ancient': 'ancient.png',
            'angular': 'angular.png',
            'geometric': 'geometric.png',
            'crossover': 'crossover.png',
            'illusion': 'illusion.png',
            'illusion2': 'illusion2.png',
            'stylish': 'stylish.png',
            'stylish2': 'stylish2.png',
            'wave': 'wave.png',
            'metal': 'metal.png',
            'grain': 'grain.webp',
            'glitter': 'glitter.png',
            'trainerbg': 'trainerbg.png',
            'vmaxbg': 'vmaxbg.jpg',
            'rainbow': 'rainbow.jpg'
        };

        return patternMap[pattern] ? `/assets/textures/${patternMap[pattern]}` : null;
    };

    const patternUrl = getPatternUrl(cardPattern);
    const imageLayer = data.imageLayer || 'bottom';

    const renderPatternOverlay = () => (
        patternUrl && (
            <div style={{
                position: 'absolute',
                inset: 0,
                zIndex: imageLayer === 'top' ? 1 : 2,
                borderRadius: 'inherit',
                backgroundImage: `url(${patternUrl})`,
                backgroundSize: `${data.patternScale || 100}%`,
                backgroundPosition: 'center',
                backgroundRepeat: 'repeat',
                opacity: (data.patternOpacity ?? 30) / 100,
                mixBlendMode: 'overlay',
                filter: `brightness(${data.rarityBrightness || 100}%)`,
                pointerEvents: 'none'
            }} />
        )
    );

    // 顶层立绘叠加层：内部同样使用构图视口，保持与底层 / 全画幅一致的裁剪定位
    const renderTopArtOverlay = () => (
        image && imageLayer === 'top' && (
            <div style={{
                position: 'absolute',
                inset: 0,
                zIndex: imageLayerEffect,
                borderRadius: 'inherit',
                pointerEvents: canDrag ? 'auto' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}>
                {renderArtViewport()}
            </div>
        )
    );

    return (
        <div
            className={`${styles.card} ${rarityClass} ${layoutClass} ${holoEffectClass} card ${type.toLowerCase()} ${isExport ? '' : 'depth-enhanced depth-shadow'}`}
            style={{ ...transformStyle, overflow: 'hidden' }}
        >
            {/* 背景图层（最底层） */}
            {data.bgImage && (
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: -1,
                    borderRadius: 'inherit',
                    pointerEvents: 'none'
                }}>
                    <img
                        src={data.bgImage}
                        alt="背景图"
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            transform: `translate(${data.bgPos?.x || 0}px, ${data.bgPos?.y || 0}px) scale(${data.bgPos?.scale || 1}) rotate(${data.bgPos?.rotate || 0}deg)`,
                            opacity: data.bgPos?.opacity ?? 1,
                            filter: `blur(${data.bgPos?.blur || 0}px)`
                        }}
                    />
                </div>
            )}

            {/* 贴纸：后层（立绘之后） */}
            {data.stickers?.filter(s => s.layer === 'back').map(s => (
                <div key={s.id} style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={s.src} alt="贴纸" style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale}) rotate(${s.rotate}deg)`, opacity: s.opacity, maxWidth: 'none' }} />
                </div>
            ))}

            {/* 全画幅：立绘铺满卡面（立绘为底层时） */}
            {isFullArt && imageLayer === 'bottom' && renderArtViewport(styles.imageContainer)}

            {/* 卡头（名称与等级） */}
            <div className={styles.header}>
                <span style={{ fontFamily: getFontStack(fontFamily), fontWeight: 800, fontSize: '1.2em', textShadow: isFullArt ? '0 2px 4px rgba(0,0,0,0.8)' : 'none' }}>
                    {name || '卡牌名称'}
                </span>
                <span style={{ fontSize: '1.1em', fontWeight: 'bold' }}>
                    {displayLabel(LEVEL_LABELS, data.level, 1)}
                </span>
            </div>

            {/* 副标题（战力与星级） */}
            <div className={styles.subHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ marginLeft: '8px', fontSize: '0.875em', fontWeight: 'bold' }}>
                        战力 {power}
                    </span>
                </div>

                <div className={styles.stars}>
                    {[...Array(Number(data.stars || 0))].map((_, i) => (
                        <span key={i} className={styles.star}>★</span>
                    ))}
                </div>
            </div>

            {/* 标准版式：立绘画框 */}
            {!isFullArt && (
                <div className={styles.imageContainer}>
                    {imageLayer === 'bottom' ? (
                        image ? renderArtViewport() : <div className={styles.placeholder}>上传立绘</div>
                    ) : (
                        !image && <div className={styles.placeholder}>上传立绘</div>
                    )}
                </div>
            )}

            {/* 信息区 */}
            <div className={styles.details}>
                <div style={{ display: 'flex', gap: '9px', marginBottom: '9px' }}>
                    <div style={{
                        fontSize: '0.875em',
                        fontFamily: getFontStack(fontFamily),
                        fontWeight: data.typeStyle,
                        color: 'white',
                        backgroundColor: getTypeColor(type),
                        backdropFilter: 'blur(10px)',
                        alignItems: 'center',
                        display: 'flex',
                        justifyContent: 'center',
                        padding: '0 18px',
                        height: '36px',
                        borderRadius: '18px',
                        textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                        opacity: 0.9,
                        letterSpacing: '1.5px',
                    }}>
                        {displayLabel(TYPE_LABELS, type)} {displayLabel(CATEGORY_LABELS, category)}
                        <span style={{ marginLeft: '9px', display: 'flex' }}>
                            {React.cloneElement(TypeIcons[type] || <HandFist />, { size: 21 })}
                        </span>
                    </div>

                    {role && (
                        <div style={{
                            fontSize: '0.875em',
                            fontFamily: getFontStack(fontFamily),
                            fontWeight: 'bold',
                            color: 'white',
                            backgroundColor: getTypeColor(role),
                            backdropFilter: 'blur(10px)',
                            alignItems: 'center',
                            display: 'flex',
                            justifyContent: 'center',
                            padding: '0 18px',
                            height: '36px',
                            minWidth: '120px',
                            borderRadius: '18px',
                            textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                            letterSpacing: '1.5px',
                        }}>
                            {displayLabel(ROLE_LABELS, role)}
                            <span style={{ marginLeft: '9px', display: 'flex' }}>
                                {React.cloneElement(TypeIcons[role] || <Sword />, { size: 21 })}
                            </span>
                        </div>
                    )}
                </div>

                <div className={styles.description}>
                    <div style={{
                        fontFamily: getFontStack(fontFamily),
                        fontWeight: data.categoryStyle,
                    }}>
                        {description || '卡牌描述将显示在这里…'}
                    </div>
                </div>
            </div>

            {/* 贴纸：中层（文字 / 立绘之上、全息之下） */}
            {data.stickers?.filter(s => s.layer === 'under_effect').map(s => (
                <div key={s.id} style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={s.src} alt="贴纸" style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale}) rotate(${s.rotate}deg)`, opacity: s.opacity, maxWidth: 'none' }} />
                </div>
            ))}

            {/* 卡面纹理叠层 */}
            {renderPatternOverlay()}

            {/* 顶层立绘叠层 */}
            {renderTopArtOverlay()}

            {/* 全息效果（pokemon-cards-css） */}
            <div className="card__shine" style={{
                filter: `brightness(${data.rarityBrightness || 100}%)`,
                ...(data.enableEffect === false ? { animation: 'none' } : {})
            }} />

            {/* 旧版全息叠层 */}
            <div className={styles.holoOverlay} style={{
                filter: `brightness(${data.rarityBrightness || 100}%)`,
                ...(data.enableEffect === false ? { animation: 'none' } : {})
            }} />

            {/* 纹理叠层（VMAX 质感） */}
            {(showTexture || isFullArt) && (
                <div className={styles.texture} style={{ filter: `brightness(${data.rarityBrightness || 100}%)` }} />
            )}

            {(rarity === 'Rainbow' || rarity === 'Gold' || rarity === 'Galaxy' || rarity === 'Cosmos') && (
                <div className={styles.sparkles} style={{
                    filter: `brightness(${data.rarityBrightness || 100}%)`,
                    ...(data.enableEffect === false ? { animation: 'none' } : {})
                }} />
            )}

            {/* 粒子效果（星云 / 宇宙） */}
            {data.enableEffect !== false && (rarity === 'Galaxy' || rarity === 'Cosmos') && (
                <CardParticles rarity={rarity} />
            )}

            {/* 贴纸：顶层 */}
            {data.stickers?.filter(s => s.layer === 'over_effect').map(s => (
                <div key={s.id} style={{ position: 'absolute', inset: 0, zIndex: 50, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={s.src} alt="贴纸" style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale}) rotate(${s.rotate}deg)`, opacity: s.opacity, maxWidth: 'none' }} />
                </div>
            ))}
        </div>
    );
}
