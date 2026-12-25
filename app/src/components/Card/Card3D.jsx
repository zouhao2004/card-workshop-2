import { useState, useRef } from 'react';
import Tilt from 'react-parallax-tilt';
import { motion as Motion } from 'framer-motion';
import CardFace from './CardFace';
import styles from './CardStyles.module.css';

const Card3D = ({ data, globalScale = 1, onFramingChange }) => {
    const [isFlipped, setIsFlipped] = useState(false);
    const [isArtDragging, setIsArtDragging] = useState(false);
    const [parallax, setParallax] = useState({
        mx: 50,
        my: 50,
        pointerFromLeft: 0.5,
        pointerFromTop: 0.5,
        pointerFromCenter: 0,
        backgroundX: 50,
        backgroundY: 50
    });
    const cardRef = useRef(null);

    // Handle mouse movement for parallax effect
    const handleMouseMove = (e) => {
        if (!cardRef.current) return;

        const rect = cardRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Calculate percentage (0-100)
        const mx = (x / rect.width) * 100;
        const my = (y / rect.height) * 100;

        const pointerFromLeft = x / rect.width;
        const pointerFromTop = y / rect.height;
        const pointerFromCenter = Math.sqrt(
            Math.pow(pointerFromLeft - 0.5, 2) + Math.pow(pointerFromTop - 0.5, 2)
        ) * 1.4;

        setParallax({
            mx,
            my,
            pointerFromLeft,
            pointerFromTop,
            pointerFromCenter,
            backgroundX: mx,
            backgroundY: my
        });
    };

    const handleMouseLeave = () => {
        setParallax({
            mx: 50,
            my: 50,
            pointerFromLeft: 0.5,
            pointerFromTop: 0.5,
            pointerFromCenter: 0,
            backgroundX: 50,
            backgroundY: 50
        });
    };

    // Pass parallax as CSS vars to CardFace (pokemon-cards-css compatible)
    const faceStyle = {
        '--mx': `${parallax.mx}%`,
        '--my': `${parallax.my}%`,
        '--pointerX': `${parallax.mx}%`,
        '--pointerY': `${parallax.my}%`,
        '--pointer-x': `${parallax.mx}%`,
        '--pointer-y': `${parallax.my}%`,
        '--pointer-from-left': parallax.pointerFromLeft || 0.5,
        '--pointer-from-top': parallax.pointerFromTop || 0.5,
        '--pointer-from-center': parallax.pointerFromCenter || 0,
        '--background-x': `${parallax.backgroundX || 50}%`,
        '--background-y': `${parallax.backgroundY || 50}%`,
        '--card-opacity': 0.8
    };

    return (
        <Motion.div
            ref={cardRef}
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: globalScale }}
            transition={{
                type: "spring",
                stiffness: 260,
                damping: 20,
                duration: 0.5
            }}
            whileHover={isArtDragging ? undefined : { scale: globalScale * 1.05, zIndex: 10 }}
            whileTap={isArtDragging ? undefined : { scale: 0.95 }}
            style={{
                transformOrigin: 'center center',
                display: 'inline-block',
                cursor: 'pointer'
            }}
            onClick={() => setIsFlipped(!isFlipped)}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
        >
            <Tilt
                className={styles.cardWrapper}
                perspective={1000}
                glareEnable={false}
                tiltEnable={!isArtDragging}
                tiltMaxAngleX={15}
                tiltMaxAngleY={15}
                scale={1}
                transitionSpeed={400}
                gyroscope={true}
                style={{
                    transformStyle: 'preserve-3d',
                    ...faceStyle
                }}
            >
                <div
                    className={styles.card}
                    style={{
                        transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                        transition: 'transform 0.6s cubic-bezier(0.4, 0.2, 0.2, 1)',
                        transformStyle: 'preserve-3d',
                        background: 'transparent',
                        boxShadow: 'none',
                        ...faceStyle
                    }}
                >
                    {/* Front */}
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        transform: 'translateZ(1px)'
                    }}>
                        <CardFace
                            data={data}
                            transformStyle={faceStyle}
                            isBack={false}
                            onFramingChange={onFramingChange}
                            onFramingDragChange={setIsArtDragging}
                        />
                    </div>

                    {/* Back */}
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        transform: 'rotateY(180deg) translateZ(1px)'
                    }}>
                        <CardFace data={data} transformStyle={faceStyle} isBack={true} />
                    </div>
                </div>
            </Tilt>
        </Motion.div>
    );
};

export default Card3D;
