export function EasyPayLogo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="botanicalMultiLogo" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#183A1D" />
          <stop offset="100%" stopColor="#1F4342" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="11" fill="url(#botanicalMultiLogo)" />
      <path d="M13 21V13.5C13 12.67 13.67 12 14.5 12C15.33 12 16 12.67 16 13.5V18" stroke="#AED5D0" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M16 17V11.5C16 10.67 16.67 10 17.5 10C18.33 10 19 10.67 19 11.5V17.5" stroke="#FFE77A" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M19 17.5V12.5C19 11.67 19.67 11 20.5 11C21.33 11 22 11.67 22 12.5V19" stroke="#FB8C59" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M22 15.5C22 14.67 22.67 14 23.5 14C24.33 14 25 14.67 25 15.5V20.5C25 24.09 22.09 27 18.5 27H17C14.79 27 12.82 25.92 11.6 24.25L10.3 22.4C9.82 21.72 9.98 20.78 10.66 20.3C11.34 19.82 12.28 19.98 12.76 20.66L13.6 21.8" stroke="#B76E79" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function OnboardingIllustration() {
  return (
    <svg width="260" height="190" viewBox="0 0 260 190" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="multiSpruceCard" x1="20" y1="20" x2="215" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#183A1D" />
          <stop offset="55%" stopColor="#1F4342" />
          <stop offset="100%" stopColor="#2C5F2D" />
        </linearGradient>
        <linearGradient id="citrusFlameChip" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE77A" />
          <stop offset="50%" stopColor="#FFBF00" />
          <stop offset="100%" stopColor="#FF4500" />
        </linearGradient>
      </defs>

      {/* Multi-color backdrop circles */}
      <circle cx="136" cy="94" r="76" fill="#E1EEDD" />
      <circle cx="214" cy="52" r="22" fill="#FB674F" />
      <circle cx="48" cy="36" r="14" fill="#FFBF00" />
      <circle cx="222" cy="158" r="12" fill="#B76E79" />

      {/* Main Forest Card */}
      <rect x="22" y="38" width="174" height="108" rx="20" fill="url(#multiSpruceCard)" />
      <rect x="38" y="54" width="32" height="22" rx="6" fill="url(#citrusFlameChip)" />
      <circle cx="164" cy="58" r="26" fill="rgba(174, 213, 208, 0.2)" />
      <text x="38" y="102" fill="#AED5D0" fontSize="10" fontWeight="700" fontFamily="sans-serif">PALM PAY • MULTI-WALLET</text>
      <text x="38" y="126" fill="#FFE77A" fontSize="19" fontWeight="800" fontFamily="monospace">₹ 24,850.00</text>

      {/* Biometric Optical Ring */}
      <circle cx="204" cy="112" r="36" fill="#183A1D" stroke="#FFE77A" strokeWidth="2.5" />
      <circle cx="204" cy="112" r="28" stroke="#AED5D0" strokeOpacity="0.6" strokeWidth="1.5" strokeDasharray="3 3" />
      <path d="M194 120V108C194 106 196 105 198 107V114" stroke="#AED5D0" strokeWidth="2" strokeLinecap="round" />
      <path d="M200 114V103C200 101 203 101 203 103V114" stroke="#FFE77A" strokeWidth="2" strokeLinecap="round" />
      <path d="M205 114V104C205 102 208 102 208 104V115" stroke="#FB8C59" strokeWidth="2" strokeLinecap="round" />
      <path d="M210 116V109C210 107 213 107 213 109V118C213 123 209 127 203 127C198 127 195 124 194 120Z" stroke="#E97451" strokeWidth="2" strokeLinecap="round" />
      <line x1="176" y1="112" x2="232" y2="112" stroke="#FFE77A" strokeWidth="2" strokeLinecap="round" />

      <circle cx="24" cy="160" r="5" fill="#F0A04B" />
    </svg>
  );
}

export function PromoDealIllustration() {
  return (
    <svg width="68" height="68" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="34" fill="#FFDAB9" />
      <rect x="22" y="24" width="36" height="34" rx="10" fill="#FF4500" />
      <path d="M22 36H58M40 24V58" stroke="#FFE77A" strokeWidth="3" />
      <circle cx="56" cy="24" r="9" fill="#2C5F2D" />
      <path d="M52 24L55 27L60 21" stroke="#FFE77A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SuccessVictoryIllustration() {
  return (
    <svg width="160" height="130" viewBox="0 0 180 140" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="90" cy="70" r="56" fill="#E1EEDD" />
      <circle cx="90" cy="70" r="42" fill="#2C5F2D" />
      <path d="M72 70L84 82L110 56" stroke="#FFE77A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="34" cy="40" r="5" fill="#FF4500" />
      <circle cx="148" cy="36" r="5" fill="#FFBF00" />
      <circle cx="150" cy="102" r="5" fill="#B76E79" />
      <circle cx="32" cy="100" r="4" fill="#AED5D0" />
    </svg>
  );
}
