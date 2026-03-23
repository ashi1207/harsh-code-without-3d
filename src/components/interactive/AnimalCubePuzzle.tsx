// src/components/interactive/AnimalCubePuzzle.tsx

import { useState, useRef } from "react";

export interface CubePuzzleConfig {
  interactionType: "cube_puzzle";
  level: number;
  animals: string[];
  animalLabels: string[];
  squaresShuffled: boolean;
  autoRotateOnPlace: boolean;
  jungleTheme: boolean;
  silhouetteHints: boolean;
  celebration: boolean;
}

interface Props {
  config: CubePuzzleConfig;
  onComplete: () => void;
}

type FaceKey = "front" | "back" | "left" | "right" | "top" | "bottom";

const CUBE_SIZE = 140;
const HALF = CUBE_SIZE / 2;

// Fixed CSS transforms for each face of the cube
const FACE_TRANSFORMS: Record<FaceKey, string> = {
  front:  `translateZ(${HALF}px)`,
  back:   `rotateY(180deg) translateZ(${HALF}px)`,
  left:   `rotateY(-90deg) translateZ(${HALF}px)`,
  right:  `rotateY(90deg) translateZ(${HALF}px)`,
  top:    `rotateX(90deg) translateZ(${HALF}px)`,
  bottom: `rotateX(-90deg) translateZ(${HALF}px)`,
};

// Animal index assigned to each face (fixed, never changes)
// Pressing → cycles: front(0) → right(1) → back(2) → left(3) → ...
// Pressing ↑ shows top(4), ↓ shows bottom(5)
const FACE_ORDER: FaceKey[] = ["front", "right", "back", "left", "top", "bottom"];

const FACE_BG = [
  "#FFE4B5", // moccasin
  "#B5DEFF", // light blue
  "#B5FFD9", // mint
  "#FFB5E8", // pink
  "#D4B5FF", // lavender
  "#FFD4B5", // peach
];

// Determine which animal index is currently facing the viewer based on cube rotation
function getVisibleAnimalIndex(rotX: number, rotY: number, numAnimals: number): number {
  // Clamp rotX to [-90, 0, 90]
  if (rotX >= 90) return numAnimals >= 5 ? 4 : -1;   // top face
  if (rotX <= -90) return numAnimals >= 6 ? 5 : -1;  // bottom face

  // rotX === 0: look at rotY to determine front/right/back/left
  const norm = ((rotY % 360) + 360) % 360;

  if (norm === 0 || norm === 360) return 0;                             // front
  if (norm === 270 || norm === -90) return numAnimals >= 2 ? 1 : -1;   // right  (rotY=-90 → right visible)
  if (norm === 180) return numAnimals >= 3 ? 2 : -1;                   // back
  if (norm === 90) return numAnimals >= 4 ? 3 : -1;                    // left   (rotY=+90 → left visible)

  return 0; // fallback
}

