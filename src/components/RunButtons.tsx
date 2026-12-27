type RunButtonsProps = {
  className: string;
  isAnimating: boolean;
  onAnimate: () => void;
  onReset: () => void;
};

// Shown under the title on wide screens and in a fixed bottom bar on phones,
// so Run and Reset stay reachable next to the grid. CSS hides the other one.
export default function RunButtons({ className, isAnimating, onAnimate, onReset }: RunButtonsProps) {
  return (
    <div className={className} role="group" aria-label="Simulation actions">
      <button
        type="button"
        className="primary-button action-run"
        disabled={isAnimating}
        onClick={onAnimate}
      >
        Run Simulation
      </button>
      <button type="button" className="ghost-button action-reset" onClick={onReset}>
        Reset
      </button>
    </div>
  );
}
