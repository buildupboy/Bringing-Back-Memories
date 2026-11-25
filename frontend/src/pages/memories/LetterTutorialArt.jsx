import './LetterTutorialArt.css';

export default function LetterTutorialArt({ step }) {
  return <div className="letter-tutorial-art" aria-hidden="true">
    <svg viewBox="0 0 320 250" focusable="false">
      <circle className="letter-tutorial-art__halo" cx="160" cy="125" r="104" />
      {step === 0 && <g>
        <rect className="letter-tutorial-art__paper letter-tutorial-art__tilt-left" x="57" y="62" width="96" height="126" rx="10" />
        <path className="letter-tutorial-art__line" d="M76 99h50M76 112h42M76 125h46" />
        <rect className="letter-tutorial-art__paper" x="158" y="48" width="92" height="142" rx="14" />
        <path className="letter-tutorial-art__accent-soft" d="M174 81h47a10 10 0 0 1 10 10v9h-57z" /><path className="letter-tutorial-art__accent-soft" d="M187 112h46v21h-46z" />
        <circle className="letter-tutorial-art__accent" cx="157" cy="187" r="24" /><path className="letter-tutorial-art__white-line" d="M157 177v20m-10-10h20" />
      </g>}
      {step === 1 && <g>
        <rect className="letter-tutorial-art__paper" x="55" y="44" width="112" height="157" rx="10" /><path className="letter-tutorial-art__line" d="M75 81h71M75 98h58M75 115h66M75 132h50M75 149h55" />
        <path className="letter-tutorial-art__line" d="M179 125h23m-8-8 8 8-8 8" />
        <rect className="letter-tutorial-art__paper" x="211" y="74" width="62" height="45" rx="9" /><path className="letter-tutorial-art__accent-line" d="M225 96h34m-27-9 14-7 14 7" />
        <rect className="letter-tutorial-art__accent" x="211" y="132" width="62" height="45" rx="9" /><path className="letter-tutorial-art__white-line" d="M226 145h32m-16 0v20m-10 0h20" />
      </g>}
      {step === 2 && <g>
        <rect className="letter-tutorial-art__paper" x="50" y="58" width="82" height="112" rx="9" /><path className="letter-tutorial-art__line" d="M65 83h52M65 96h43M65 109h48" />
        <rect className="letter-tutorial-art__paper" x="120" y="70" width="82" height="112" rx="9" /><circle className="letter-tutorial-art__accent" cx="178" cy="96" r="7" /><path className="letter-tutorial-art__accent-soft" d="M132 156l21-30 12 15 10-10 15 25z" />
        <rect className="letter-tutorial-art__paper" x="190" y="58" width="82" height="112" rx="9" /><path className="letter-tutorial-art__line" d="M205 86h52M205 99h42M205 112h48" />
        <circle className="letter-tutorial-art__accent" cx="161" cy="193" r="22" /><path className="letter-tutorial-art__white-line" d="M161 184v18m-9-9h18" />
      </g>}
      {step === 3 && <g>
        <path className="letter-tutorial-art__paper" d="M46 65c40-13 80-10 114 8v126c-34-18-74-21-114-8z" /><path className="letter-tutorial-art__paper" d="M274 65c-40-13-80-10-114 8v126c34-18 74-21 114-8z" />
        <path className="letter-tutorial-art__line" d="M65 96c25-5 47-2 75 7M65 111c25-5 47-2 75 7M65 126c25-5 47-2 75 7" />
        <rect className="letter-tutorial-art__accent-soft" x="184" y="94" width="63" height="57" rx="5" /><path className="letter-tutorial-art__accent-line" d="m190 144 16-20 12 12 9-10 14 18" />
        <path className="letter-tutorial-art__accent-line" d="m116 220-13-9 13-9m88 18 13-9-13-9" />
      </g>}
    </svg>
  </div>;
}