export function AnimalCubePuzzle({ config, onComplete }: Props) {
  const {
    animals,
    animalLabels,
    squaresShuffled,
    autoRotateOnPlace,
    jungleTheme,
    silhouetteHints,
    celebration,
  } = config;

  const numAnimals = animals.length;

  // Rotation state — refs for immediate reads, state for re-renders
  const rotXRef = useRef(0);
  const rotYRef = useRef(0);
  const [rotX, setRotX] = useState(0);
  const [rotY, setRotY] = useState(0);
  const isAnimRef = useRef(false);
  const [isAnim, setIsAnim] = useState(false);
  const allDoneRef = useRef(false);
  const [allDone, setAllDone] = useState(false);

  // Game state
  const [revealed, setRevealed] = useState<Set<number>>(new Set([0]));
  const [placed, setPlaced] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongFlash, setWrongFlash] = useState<number | null>(null);
  const [correctFlash, setCorrectFlash] = useState<number | null>(null);

  // Shuffled order for right-side squares
  const [squareOrder] = useState(() => {
    const order = Array.from({ length: numAnimals }, (_, i) => i);
    if (squaresShuffled) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    return order;
  });

  // Rotate the cube in a given direction
  const doRotate = (dir: "left" | "right" | "up" | "down") => {
    if (isAnimRef.current || allDoneRef.current) return;
    isAnimRef.current = true;
    setIsAnim(true);

    let newX = rotXRef.current;
    let newY = rotYRef.current;

    if (dir === "right") newY -= 90;
    else if (dir === "left") newY += 90;
    else if (dir === "up") newX = Math.min(90, newX + 90);
    else newX = Math.max(-90, newX - 90);

    rotXRef.current = newX;
    rotYRef.current = newY;
    setRotX(newX);
    setRotY(newY);

    // Reveal the animal now facing the viewer
    const vis = getVisibleAnimalIndex(newX, newY, numAnimals);
    if (vis >= 0) setRevealed((prev) => new Set([...prev, vis]));

    setTimeout(() => {
      isAnimRef.current = false;
      setIsAnim(false);
    }, 500);
  };

  const handleSelectAnimal = (idx: number) => {
    if (placed.has(idx) || allDone) return;
    setSelected((prev) => (prev === idx ? null : idx));
  };

  const handleSquareClick = (animalIdx: number) => {
    if (selected === null || allDone || placed.has(animalIdx)) return;

    if (selected === animalIdx) {
      // Correct placement
      setCorrectFlash(animalIdx);
      setTimeout(() => setCorrectFlash(null), 700);

      const newPlaced = new Set([...placed, animalIdx]);
      setPlaced(newPlaced);
      setSelected(null);

      // Auto-rotate after correct placement (Level 7, 8)
      if (autoRotateOnPlace) {
        setTimeout(() => doRotate("right"), 550);
      }

      // Check completion
      if (newPlaced.size === numAnimals) {
        allDoneRef.current = true;
        setTimeout(() => {
          setAllDone(true);
          setTimeout(onComplete, celebration ? 2800 : 1200);
        }, 700);
      }
    } else {
      // Wrong placement
      setWrongFlash(animalIdx);
      setSelected(null);
      setTimeout(() => setWrongFlash(null), 650);
    }
  };

  // ── Theme colours ──────────────────────────────────────────────
  const containerBg = jungleTheme
    ? "linear-gradient(135deg, #14532d 0%, #166534 60%, #14532d 100%)"
    : "linear-gradient(135deg, #fef9e7 0%, #e8f4fd 100%)";
  const titleColor = jungleTheme ? "#bbf7d0" : "#1f2937";
  const subtitleColor = jungleTheme ? "#86efac" : "#6b7280";
  const panelBg = jungleTheme
    ? "rgba(0, 50, 0, 0.55)"
    : "rgba(255,255,255,0.7)";
  const labelColor = jungleTheme ? "#86efac" : "#6b7280";

  // Grid columns for right-side squares
  const gridCols = numAnimals <= 4 ? 2 : 3;

  // ── Render ─────────────────────────────────────────────────────
  return (
    <div
      className="flex flex-col items-center gap-5 select-none"
      style={{
        background: containerBg,
        borderRadius: 28,
        padding: "24px 20px",
        minHeight: 480,
      }}
    >
      {!allDone ? (
        <>
          {/* Title */}
          <div className="text-center">
            <h2
              className="font-fredoka text-2xl font-bold"
              style={{ color: titleColor }}
            >
              {jungleTheme ? "🌿 Jungle Cube Puzzle! 🌿" : "🎲 Animal Cube Puzzle!"}
            </h2>
            <p
              className="font-fredoka text-sm mt-1"
              style={{ color: subtitleColor }}
            >
              {silhouetteHints
                ? "Find animals on the cube and match the silhouettes! 🔍"
                : "Rotate the cube to find animals, then click to match them! 🐾"}
            </p>
          </div>

          {/* Main layout */}
          <div className="flex flex-col lg:flex-row items-start justify-center gap-8 w-full">
            {/* ── LEFT: Cube + Controls + Tray ── */}
            <div className="flex flex-col items-center gap-3">
              <p
                className="font-fredoka text-xs font-bold"
                style={{ color: subtitleColor }}
              >
                🔄 Rotate the cube to find animals!
              </p>

              {/* 3D CSS Cube */}
              <div
                style={{
                  perspective: "600px",
                  width: CUBE_SIZE,
                  height: CUBE_SIZE,
                  margin: "0 auto",
                }}
              >
                <div
                  style={{
                    width: CUBE_SIZE,
                    height: CUBE_SIZE,
                    position: "relative",
                    transformStyle: "preserve-3d",
                    transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
                    transition: "transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                >
                  {FACE_ORDER.map((faceKey, faceIdx) => {
                    const animalIdx = faceIdx;
                    const hasAnimal = animalIdx < numAnimals;
                    const isPlacedItem = hasAnimal && placed.has(animalIdx);

                    return (
                      <div
                        key={faceKey}
                        style={{
                          position: "absolute",
                          width: CUBE_SIZE,
                          height: CUBE_SIZE,
                          transform: FACE_TRANSFORMS[faceKey],
                          backfaceVisibility: "hidden",
                          WebkitBackfaceVisibility: "hidden",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 58,
                          backgroundColor: hasAnimal ? FACE_BG[animalIdx] : "#f0f0f0",
                          border: "3px solid rgba(255,255,255,0.8)",
                          borderRadius: 18,
                          boxShadow:
                            "inset 0 2px 8px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.12)",
                          userSelect: "none",
                        }}
                      >
                        {hasAnimal ? (isPlacedItem ? "✅" : animals[animalIdx]) : ""}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Rotation arrow buttons */}
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={() => doRotate("up")}
                  disabled={isAnim || rotX >= 90}
                  className="w-11 h-11 bg-white rounded-xl shadow-md text-xl font-fredoka hover:bg-yellow-50 active:scale-90 transition-all disabled:opacity-30"
                >
                  ⬆️
                </button>
                <div className="flex gap-1">
                  <button
                    onClick={() => doRotate("left")}
                    disabled={isAnim}
                    className="w-11 h-11 bg-white rounded-xl shadow-md text-xl font-fredoka hover:bg-yellow-50 active:scale-90 transition-all disabled:opacity-30"
                  >
                    ⬅️
                  </button>
                  <button
                    onClick={() => doRotate("right")}
                    disabled={isAnim}
                    className="w-11 h-11 bg-white rounded-xl shadow-md text-xl font-fredoka hover:bg-yellow-50 active:scale-90 transition-all disabled:opacity-30"
                  >
                    ➡️
                  </button>
                </div>
                <button
                  onClick={() => doRotate("down")}
                  disabled={isAnim || rotX <= -90}
                  className="w-11 h-11 bg-white rounded-xl shadow-md text-xl font-fredoka hover:bg-yellow-50 active:scale-90 transition-all disabled:opacity-30"
                >
                  ⬇️
                </button>
              </div>

              {/* Found animals tray */}
              <div
                style={{
                  background: panelBg,
                  borderRadius: 16,
                  padding: "10px 14px",
                  maxWidth: 240,
                }}
              >
                <p
                  className="font-fredoka text-xs font-bold text-center mb-2"
                  style={{ color: labelColor }}
                >
                  🔍 Animals Found: {revealed.size} / {numAnimals}
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {Array.from({ length: numAnimals }, (_, i) => i).map((idx) => {
                    const isRev = revealed.has(idx);
                    const isPlacedItem = placed.has(idx);
                    const isSel = selected === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => isRev && handleSelectAnimal(idx)}
                        disabled={!isRev || isPlacedItem}
                        className="transition-all active:scale-90"
                        style={{
                          width: 52,
                          height: 52,
                          borderRadius: 12,
                          fontSize: 28,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: isRev ? FACE_BG[idx] : "#e5e7eb",
                          border: isSel
                            ? "3px solid #f59e0b"
                            : "3px solid rgba(255,255,255,0.8)",
                          opacity: isPlacedItem ? 0.4 : isRev ? 1 : 0.45,
                          cursor: isRev && !isPlacedItem ? "pointer" : "not-allowed",
                          transform: isSel ? "scale(1.18)" : "scale(1)",
                          boxShadow: isSel
                            ? "0 0 0 4px #fbbf24, 0 4px 14px rgba(0,0,0,0.18)"
                            : "0 2px 5px rgba(0,0,0,0.1)",
                        }}
                      >
                        {isRev ? animals[idx] : "❓"}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ── RIGHT: Target squares ── */}
            <div className="flex flex-col items-center gap-3">
              <p
                className="font-fredoka text-xs font-bold"
                style={{ color: subtitleColor }}
              >
                📦 Click an animal above, then place it here!
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${gridCols}, 1fr)`,
                  gap: 10,
                }}
              >
                {squareOrder.map((animalIdx) => {
                  const isPlacedItem = placed.has(animalIdx);
                  const isWrong = wrongFlash === animalIdx;
                  const isCorrect = correctFlash === animalIdx;
                  const canDrop = selected !== null && !isPlacedItem;

                  return (
                    <button
                      key={animalIdx}
                      onClick={() => handleSquareClick(animalIdx)}
                      disabled={isPlacedItem}
                      className="transition-all"
                      style={{
                        width: 100,
                        height: 112,
                        borderRadius: 18,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 3,
                        fontSize: 42,
                        backgroundColor: isPlacedItem
                          ? "#dcfce7"
                          : isWrong
                          ? "#fee2e2"
                          : isCorrect
                          ? "#dcfce7"
                          : FACE_BG[animalIdx] + "99",
                        border: isPlacedItem
                          ? "4px solid #4ade80"
                          : isWrong
                          ? "4px solid #f87171"
                          : isCorrect
                          ? "4px solid #4ade80"
                          : canDrop
                          ? "4px dashed #6366f1"
                          : "4px dashed rgba(120,120,120,0.22)",
                        cursor: isPlacedItem
                          ? "default"
                          : canDrop
                          ? "pointer"
                          : "default",
                        transform: isWrong
                          ? "scale(0.91)"
                          : isCorrect
                          ? "scale(1.08)"
                          : canDrop && !isPlacedItem
                          ? "scale(1.05)"
                          : "scale(1)",
                        boxShadow:
                          canDrop && !isPlacedItem
                            ? "0 5px 22px rgba(99,102,241,0.28)"
                            : isCorrect
                            ? "0 5px 22px rgba(74,222,128,0.4)"
                            : "none",
                      }}
                    >
                      {isPlacedItem ? (
                        <>
                          <span>{animals[animalIdx]}</span>
                          <span
                            className="font-fredoka font-bold"
                            style={{ fontSize: 11, color: "#16a34a" }}
                          >
                            ✓ Done!
                          </span>
                        </>
                      ) : silhouetteHints ? (
                        // Level 9: silhouette outline
                        <span
                          style={{
                            filter: "brightness(0)",
                            opacity: 0.28,
                            fontSize: 42,
                            userSelect: "none",
                          }}
                        >
                          {animals[animalIdx]}
                        </span>
                      ) : (
                        <>
                          <span>{animals[animalIdx]}</span>
                          <span
                            className="font-fredoka"
                            style={{ fontSize: 11, color: "#6b7280" }}
                          >
                            {animalLabels[animalIdx]}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Progress */}
              <p
                className="font-fredoka text-sm font-bold"
                style={{ color: labelColor }}
              >
                {placed.size} / {numAnimals} matched ✅
              </p>
            </div>
          </div>

          {/* Selection hint banner */}
          {selected !== null && (
            <div className="px-5 py-2 rounded-2xl border-2 border-yellow-400 bg-yellow-50 animate-pulse mt-1">
              <p className="font-fredoka text-base font-bold text-yellow-700">
                You picked {animals[selected]} {animalLabels[selected]}! Now
                click its matching square! 👉
              </p>
            </div>
          )}
        </>
      ) : (
        // ── Completion screen ──────────────────────────────────────
        <div className="flex flex-col items-center gap-6 py-10 text-center">
          {celebration ? (
            <>
              {/* Level 10 big celebration */}
              <div className="flex gap-2 justify-center">
                {["🎊", "🏆", "⭐", "🏆", "🎊"].map((e, i) => (
                  <span
                    key={i}
                    className="text-5xl animate-bounce"
                    style={{ animationDelay: `${i * 0.1}s`, display: "inline-block" }}
                  >
                    {e}
                  </span>
                ))}
              </div>
              <h2 className="font-fredoka text-3xl font-bold text-green-600 leading-snug">
                Awesome! You finished the
                <br />
                Animal Cube Puzzle! 🎉
              </h2>
              <div className="flex gap-3 flex-wrap justify-center mt-1">
                {animals.map((a, i) => (
                  <span
                    key={i}
                    className="text-5xl animate-bounce"
                    style={{ animationDelay: `${i * 0.13}s`, display: "inline-block" }}
                  >
                    {a}
                  </span>
                ))}
              </div>
              <p className="font-fredoka text-xl text-gray-500">
                You matched all {numAnimals} animals! 🌟 You&apos;re amazing!
              </p>
            </>
          ) : (
            <>
              <div className="text-7xl animate-bounce">🎉</div>
              <h2 className="font-fredoka text-3xl font-bold text-green-600">
                Great job!
              </h2>
              <p className="font-fredoka text-xl text-gray-500">
                You matched all {numAnimals} animals perfectly! ⭐
              </p>
              <div className="flex gap-2 flex-wrap justify-center mt-1">
                {animals.slice(0, numAnimals).map((a, i) => (
                  <span key={i} className="text-4xl">
                    {a}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}