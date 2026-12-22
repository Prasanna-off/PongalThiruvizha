export function TitleLockup() {
  return (
    <div className="flex flex-col items-center text-center">
      {/* Ornate inline SVG overflowing Pongal pot & sugarcane crest */}
      <svg
        width="104"
        height="78"
        viewBox="0 0 104 78"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mb-2 drop-shadow-[0_4px_12px_rgba(20,12,6,0.65)]"
        aria-hidden="true"
      >
        {/* Warm golden sun halo */}
        <circle cx="52" cy="40" r="30" fill="url(#pongalSun)" fillOpacity="0.34" />
        {/* Sugarcane stalks */}
        <path d="M22 68C16 48 16 26 12 8" stroke="#6aa640" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M12 8C19 10 25 14 28 21" stroke="#4d8a2d" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M82 68C88 48 88 26 92 8" stroke="#6aa640" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M92 8C85 10 79 14 76 21" stroke="#4d8a2d" strokeWidth="2.8" strokeLinecap="round" />
        {/* Steam curls */}
        <path d="M44 19C41 13 46 9 43 4" stroke="#fff6de" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.85" />
        <path d="M52 17C50 11 55 7 52 2" stroke="#fff6de" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.95" />
        <path d="M60 19C57 13 62 9 59 4" stroke="#fff6de" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.85" />
        {/* Overflowing Pongal rice foam */}
        <path
          d="M36 32C36 25 43 22 52 22C61 22 68 25 68 32C70 33 72 37 69 40C66 42 64 36 60 36C56 36 56 44 52 44C48 44 48 36 44 36C40 36 38 42 35 40C32 37 34 33 36 32Z"
          fill="#fffaf0"
        />
        {/* Painted clay Pongal pot body */}
        <path
          d="M38 34C32 42 30 56 38 66C42 70 62 70 66 66C74 56 72 42 66 34H38Z"
          fill="#c4562a"
          stroke="#61230f"
          strokeWidth="1.5"
        />
        <path
          d="M34 50C44 54 60 54 70 50"
          stroke="#f4c43a"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M36 58C46 61 58 61 68 58"
          stroke="#fff3d1"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="3 3"
        />
        {/* Pot rim */}
        <ellipse cx="52" cy="34" rx="14.5" ry="3.2" fill="#9c3c19" stroke="#f4c43a" strokeWidth="1.2" />
        {/* Turmeric leaf collar */}
        <path d="M35 37L30 43" stroke="#f2b705" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M69 37L74 43" stroke="#f2b705" strokeWidth="2.4" strokeLinecap="round" />
        <defs>
          <radialGradient id="pongalSun" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(52 40) rotate(90) scale(30)">
            <stop stopColor="#ffd76a" />
            <stop offset="1" stopColor="#ff9933" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>

      <div
        className="text-sm font-semibold tracking-[0.28em] text-[#ffd985]"
        style={{ textShadow: '0 2px 10px rgba(15,10,5,0.9)' }}
      >
        பொங்கல் திருவிழா
      </div>
      <h1
        className="font-display mt-1 text-4xl font-bold tracking-wide text-[#fff7e4] sm:text-6xl"
        style={{ textShadow: '0 4px 20px rgba(12,8,4,0.88)' }}
      >
        Pongal Thiruvizha
      </h1>
      <div
        className="mt-2 h-[2px] w-44 rounded-full bg-gradient-to-r from-transparent via-[#f0b429] to-transparent"
      />
    </div>
  );
}
