import { motion } from "motion/react";
import { useEffect } from "react";
import { BrandLogo } from "./BrandLogo";
import { homeCopy, type Language } from "../lib/language";

interface Props {
  onDone: () => void;
  language: Language;
}

export function SplashScreen({ onDone, language }: Props) {
  useEffect(() => {
    const t = setTimeout(onDone, 2800);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="relative flex flex-col items-center justify-center h-full overflow-hidden"
      style={{ background: "linear-gradient(180deg, #0A1628 0%, #0D2545 60%, #0A3060 100%)" }}>
      {/* Animated waves */}
      <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 390 180" preserveAspectRatio="none">
        <motion.path
          d="M0,80 C60,40 120,120 180,80 C240,40 300,120 390,80 L390,180 L0,180 Z"
          fill="#00B4A6"
          opacity="0.3"
          animate={{ d: ["M0,80 C60,40 120,120 180,80 C240,40 300,120 390,80 L390,180 L0,180 Z",
                        "M0,100 C80,60 160,140 240,90 C300,55 350,110 390,90 L390,180 L0,180 Z",
                        "M0,80 C60,40 120,120 180,80 C240,40 300,120 390,80 L390,180 L0,180 Z"] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.path
          d="M0,110 C80,70 160,150 240,100 C300,65 360,130 390,110 L390,180 L0,180 Z"
          fill="#00B4A6"
          opacity="0.5"
          animate={{ d: ["M0,110 C80,70 160,150 240,100 C300,65 360,130 390,110 L390,180 L0,180 Z",
                        "M0,90 C60,130 140,60 220,110 C290,150 350,80 390,100 L390,180 L0,180 Z",
                        "M0,110 C80,70 160,150 240,100 C300,65 360,130 390,110 L390,180 L0,180 Z"] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
        />
        <motion.path
          d="M0,130 C70,100 150,160 230,125 C310,90 360,150 390,130 L390,180 L0,180 Z"
          fill="#00B4A6"
          opacity="0.8"
          animate={{ d: ["M0,130 C70,100 150,160 230,125 C310,90 360,150 390,130 L390,180 L0,180 Z",
                        "M0,150 C90,120 170,170 250,140 C330,110 370,160 390,145 L390,180 L0,180 Z",
                        "M0,130 C70,100 150,160 230,125 C310,90 360,150 390,130 L390,180 L0,180 Z"] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
        />
      </svg>

      {/* Logo */}
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="text-center"
      >
        <BrandLogo />
        <div style={{ color: "#FFD166", fontSize: 20, fontWeight: 700 }}>{homeCopy[language].name}</div>
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.9, duration: 0.6 }}
        className="mt-8 text-center px-8"
        style={{ color: "rgba(240,245,250,0.75)", fontSize: 15 }}
      >
        {homeCopy[language].tagline}
      </motion.p>

      <motion.div
        className="absolute bottom-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
      >
        <div className="flex gap-2">
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              style={{ width: 8, height: 8, borderRadius: 4, background: "#00B4A6" }}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
}
