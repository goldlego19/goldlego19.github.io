import { useState } from "react";
import { motion } from "framer-motion";
import { Wallet, DollarSign, Banknote } from "lucide-react";
import { type AccentColor } from "../theme";

const colors: Record<
  AccentColor,
  { text: string; stroke: string; bg: string }
> = {
  blue: { text: "text-blue-400", stroke: "#60A5FA", bg: "bg-blue-500/10" },
  green: {
    text: "text-emerald-400",
    stroke: "#34D399",
    bg: "bg-emerald-500/10",
  },
  purple: {
    text: "text-violet-400",
    stroke: "#A78BFA",
    bg: "bg-violet-500/10",
  },
  orange: { text: "text-amber-400", stroke: "#FBBF24", bg: "bg-amber-500/10" },
  pink: { text: "text-rose-400", stroke: "#FB7185", bg: "bg-rose-500/10" },
  red: { text: "text-red-400", stroke: "#F87171", bg: "bg-red-500/10" },
};

const DAY_MS = 1000 * 60 * 60 * 24;

// Paycheck lands on the last working day of each month.
const getPayDate = (y: number, m: number) => {
  const d = new Date(y, m + 1, 0);
  if (d.getDay() === 6)
    d.setDate(d.getDate() - 1); // Saturday -> Friday
  else if (d.getDay() === 0) d.setDate(d.getDate() - 2); // Sunday -> Friday
  return d;
};

const computePaycheck = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const year = today.getFullYear();
  const month = today.getMonth();

  let nextPayDate = getPayDate(year, month);
  let prevPayDate: Date;
  if (today > nextPayDate) {
    prevPayDate = nextPayDate;
    nextPayDate = getPayDate(year, month + 1);
  } else {
    prevPayDate = getPayDate(year, month - 1);
  }

  const days = Math.ceil((nextPayDate.getTime() - today.getTime()) / DAY_MS);
  const cycleDays = Math.ceil(
    (nextPayDate.getTime() - prevPayDate.getTime()) / DAY_MS,
  );
  return {
    days,
    progress: Math.max(0, Math.min(1, (cycleDays - days) / cycleDays)),
    date: nextPayDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
  };
};

const PayCircle = ({
  progress,
  days,
  date,
  accentColor,
}: {
  progress: number;
  days: number;
  date: string;
  accentColor: AccentColor;
}) => {
  const color = colors[accentColor];
  const r = 40;
  const c = 2 * Math.PI * r;
  const isToday = days === 0;

  return (
    <div className="flex flex-col items-center gap-2 group">
      <div className="relative flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
        <svg className="transform -rotate-90 w-24 h-24 overflow-visible">
          <circle
            cx="48"
            cy="48"
            r={r}
            stroke="currentColor"
            strokeWidth="6"
            fill="transparent"
            className="text-white/5"
          />
          <motion.circle
            initial={{ strokeDashoffset: c }}
            animate={{
              strokeDashoffset: c - progress * c,
              // Glowing pulse on payday
              filter: isToday
                ? [
                    `drop-shadow(0px 0px 2px ${color.stroke})`,
                    `drop-shadow(0px 0px 10px ${color.stroke})`,
                    `drop-shadow(0px 0px 2px ${color.stroke})`,
                  ]
                : "none",
            }}
            transition={{
              strokeDashoffset: { duration: 1.5, ease: "easeOut" },
              filter: { duration: 2, repeat: Infinity, ease: "easeInOut" },
            }}
            cx="48"
            cy="48"
            r={r}
            stroke={color.stroke}
            strokeWidth="6"
            fill="transparent"
            strokeDasharray={c}
            strokeLinecap="round"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {isToday ? (
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{
                repeat: Infinity,
                duration: 1.5,
                ease: "easeInOut",
              }}
              className="flex flex-col items-center"
            >
              <Banknote size={26} className={color.text} />
              <span
                className={`text-[10px] uppercase font-bold mt-1 ${color.text}`}
              >
                Today!
              </span>
            </motion.div>
          ) : (
            <>
              <Wallet size={14} className={color.text} />
              <span className="text-xl font-bold text-white mt-0.5">
                {days}
              </span>
              <span className="text-[9px] text-gray-400 uppercase">Days</span>
            </>
          )}
        </div>
      </div>

      <div className="text-center mt-1">
        <p className="text-xs font-medium text-gray-300">Paycheck</p>
        <p className={`text-[10px] font-mono opacity-60 ${color.text}`}>
          {isToday ? "Payday!" : date}
        </p>
      </div>
    </div>
  );
};

const MoneyWidget = ({ accentColor }: { accentColor: AccentColor }) => {
  const [paycheck] = useState(computePaycheck);
  const color = colors[accentColor];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full h-full min-h-[150px] glass-panel p-6 shadow-2xl flex flex-col justify-between"
    >
      <div className="flex items-center gap-2 mb-4 border-b border-white/10 pb-4">
        <div className={`p-1.5 rounded-md ${color.bg}`}>
          <DollarSign size={16} className={color.text} />
        </div>
        <span className={`text-sm font-semibold tracking-wide ${color.text}`}>
          Payday
        </span>
      </div>

      <div className="flex items-start justify-center w-full pb-2">
        <PayCircle {...paycheck} accentColor={accentColor} />
      </div>
    </motion.div>
  );
};

export default MoneyWidget;
