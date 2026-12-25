import { useEffect, useMemo, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";

const getOptions = (rarity) => {
    // 基础配置
    const baseOptions = {
        fullScreen: { enable: false },
        fpsLimit: 60,
        particles: {
            number: {
                value: 30,
                density: { enable: true, area: 800 }
            },
            move: { enable: true, speed: 1 },
            opacity: { value: 0.7 },
            size: { value: { min: 1, max: 3 } }
        },
        detectRetina: true,
        style: {
            position: 'absolute',
            inset: 0,
            zIndex: 15,
            pointerEvents: 'none',
            mixBlendMode: 'screen',
            width: '100%',
            height: '100%'
        }
    };

    if (rarity === 'Cosmos') {
        return {
            ...baseOptions,
            particles: {
                ...baseOptions.particles,
                number: { value: 50 },
                color: { value: ["#ffffff", "#ffff00", "#00ffff"] },
                shape: {
                    type: "star"
                },
                size: { value: { min: 1, max: 4 } },
                move: { enable: true, speed: 0.5, direction: "none", outModes: "out" },
                opacity: {
                    value: { min: 0.3, max: 0.8 },
                    animation: { enable: true, speed: 1, sync: false }
                }
            }
        };
    }

    if (rarity === 'Galaxy') {
        return {
            ...baseOptions,
            particles: {
                ...baseOptions.particles,
                number: { value: 60 },
                color: { value: "#ffffff" },
                shape: { type: "circle" },
                size: { value: { min: 0.5, max: 2 } },
                move: { enable: true, speed: 0.2, direction: "none", random: true },
                opacity: {
                    value: { min: 0.1, max: 0.6 },
                    animation: { enable: true, speed: 1, sync: false }
                }
            }
        };
    }

    return null;
};

const CardParticles = ({ rarity }) => {
    const [init, setInit] = useState(false);

    // 整个应用生命周期只初始化一次粒子引擎
    useEffect(() => {
        initParticlesEngine(async (engine) => {
            await loadSlim(engine);
        }).then(() => {
            setInit(true);
        });
    }, []);

    const options = useMemo(() => getOptions(rarity), [rarity]);

    if (!init || !options) return null;

    return (
        <div style={{ position: 'absolute', inset: 0, zIndex: 15, pointerEvents: 'none', borderRadius: 'inherit', overflow: 'hidden' }}>
            <Particles
                id={`tsparticles-${rarity}`}
                options={options}
                style={{ width: '100%', height: '100%' }}
            />
        </div>
    );
};

export default CardParticles;
