import React from 'react';
import { Sparkles, Zap, Flame, Droplets, Leaf, Skull, Star, HandFist, Sword, Shield, Wand2, Handshake, Target, Snowflake, FlaskConical, Eye, Mountain } from 'lucide-react';
import styles from './CardStyles.module.css';
import { b } from 'framer-motion/client';

import CardParticles from './CardParticles';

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
        case 'Light': return '#D4AF37'; // Gold
        case 'Cosmic': return '#8000ff';
        case 'Attack': return '#cc0000'; // Dark Red
        case 'Defense': return '#0044cc'; // Dark Blue
        case 'Effect': return '#9900cc'; // Purple
        case 'Support': return '#00cc66'; // Green
        case 'Area': return '#ff9900'; // Orange
        case 'Ice': return '#00ccff'; // Light Blue
        case 'Poison': return '#006b05ff'; // Purple
        case 'Psycho': return '#ff00cc'; // Pink
        case 'Earth': return '#996633'; // Brown
        default: return '#999';
    }
};

export default function CardFace({ data, transformStyle, isBack = false, isExport = false }) {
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
        imagePos,
        imageLayerEffect,
        fontFamily
    } = data;
    const layout = data.layout || 'Standard'; // Default to Standard
    const { x = 0, y = 0, scale = 1, rotate = 0 } = imagePos || {};
    const { opacity = 1 } = imagePos || {};
    const { blur = 0 } = imagePos || {};

    // Rarity Class
    const rarityClass = styles[rarity.toLowerCase()] || styles.standard;
    // Layout Class (if fullArt, add extra class)
    const isFullArt = layout === 'Full Art';
    const layoutClass = isFullArt ? styles.fullArt : '';



    // Determine if we need texture (for VMAX feel) 
    const showTexture = rarity === 'Rainbow' || rarity === 'Gold' || rarity === 'Galaxy' || rarity === 'Radiant';

    // Map rarity to pokemon-cards-css class names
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

    // Card Pattern - Map pattern name to texture file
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

    // Image Layer setting
    const imageLayer = data.imageLayer || 'bottom';

    // Image Component (for reuse)
    const ImageComponent = ({ className, style = {} }) => (
        image && (
            <div className={className}>
                <img
                    src={image}
                    alt={name}
                    className={styles.mainImage}
                    style={{
                        transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${rotate}deg)`,
                        opacity: opacity,
                        filter: `blur(${blur}px)`,
                        ...style
                    }}
                />
            </div>
        )
    );

    // Pattern Overlay Component (for reuse)
    const PatternOverlay = () => (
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
                opacity: (data.patternOpacity || 30) / 100,
                mixBlendMode: 'overlay',
                filter: `brightness(${data.rarityBrightness || 100}%)`,
                pointerEvents: 'none'
            }} />
        )
    );

    // Image Overlay Component (for top layer)
    const ImageOverlay = () => (
        image && imageLayer === 'top' && (
            <div style={{
                position: 'absolute',
                inset: 0,
                zIndex: imageLayerEffect, //Image Overlay z-index Over or Under Effect
                borderRadius: 'inherit',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            }}>
                <img
                    src={image}
                    alt={name}
                    style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${rotate}deg)`,
                        opacity: opacity,
                        filter: `blur(${blur}px)`,
                    }}
                />
            </div>
        )
    );

    return (
        <div
            className={`${styles.card} ${rarityClass} ${layoutClass} ${holoEffectClass} card ${type.toLowerCase()} ${isExport ? '' : 'depth-enhanced depth-shadow'}`}
            style={{ ...transformStyle, overflow: 'hidden' }}
        >
            {/* Background Image Layer - ล่างสุด */}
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
                        alt="Background"
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain',
                            transform: `translate(${data.bgPos?.x || 0}px, ${data.bgPos?.y || 0}px) scale(${data.bgPos?.scale || 1}) rotate(${data.bgPos?.rotate || 0}deg)`,
                            opacity: data.bgPos?.opacity || 1,
                            filter: `blur(${data.bgPos?.blur || 0}px)`
                        }}
                    />
                </div>
            )}

            {/* Stickers: Back Layer (Behind Main Image) */}
            {data.stickers?.filter(s => s.layer === 'back').map(s => (
                <div key={s.id} style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={s.src} style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale}) rotate(${s.rotate}deg)`, opacity: s.opacity, maxWidth: 'none' }} />
                </div>
            ))}

            {/* Full Art: Image is background (only if imageLayer is bottom). */}
            {isFullArt && imageLayer === 'bottom' && (
                <ImageComponent className={styles.imageContainer} />
            )}

            {/* Header (Name & Level) */}
            <div className={styles.header}>
                <span style={{ fontFamily: fontFamily || 'Itim', fontWeight: 800, fontSize: '1.2em', textShadow: isFullArt ? '0 2px 4px rgba(0,0,0,0.8)' : 'none' }}>
                    {name || 'Card Name'}
                </span>
                <span style={{ fontSize: '1.1em', fontWeight: 'bold', textTransform: 'uppercase' }}>
                    {data.level || 1}
                </span>
            </div>

            {/* Sub Header (Stats & Stars) */}
            <div className={styles.subHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {/* Role Icon */}
                    {/*
                    {role && (
                        <div className={styles.typeIcon} style={{ width: '25px', height: '25px', background: getTypeColor(role) }}>
                            {React.cloneElement(TypeIcons[role] || TypeIcons.Attack, { size: 20 })}
                        </div>
                    )}
                    */}
                    {/* Type Icon */}
                    {/*
                    <div className={styles.typeIcon} style={{ width: '25px', height: '25px', background: getTypeColor(type) }}>
                        {React.cloneElement(TypeIcons[type] || TypeIcons.Normal, { size: 20 })}
                    </div>
                    */}
                    <span style={{ marginLeft: '5px', fontSize: '14px', fontWeight: 'bold' }}>
                        Power {power}
                    </span>
                </div>

                <div className={styles.stars}>
                    {[...Array(Number(data.stars || 0))].map((_, i) => (
                        <span key={i} className={styles.star}>★</span>
                    ))}
                </div>
            </div>


            {/* Standard Layout: Image Container - Always show for proper layout */}
            {
                !isFullArt && (
                    <div className={styles.imageContainer}>
                        {imageLayer === 'bottom' ? (
                            // Bottom mode: Show image in container
                            image ? (
                                <img
                                    src={image}
                                    alt={name}
                                    className={styles.mainImage}
                                    style={{
                                        transform: `translate(${x}px, ${y}px) scale(${scale}) rotate(${rotate}deg)`,
                                        opacity: opacity,
                                        filter: `blur(${blur}px)`,
                                    }}
                                />
                            ) : (
                                <div className={styles.placeholder}>Upload Image</div>
                            )
                        ) : (
                            // Top mode: Show placeholder (image will be in overlay)
                            !image && <div className={styles.placeholder}>Upload Image</div>
                        )}
                    </div>
                )
            }


            <div className={styles.details}>
                <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                    <div style={{
                        fontSize: '14px',
                        fontFamily: fontFamily || 'Itim',
                        fontWeight: data.typeStyle,
                        color: 'white',
                        backgroundColor: getTypeColor(type),
                        backdropFilter: 'blur(10px)',
                        alignItems: 'center',
                        display: 'flex',
                        justifyContent: 'center',
                        padding: '0 12px',
                        height: '24px',
                        borderRadius: '12px',
                        textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                        opacity: 0.9,
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                    }}>
                        {type} {category}
                        <span style={{ marginLeft: '6px', display: 'flex' }}>
                            {React.cloneElement(TypeIcons[type] || <HandFist />, { size: 14 })}
                        </span>
                    </div>

                    {role && (
                        <div style={{
                            fontSize: '14px',
                            fontFamily: fontFamily || 'Itim',
                            fontWeight: 'bold',
                            color: 'white',
                            backgroundColor: getTypeColor(role),
                            backdropFilter: 'blur(10px)',
                            alignItems: 'center',
                            display: 'flex',
                            justifyContent: 'center',
                            padding: '0 12px',
                            height: '24px',
                            minWidth: '80px',
                            borderRadius: '12px',
                            textShadow: '0 1px 2px rgba(0,0,0,0.5)',
                            textTransform: 'uppercase',
                            letterSpacing: '1px',
                        }}>
                            {role}
                            <span style={{ marginLeft: '6px', display: 'flex' }}>
                                {React.cloneElement(TypeIcons[role] || <Sword />, { size: 14 })}
                            </span>
                        </div>
                    )}
                </div>


                <div className={styles.description} >
                    <div style={{
                        fontFamily: fontFamily || 'Itim',
                        fontWeight: data.categoryStyle,
                    }}>
                        {description || 'Card description goes here...'}
                    </div>
                </div>
            </div>

            {/* Stickers: Under Effect Layer (Over Text/Image but under Holographic) */}
            {data.stickers?.filter(s => s.layer === 'under_effect').map(s => (
                <div key={s.id} style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={s.src} style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale}) rotate(${s.rotate}deg)`, opacity: s.opacity, maxWidth: 'none' }} />
                </div>
            ))}

            {/* Card Pattern Overlay - z-index depends on imageLayer */}
            <PatternOverlay />

            {/* Image Overlay (if imageLayer is top) */}
            <ImageOverlay />

            {/* Holographic Effects Wrapper */}
            {/* Advanced Holographic Layers (from pokemon-cards-css) */}
            {
                <div className="card__shine" style={{
                    filter: `brightness(${data.rarityBrightness || 100}%)`,
                    ...(data.enableEffect === false ? { animation: 'none' } : {})
                }} />
            }

            {/*
            <div className="card__glare" style={{
                filter: `brightness(${data.rarityBrightness || 100}%)`,
                ...(data.enableEffect === false ? { animation: 'none' } : {})
            }} />
            */}

            {/* Legacy Visual Effects Overlays */}

            <div className={styles.holoOverlay} style={{
                filter: `brightness(${data.rarityBrightness || 100}%)`,
                ...(data.enableEffect === false ? { animation: 'none' } : {})
            }} />

            {/* Texture Overlay (VMAX fingerprint style) */}
            {
                (showTexture || isFullArt) && (
                    <div className={styles.texture} style={{ filter: `brightness(${data.rarityBrightness || 100}%)` }} />
                )
            }

            {
                (rarity === 'Rainbow' || rarity === 'Gold' || rarity === 'Galaxy' || rarity === 'Cosmos') && (
                    <div className={styles.sparkles} style={{
                        filter: `brightness(${data.rarityBrightness || 100}%)`,
                        ...(data.enableEffect === false ? { animation: 'none' } : {})
                    }} />
                )
            }

            {/* Particle Effects (Galaxy/Cosmos) */}
            {
                data.enableEffect !== false && (rarity === 'Galaxy' || rarity === 'Cosmos') && (
                    <CardParticles rarity={rarity} />
                )
            }


            {/* Stickers: Over Effect Layer (Topmost) */}
            {data.stickers?.filter(s => s.layer === 'over_effect').map(s => (
                <div key={s.id} style={{ position: 'absolute', inset: 0, zIndex: 50, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src={s.src} style={{ transform: `translate(${s.x}px, ${s.y}px) scale(${s.scale}) rotate(${s.rotate}deg)`, opacity: s.opacity, maxWidth: 'none' }} />
                </div>
            ))}

        </div >
    );
}
