import { useEffect, useMemo, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";

const CardParticles = ({ rarity }) => {
    const [init, setInit] = useState(false);

    // this should be run only once per application lifetime
    useEffect(() => {
        initParticlesEngine(async (engine) => {
            // you can initiate the tsParticles instance (engine) here, adding custom shapes or presets
            // this loads the tsparticles package bundle, it's the easiest method for getting everything ready
            // starting from v2 you can add only the features you need reducing the bundle size
            //await loadAll(engine);
            //await loadFull(engine);
            await loadSlim(engine);
            //await loadBasic(engine);
        }).then(() => {
            setInit(true);
        });
    }, []);

    const particlesLoaded = (container) => {
        // console.log(container);
    };

    const getOptions = () => {
        // Base config
        const baseOptions = {
            fullScreen: { enable: false },
            fpsLimit: 60,
            particles: {
                number: {
                    value: 30, // Default count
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
                mixBlendMode: 'screen', // Good for lights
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
                    color: { value: ["#ffffff", "#ffff00", "#00ffff"] }, // White, Yellow, Cyan
                    shape: {
                        type: "star" // Stars!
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

        // Default light particles for others if needed, or null
        return null;
    };

    const options = useMemo(() => getOptions(), [rarity]);

    if (!init || !options) return null;

    return (
        <div style={{ position: 'absolute', inset: 0, zIndex: 15, pointerEvents: 'none', borderRadius: 'inherit', overflow: 'hidden' }}>
            <Particles
                id={`tsparticles-${rarity}`}
                particlesLoaded={particlesLoaded}
                options={options}
                style={{ width: '100%', height: '100%' }}
            />
        </div>
    );
};

export default CardParticles;
